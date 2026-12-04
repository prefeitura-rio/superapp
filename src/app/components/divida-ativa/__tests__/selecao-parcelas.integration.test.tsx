import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { ResultadoSimulacao } from '@/types/divida-ativa'

import { SelecaoParcelas } from '../selecao-parcelas'

const push = vi.fn()
let searchParams = new URLSearchParams()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => searchParams,
}))

beforeEach(() => {
  push.mockClear()
  searchParams = new URLSearchParams()
})

/** Números da simulação real de homologação (CDA 01/140646/2026-00, 06/10/2026). */
type Opcoes = Extract<ResultadoSimulacao, { situacao: 'ok' }>['opcoes']

const OPCOES: Opcoes = [
  {
    qtdeParcelas: 1,
    valor1aParcela: 1696.56,
    valorJuros: 0,
    valorDescontos: null,
  },
  {
    qtdeParcelas: 2,
    valor1aParcela: 848.29,
    valorJuros: 8.48,
    valorDescontos: null,
  },
  {
    qtdeParcelas: 3,
    valor1aParcela: 565.52,
    valorJuros: 16.97,
    valorDescontos: null,
  },
]

const PARAMS = { cda: '01/140646/2026-00', cdas: '01/140646/2026-00' }

function renderizar(opcoes = OPCOES, valorGrerj: number | null = null) {
  return render(
    <SelecaoParcelas
      opcoes={opcoes}
      valorTotalAvista={1696.61}
      valorGrerj={valorGrerj}
      searchParamsAtual={{ ...PARAMS, data: '15/10/2026' }}
    />
  )
}

describe('SelecaoParcelas', () => {
  test('com custas judiciais, o total explica que a GRERJ já está incluída', () => {
    renderizar(OPCOES, 1199.97)

    expect(
      screen.getByText('Inclui R$1.199,97 de custas judiciais (GRERJ)')
    ).toBeInTheDocument()
  })

  test('sem custas judiciais, não há linha de GRERJ', () => {
    renderizar(OPCOES, null)

    expect(screen.queryByText(/custas judiciais/)).not.toBeInTheDocument()
  })

  test('cada opção mostra o valor da 1ª parcela e os juros totais', () => {
    // OPCOES tem 1x, 2x e 3x; a 1x é descartada, e 2x e 3x estão na lista padrão.
    renderizar()

    expect(screen.getAllByText('Valor da 1ª parcela')).toHaveLength(2)
    expect(screen.getAllByText('Juros totais')).toHaveLength(2)

    expect(screen.getByText('R$848,29')).toBeInTheDocument()
    expect(screen.getByText('R$8,48')).toBeInTheDocument()
    expect(screen.getByText('R$16,97')).toBeInTheDocument()
  })

  test('sem escolha, o total é R$0,00 e o "Continuar" fica desabilitado', () => {
    renderizar()

    expect(
      screen.getByText('R$0,00', { selector: '.text-xl' })
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  })

  /** Total = saldo à vista da simulação + juros da opção (decisão de 06/10/2026). */
  test('escolher uma opção mostra o total com os juros dela', async () => {
    const user = userEvent.setup()
    renderizar()

    await user.click(screen.getByRole('radio', { name: /3x/ }))

    expect(screen.getByText('R$1.713,58')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()
  })

  test('"Continuar" leva ao requerimento com ?parcelas= e mantém data e CDAs', async () => {
    const user = userEvent.setup()
    renderizar()

    await user.click(screen.getByRole('radio', { name: /2x/ }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    const destino = new URL(push.mock.calls[0][0], 'http://x')
    expect(destino.pathname).toBe('/divida-ativa/parcelamento/requerimento')
    expect(destino.searchParams.get('parcelas')).toBe('2')
    expect(destino.searchParams.get('data')).toBe('15/10/2026')
    expect(destino.searchParams.get('cdas')).toBe('01/140646/2026-00')
  })

  test('explica os juros e a correção do parcelamento, como no Figma', () => {
    renderizar()

    expect(
      screen.getByText(
        'No caso de parcelamento, incidirá 1% ao mês de juros simples sobre as parcelas, além da correção monetária anual pelo IPCA-E.'
      )
    ).toBeInTheDocument()
  })

  test('voltando do requerimento, a quantidade escolhida reaparece marcada', () => {
    searchParams = new URLSearchParams('parcelas=2')
    renderizar()

    expect(screen.getByRole('radio', { name: /2x/ })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()
  })

  // Quem voltou e trocou a data pode trazer uma quantidade que a nova simulação não tem.
  test('?parcelas= que a simulação não oferece não fica marcado', () => {
    searchParams = new URLSearchParams('parcelas=12')
    renderizar()

    expect(screen.queryByRole('radio', { checked: true })).toBeNull()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  })

  test('"Continuar" recomeça o requerimento na primeira etapa, mantendo o tipo escolhido', async () => {
    const user = userEvent.setup()
    render(
      <SelecaoParcelas
        opcoes={OPCOES}
        valorTotalAvista={1696.61}
        valorGrerj={null}
        searchParamsAtual={{
          ...PARAMS,
          data: '15/10/2026',
          etapa: 'documentos',
          tipo: 'CONTRIBUINTE',
        }}
      />
    )

    await user.click(screen.getByRole('radio', { name: /2x/ }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    const destino = new URL(push.mock.calls[0][0], 'http://x')
    expect(destino.searchParams.has('etapa')).toBe(false)
    expect(destino.searchParams.get('tipo')).toBe('CONTRIBUINTE')
  })

  describe('mínimo de 2 parcelas', () => {
    test('a opção 1x da simulação não aparece na lista nem abre o campo', () => {
      // OPCOES tem 1x, 2x e 3x: sem a 1x, não sobra nada fora da lista padrão.
      renderizar()

      expect(
        screen.getAllByRole('radio').map(r => (r as HTMLInputElement).value)
      ).toEqual(['2', '3'])
      expect(screen.queryByText('Valor à vista')).not.toBeInTheDocument()
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    })

    test('?parcelas=1 na URL não marca nada e não habilita o "Continuar"', () => {
      searchParams = new URLSearchParams('parcelas=1')
      renderizar()

      expect(screen.queryByRole('radio', { checked: true })).toBeNull()
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    })
  })

  test('desconto só aparece quando o DAM concede algum', () => {
    // Usa 2x (que está em QUANTIDADES_PADRAO) com desconto, e 3x sem.
    renderizar([{ ...OPCOES[1], valorDescontos: 100 }, OPCOES[2]])

    expect(screen.getAllByText('Desconto')).toHaveLength(1)
    expect(screen.getByText('R$100,00')).toBeInTheDocument()
  })

  describe('com as 84 opções do DAM', () => {
    /** 1x a 84x, com valores que dá para conferir de cabeça: juros = N reais. */
    const TODAS: Opcoes = Array.from({ length: 84 }, (_, i) => ({
      qtdeParcelas: i + 1,
      valor1aParcela: 1000 / (i + 1),
      valorJuros: i + 1,
      valorDescontos: null,
    }))

    const listadas = () =>
      screen
        .getAllByRole('radio')
        .map(radio => (radio as HTMLInputElement).value)

    test('lista só as quantidades padrão e oferece o campo para as demais', () => {
      renderizar(TODAS)

      expect(listadas()).toEqual([
        '2',
        '3',
        '6',
        '10',
        '12',
        '24',
        '36',
        '48',
        '60',
        '72',
        '84',
      ])
      expect(
        screen.getByRole('textbox', {
          name: /Outra quantidade de parcelas, de 2 a 84/,
        })
      ).toBeInTheDocument()
    })

    test('lista só as padrão que a simulação oferece, e sem campo quando não há outras', () => {
      // TODAS[0..3] = 1x a 4x: 1x é descartada, 2x e 3x vão para a lista, 4x para o campo.
      renderizar(TODAS.slice(0, 4))
      expect(listadas()).toEqual(['2', '3'])
      expect(screen.getByRole('textbox')).toBeInTheDocument()
    })

    test('sem campo quando tudo o que sobra está na lista padrão', () => {
      // TODAS[0..2] = 1x, 2x, 3x: sem a 1x, não há o que digitar.
      renderizar(TODAS.slice(0, 3))

      expect(listadas()).toEqual(['2', '3'])
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    })

    test('digitar uma quantidade válida mostra os valores no card e a seleciona', async () => {
      const user = userEvent.setup()
      renderizar(TODAS)

      await user.type(screen.getByRole('textbox'), '37')

      expect(screen.getByText('R$27,03')).toBeInTheDocument()
      expect(screen.getByText('R$37,00')).toBeInTheDocument()
      // Total = 1.696,61 + 37,00.
      expect(screen.getByText('R$1.733,61')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()

      await user.click(screen.getByRole('button', { name: 'Continuar' }))
      const destino = new URL(push.mock.calls[0][0], 'http://x')
      expect(destino.searchParams.get('parcelas')).toBe('37')
    })

    test('quantidade fora do intervalo avisa e não habilita o "Continuar"', async () => {
      const user = userEvent.setup()
      // TODAS[0..49] = 1x a 50x; a 1x é descartada, então o intervalo começa em 2.
      renderizar(TODAS.slice(0, 50))

      await user.type(screen.getByRole('textbox'), '70')

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Escolha entre 2 e 50 parcelas.'
      )
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    })

    // A simulação oferece 1x, mas parcelamento em 1 parcela não é permitido.
    test('digitar "1" avisa do mínimo de 2 parcelas e não habilita o "Continuar"', async () => {
      const user = userEvent.setup()
      renderizar(TODAS)

      const campo = screen.getByRole('textbox')
      await user.type(campo, '1')

      expect(screen.getByRole('alert')).toHaveTextContent(
        'O número mínimo de parcelas para parcelamento é 2.'
      )
      expect(campo).toHaveAttribute('aria-invalid', 'true')
      expect(screen.queryByRole('radio', { checked: true })).toBeNull()
      expect(
        screen.getByText('R$0,00', { selector: '.text-xl' })
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    })

    test('digitar "1" depois de escolher na lista mantém a escolha da lista', async () => {
      const user = userEvent.setup()
      renderizar(TODAS)

      await user.click(screen.getByRole('radio', { name: /12x/ }))
      await user.type(screen.getByRole('textbox'), '1')

      expect(screen.getByRole('radio', { name: /12x/ })).toBeChecked()
      await user.click(screen.getByRole('button', { name: 'Continuar' }))
      const destino = new URL(push.mock.calls[0][0], 'http://x')
      expect(destino.searchParams.get('parcelas')).toBe('12')
    })

    test('?parcelas=1 na URL deixa o campo vazio e o "Continuar" desabilitado', () => {
      searchParams = new URLSearchParams('parcelas=1')
      renderizar(TODAS)

      expect(screen.getByRole('textbox')).toHaveValue('')
      expect(screen.queryByRole('radio', { checked: true })).toBeNull()
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    })

    test('escolher na lista depois de digitar troca a seleção para a lista', async () => {
      const user = userEvent.setup()
      renderizar(TODAS)

      await user.type(screen.getByRole('textbox'), '37')
      await user.click(screen.getByRole('radio', { name: /12x/ }))

      expect(screen.getByRole('radio', { name: /12x/ })).toBeChecked()
      // Total = 1.696,61 + 12,00.
      expect(screen.getByText('R$1.708,61')).toBeInTheDocument()
    })

    test('apagar o número digitado desfaz a escolha', async () => {
      const user = userEvent.setup()
      renderizar(TODAS)

      await user.type(screen.getByRole('textbox'), '37')
      await user.clear(screen.getByRole('textbox'))

      expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    })

    test('?parcelas= fora da lista padrão volta preenchido no campo', () => {
      searchParams = new URLSearchParams('parcelas=37')
      renderizar(TODAS)

      expect(screen.getByRole('textbox')).toHaveValue('37')
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()
    })
  })
})
