import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ESTACOES_METRO_EM_ORDEM_ALFABETICA } from '@/constants/sapucai-como-chegar'
import { SeletorEstacao } from '../seletor-estacao'

const escolhas = vi.fn<(nome: string) => void>()

function Seletor({ inicial = 'Praça Onze' }: { inicial?: string }) {
  const [valor, setValor] = useState(inicial)
  return (
    <main>
      <SeletorEstacao
        rotulo="Estação"
        estacoes={ESTACOES_METRO_EM_ORDEM_ALFABETICA}
        valor={valor}
        onEscolher={nome => {
          escolhas(nome)
          setValor(nome)
        }}
      />
      <button type="button">Depois do seletor</button>
    </main>
  )
}

function campo() {
  return screen.getByRole('button', { name: /^Estação, / })
}

function folha() {
  return screen.getByRole('dialog', { name: 'Escolha a estação' })
}

function busca() {
  return within(folha()).getByRole('searchbox', { name: 'Buscar estação' })
}

function estacoesVisiveis() {
  return within(folha())
    .queryAllByRole('listitem')
    .map(item => within(item).getByRole('button'))
}

afterEach(() => {
  escolhas.mockClear()
  vi.restoreAllMocks()
})

describe('SeletorEstacao (DEV-957)', () => {
  it('campo fechado: botão de 64px, canto 16px, borda 1,5px, texto 16px, seta de 24px, com o rótulo "Estação" acima', () => {
    render(<Seletor />)

    const botao = campo()
    expect(botao.tagName).toBe('BUTTON')
    expect(botao).toHaveAccessibleName('Estação, Praça Onze')
    expect(botao).toHaveAttribute('aria-haspopup', 'dialog')
    expect(botao).toHaveAttribute('aria-expanded', 'false')
    expect(botao).toHaveClass(
      'h-16',
      'w-full',
      'rounded-2xl',
      'border-[1.5px]',
      'border-sapucai-campo-borda',
      'bg-sapucai-campo',
      'text-base',
      'pl-5',
      'pr-4',
      'focus-visible:ring-2',
      'focus-visible:ring-sapucai-foco'
    )
    expect(botao).toHaveTextContent('Praça Onze')
    expect(botao.querySelector('svg')).toHaveClass('size-6')

    const rotulo = screen.getByText('Estação')
    expect(rotulo).toHaveClass(
      'text-sm',
      'leading-5',
      'font-medium',
      'text-sapucai-titulo'
    )
    expect(rotulo.parentElement).toHaveClass('gap-1')
    expect(rotulo.nextElementSibling).toBe(botao)
  })

  it('tocar no campo abre a folha modal com título, X de 44px, busca de 48px focada e as 41 estações', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    await user.click(campo())

    const dialogo = folha()
    expect(dialogo).toHaveAttribute('role', 'dialog')
    expect(
      screen.getByRole('button', { name: /^Estação, /, hidden: true })
    ).toHaveAttribute('aria-expanded', 'true')
    expect(
      within(dialogo).getByRole('heading', { name: 'Escolha a estação' })
    ).toHaveClass('text-lg', 'leading-6', 'font-medium')
    expect(within(dialogo).getByRole('button', { name: 'Fechar' })).toHaveClass(
      'size-11'
    )
    expect(busca()).toHaveClass('h-12')
    expect(busca()).toHaveAttribute('placeholder', 'Buscar estação')
    expect(busca()).toHaveFocus()
    expect(estacoesVisiveis()).toHaveLength(41)
    for (const botao of estacoesVisiveis()) {
      expect(botao).toHaveClass('h-14', 'text-base')
      expect(botao.parentElement).toHaveClass('border-b', 'last:border-b-0')
    }
  })

  it('folha de baixo no celular (canto 24 no alto, alça 40×4) e janela de 480×560 a partir de 768px, sobre fundo escuro de 50% e acima do aviso de cookies', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    await user.click(campo())

    expect(folha()).toHaveClass(
      'fixed',
      'bottom-0',
      'inset-x-0',
      'rounded-t-3xl',
      'h-[85dvh]',
      'z-60',
      'md:w-120',
      'md:h-140',
      'md:rounded-3xl',
      'md:top-1/2',
      'md:left-1/2',
      'motion-reduce:animate-none'
    )
    const alca = folha().querySelector('[data-slot="seletor-estacao-alca"]')
    expect(alca).toHaveClass('h-1', 'w-10', 'rounded-full', 'md:hidden')
    expect(alca).toHaveAttribute('aria-hidden', 'true')
    expect(
      document.querySelector('[data-slot="seletor-estacao-fundo"]')
    ).toHaveClass('bg-black/50', 'z-60', 'motion-reduce:animate-none')
  })

  it('a estação atual tem fundo, ✓ e aria-pressed; as outras não', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    await user.click(campo())

    const escolhidas = estacoesVisiveis().filter(
      botao => botao.getAttribute('aria-pressed') === 'true'
    )
    expect(escolhidas).toHaveLength(1)
    const [pracaOnze] = escolhidas
    expect(pracaOnze).toHaveTextContent('Praça Onze')
    expect(pracaOnze).toHaveClass('aria-pressed:bg-sapucai-escolhida')
    const check = pracaOnze.querySelector('svg')
    expect(check).toHaveAttribute('aria-hidden', 'true')

    const botafogo = within(folha()).getByRole('button', { name: 'Botafogo' })
    expect(botafogo).toHaveAttribute('aria-pressed', 'false')
    expect(botafogo.querySelector('svg')).toBeNull()
  })

  it('ao abrir, rola a lista para deixar a estação atual no meio', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.estacao === 'Praça Onze' ? 1120 : 0
      }
    )
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(56)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    const user = userEvent.setup()
    render(<Seletor />)

    await user.click(campo())

    const lista = within(folha()).getByRole('list').parentElement
    expect(lista).toHaveClass('overflow-y-auto')
    expect(lista?.scrollTop).toBe(1120 - (400 - 56) / 2)
  })

  it('a busca ignora acento e caixa e mostra a mensagem quando nada combina', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    await user.click(campo())
    await user.type(busca(), 'ESTACIO')
    expect(estacoesVisiveis().map(botao => botao.textContent)).toEqual([
      'Estácio',
    ])

    await user.clear(busca())
    await user.type(busca(), 'praca')
    expect(estacoesVisiveis().map(botao => botao.textContent)).toEqual([
      'Praça Onze',
    ])
    expect(within(folha()).getByRole('status')).toHaveTextContent('')

    await user.type(busca(), 'zzz')
    expect(estacoesVisiveis()).toHaveLength(0)
    expect(within(folha()).getByRole('status')).toHaveTextContent(
      'Nenhuma estação encontrada. Confira a grafia ou tire uma letra.'
    )
  })

  it('tocar numa estação escolhe, fecha a folha, atualiza o campo e devolve o foco a ele', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    await user.click(campo())
    await user.click(within(folha()).getByRole('button', { name: 'Botafogo' }))

    expect(escolhas).toHaveBeenCalledWith('Botafogo')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(campo()).toHaveAccessibleName('Estação, Botafogo')
    expect(campo()).toHaveTextContent('Botafogo')
    expect(campo()).toHaveFocus()
  })

  it.each([
    [
      'X',
      async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(
          within(folha()).getByRole('button', { name: 'Fechar' })
        )
      },
    ],
    [
      'Esc',
      async (user: ReturnType<typeof userEvent.setup>) => {
        await user.keyboard('{Escape}')
      },
    ],
    [
      'toque no fundo',
      async (user: ReturnType<typeof userEvent.setup>) => {
        const fundo = document.querySelector<HTMLElement>(
          '[data-slot="seletor-estacao-fundo"]'
        )
        if (!fundo) throw new Error('sem fundo')
        await user.click(fundo)
      },
    ],
  ])(
    'fechar sem escolher (%s) mantém a estação anterior e devolve o foco ao campo',
    async (_como, fechar) => {
      const user = userEvent.setup()
      render(<Seletor />)

      await user.click(campo())
      await user.type(busca(), 'boto')
      await fechar(user)

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(escolhas).not.toHaveBeenCalled()
      expect(campo()).toHaveAccessibleName('Estação, Praça Onze')
      expect(campo()).toHaveFocus()
    }
  )

  it('ao reabrir, a busca volta vazia, com foco, e a lista completa', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    await user.click(campo())
    await user.type(busca(), 'boto')
    await user.keyboard('{Escape}')
    await user.click(campo())

    expect(busca()).toHaveValue('')
    expect(busca()).toHaveFocus()
    expect(estacoesVisiveis()).toHaveLength(41)
  })

  it('teclado: Tab chega ao campo, Espaço abre, ↓ vai à estação atual, ↑/↓ percorrem, Enter escolhe', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    await user.tab()
    expect(campo()).toHaveFocus()
    await user.keyboard(' ')
    expect(busca()).toHaveFocus()

    const nomes = ESTACOES_METRO_EM_ORDEM_ALFABETICA.map(item => item.nome)
    const atual = nomes.indexOf('Praça Onze')

    await user.keyboard('{ArrowDown}')
    expect(
      within(folha()).getByRole('button', { name: 'Praça Onze' })
    ).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(
      within(folha()).getByRole('button', { name: nomes[atual + 1] })
    ).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(
      within(folha()).getByRole('button', { name: nomes[atual - 1] })
    ).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(escolhas).toHaveBeenCalledWith(nomes[atual - 1])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(campo()).toHaveFocus()
  })

  it('teclado: Enter abre; ↑ na primeira estação volta à busca; ↓ na última fica nela', async () => {
    const user = userEvent.setup()
    render(<Seletor />)

    campo().focus()
    await user.keyboard('{Enter}')
    await user.type(busca(), 'bo')
    const visiveis = estacoesVisiveis()
    expect(visiveis.length).toBeGreaterThan(1)

    await user.keyboard('{ArrowDown}')
    expect(visiveis[0]).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(busca()).toHaveFocus()

    for (const _ of visiveis) await user.keyboard('{ArrowDown}')
    await user.keyboard('{ArrowDown}')
    expect(visiveis[visiveis.length - 1]).toHaveFocus()
  })

  it('com a folha aberta, o resto da página fica inerte para o leitor de tela e o Tab fica preso nela', async () => {
    const user = userEvent.setup()
    const { container } = render(<Seletor />)

    await user.click(campo())

    expect(folha()).toHaveAttribute('aria-modal', 'true')
    expect(container).toHaveAttribute('aria-hidden', 'true')
    expect(
      screen.queryByRole('button', { name: 'Depois do seletor' })
    ).not.toBeInTheDocument()

    for (let i = 0; i < 50; i++) {
      await user.tab()
      expect(folha().contains(document.activeElement)).toBe(true)
    }
  })
})
