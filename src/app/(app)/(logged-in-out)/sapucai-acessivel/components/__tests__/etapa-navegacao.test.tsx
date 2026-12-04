import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import { textoVisivel } from '@/test/texto-visivel'
import { destinosDaEtapa, EtapaNavegacao } from '../etapa-navegacao'

function comoChegar() {
  const etapa = SAPUCAI_ACESSIVEL.etapas.find(item => item.id === 'como-chegar')
  if (!etapa) throw new Error('etapa como-chegar ausente')
  return etapa
}

function navegacao() {
  return screen.getByRole('navigation', { name: 'Navegação entre etapas' })
}

function anterior() {
  return within(navegacao()).getByRole('link', { name: /^Anterior / })
}

function proxima() {
  return within(navegacao()).getByRole('link', { name: /^Próxima / })
}

// Fixture: "Como chegar" sem página, para testar o destino indisponível com
// as etapas reais da jornada; a etapa foi ao ar na DEV-898.
const comoChegarDisponivel = comoChegar().disponivel

beforeEach(() => {
  comoChegar().disponivel = false
})

afterEach(() => {
  comoChegar().disponivel = comoChegarDisponivel
})

describe('EtapaNavegacao — Anterior / Próxima (PREF-782)', () => {
  it('"Anterior" da primeira etapa leva à Página Inicial e mostra o nome do destino', () => {
    render(<EtapaNavegacao etapaAtual="antes-de-ir" />)

    const botao = anterior()
    expect(botao.tagName).toBe('A')
    expect(botao).toHaveAttribute('href', '/sapucai-acessivel')
    expect(botao).toHaveAccessibleName('Anterior Página Inicial')
    // Rótulo 14/20 e destino 18/24 Medium (Homologação 4, DEV-958).
    expect(within(botao).getByText('Anterior')).toHaveClass(
      'text-sm',
      'leading-5',
      'text-foreground-light'
    )
    expect(within(botao).getByText('Página Inicial')).toHaveClass(
      'text-lg',
      'leading-6',
      'font-medium'
    )
  })

  it('o nome acessível de "Anterior" e "Próxima" é o texto visível, sem aria-label (WCAG 2.5.3, DEV-973)', () => {
    for (const etapaAtual of [
      'antes-de-ir',
      'como-chegar',
      'na-sapucai',
    ] as const) {
      const { unmount } = render(<EtapaNavegacao etapaAtual={etapaAtual} />)

      const botoes = within(navegacao()).getAllByRole('link')
      expect(botoes).toHaveLength(2)
      for (const botao of botoes) {
        expect(botao).not.toHaveAttribute('aria-label')
        expect(botao).toHaveAccessibleName(textoVisivel(botao))
      }
      unmount()
    }
  })

  it('"Próxima" sem página mantém o azul-marinho do Handoff 3, sem "(em breve)", e não navega (DEV-941)', () => {
    render(<EtapaNavegacao etapaAtual="antes-de-ir" />)

    const botao = proxima()
    expect(botao).toHaveAccessibleName('Próxima Como chegar')
    expect(botao).toHaveTextContent(/^Próxima Como chegar$/)
    expect(botao).toHaveClass(
      'justify-end',
      'bg-sapucai-titulo',
      'text-sapucai-claro',
      'pl-3',
      'pr-2'
    )
    expect(botao).not.toHaveClass(
      'bg-sapucai-chip',
      'text-sapucai-texto',
      'cursor-not-allowed'
    )
    expect(within(botao).getByText('Próxima')).toHaveClass(
      'text-sm',
      'leading-5',
      'text-sapucai-claro/80'
    )
    expect(within(botao).getByText('Como chegar')).toHaveClass(
      'text-lg',
      'leading-6',
      'font-medium'
    )
    expect(botao.querySelector('svg')).toHaveClass('text-sapucai-claro')
    expect(within(botao).queryByText(/em breve/i)).not.toBeInTheDocument()

    expect(botao.tagName).not.toBe('A')
    expect(botao).not.toHaveAttribute('href')
    expect(botao).not.toHaveAttribute('tabindex')
    expect(botao).toHaveAttribute('aria-disabled', 'true')
  })

  it('pelo teclado, o Tab chega a "Anterior" e pula a "Próxima" sem página', async () => {
    const user = userEvent.setup()
    render(<EtapaNavegacao etapaAtual="antes-de-ir" />)

    await user.tab()
    expect(anterior()).toHaveFocus()
    await user.tab()
    expect(document.body).toHaveFocus()
  })

  it('"Próxima" vira link azul-marinho para /sapucai-acessivel/como-chegar quando a etapa estiver disponível', () => {
    comoChegar().disponivel = true

    render(<EtapaNavegacao etapaAtual="antes-de-ir" />)

    const botao = proxima()
    expect(botao.tagName).toBe('A')
    expect(botao).toHaveAttribute('href', '/sapucai-acessivel/como-chegar')
    expect(botao).toHaveAccessibleName('Próxima Como chegar')
    expect(botao).not.toHaveAttribute('aria-disabled')
    expect(botao).toHaveClass(
      'justify-end',
      'bg-sapucai-titulo',
      'text-sapucai-claro'
    )
    expect(within(botao).getByText('Próxima')).toHaveClass(
      'text-sm',
      'leading-5',
      'text-sapucai-claro/80'
    )
    expect(within(botao).getByText('Como chegar')).toHaveClass(
      'text-lg',
      'leading-6',
      'font-medium'
    )
  })

  it('dois botões de mesma largura, raio 16px, 64px de altura e foco visível (DEV-958)', () => {
    render(<EtapaNavegacao etapaAtual="antes-de-ir" />)

    expect(navegacao()).toHaveClass(
      'flex',
      'gap-2',
      'px-4',
      // Vão fixo de 16px até o carrossel (Homologação 3, DEV-942).
      'pt-4',
      'pb-16',
      'min-[1200px]:px-0'
    )
    const botoes = navegacao().querySelectorAll('[data-navegacao]')
    expect(
      Array.from(botoes).map(botao => botao.getAttribute('data-navegacao'))
    ).toEqual(['anterior', 'proxima'])
    for (const botao of botoes) {
      expect(botao).toHaveClass(
        'flex-1',
        'basis-0',
        // 10 + 20 (rótulo) + 24 (destino) + 10 = 64px (Homologação 4).
        'min-h-16',
        'rounded-2xl',
        'py-2.5',
        'focus-visible:ring-2',
        'focus-visible:ring-ring',
        'motion-reduce:transition-none'
      )
    }
    expect(anterior()).toHaveClass('bg-card', 'pl-2', 'pr-3')
    expect(proxima()).toHaveClass('pl-3', 'pr-2')
  })

  it('os chevrons são decorativos, têm 28px e a cor do título do destino', () => {
    render(<EtapaNavegacao etapaAtual="antes-de-ir" />)

    const icones = navegacao().querySelectorAll('svg')
    expect(icones).toHaveLength(2)
    for (const icone of icones) {
      expect(icone).toHaveAttribute('aria-hidden', 'true')
      expect(icone).toHaveClass('size-7')
      expect(icone).not.toHaveClass('size-6')
    }
    expect(anterior().querySelector('svg')).toHaveClass('text-foreground')
    // Chevron à esquerda em "Anterior" e à direita em "Próxima".
    expect(anterior().firstElementChild?.tagName.toLowerCase()).toBe('svg')
    expect(proxima().lastElementChild?.tagName.toLowerCase()).toBe('svg')
  })
})

describe('destinosDaEtapa (PREF-782)', () => {
  it('segue a ordem da jornada; a primeira volta à página inicial e a última não tem próxima', () => {
    expect(destinosDaEtapa('antes-de-ir')).toEqual({
      anterior: {
        titulo: 'Página Inicial',
        href: '/sapucai-acessivel',
        disponivel: true,
      },
      proxima: {
        titulo: 'Como chegar',
        href: '/sapucai-acessivel/como-chegar',
        disponivel: false,
      },
    })
    expect(destinosDaEtapa('na-sapucai')).toEqual({
      anterior: {
        titulo: 'Como chegar',
        href: '/sapucai-acessivel/como-chegar',
        disponivel: false,
      },
      proxima: {
        titulo: 'Como voltar',
        href: '/sapucai-acessivel/como-voltar',
        disponivel: false,
      },
    })
    expect(destinosDaEtapa('como-voltar').proxima).toBeNull()
  })

  it('"Anterior" de uma etapa sem página não muda: cinza com "em breve"', () => {
    render(<EtapaNavegacao etapaAtual="na-sapucai" />)

    const botao = anterior()
    expect(botao).toHaveAccessibleName('Anterior (em breve) Como chegar')
    expect(botao).not.toHaveAttribute('href')
    expect(botao).toHaveAttribute('aria-disabled', 'true')
    expect(botao).toHaveClass('cursor-not-allowed', 'bg-sapucai-chip')
    expect(within(botao).getByText('Anterior (em breve)')).toBeInTheDocument()
    expect(botao.firstElementChild?.tagName.toLowerCase()).toBe('svg')
  })

  it('"Próxima" de uma etapa intermediária sem página também fica azul-marinho', () => {
    render(<EtapaNavegacao etapaAtual="na-sapucai" />)

    const botao = proxima()
    expect(botao).toHaveAccessibleName('Próxima Como voltar')
    expect(botao).not.toHaveAttribute('href')
    expect(botao).toHaveAttribute('aria-disabled', 'true')
    expect(botao).toHaveClass('bg-sapucai-titulo', 'text-sapucai-claro')
    expect(botao).not.toHaveClass('bg-sapucai-chip')
  })
})
