import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SapucaiAcessivelLayout from '../../../layout'
import SapucaiComoChegarTremPage, { metadata } from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

function renderRoute() {
  return render(
    <SapucaiAcessivelLayout>
      <SapucaiComoChegarTremPage />
    </SapucaiAcessivelLayout>
  )
}

function getRegiaoEtapa() {
  return screen.getByRole('region', { name: 'Como chegar à Sapucaí' })
}

function getChips() {
  return screen.getByRole('navigation', { name: 'Como você vai?' })
}

function getRegiaoSetores() {
  return screen.getByRole('region', { name: 'De trem: qual é o seu setor?' })
}

describe('Sapucaí Acessível — etapa "Como chegar", aba Trem (DEV-946)', () => {
  it('define o título da página "Como chegar de trem | Sapucaí Acessível"', () => {
    expect(metadata.title).toBe('Como chegar de trem | Sapucaí Acessível')
  })

  it('fica sob o hero compartilhado, com o título e o texto de apoio da etapa', () => {
    const { container } = renderRoute()

    const hero = screen
      .getByRole('heading', { level: 1, name: 'Sapucaí Acessível' })
      .closest('section')
    if (!hero) throw new Error('hero sem <section>')
    expect(hero.nextElementSibling).toBe(getRegiaoEtapa())
    expect(container.querySelectorAll('main')).toHaveLength(1)
    expect(container.querySelectorAll('h1')).toHaveLength(1)

    expect(
      screen.getByRole('heading', { level: 2, name: 'Como chegar à Sapucaí' })
    ).toHaveClass('text-xl', 'leading-6', 'font-medium')
    expect(
      within(getRegiaoEtapa()).getByText(
        'Mostramos o caminho completo, da saída de casa até a entrada do seu setor. Escolha como você vai.'
      )
    ).toHaveClass('text-sm', 'leading-5', 'text-foreground-light')
    // 24px abaixo do hero, 20px entre os blocos, 16px nas laterais até 1199px
    // e os 896px do layout a partir de 1200px.
    expect(getRegiaoEtapa()).toHaveClass(
      'pt-6',
      'gap-5',
      'px-4',
      'min-[1200px]:px-0'
    )
  })

  it('chips "Como você vai?": Trem selecionado e Metrô como link de volta à aba Metrô', () => {
    renderRoute()

    expect(
      screen.getByRole('heading', { level: 3, name: 'Como você vai?' })
    ).toBeInTheDocument()
    const chips = within(getChips()).getAllByRole('link')
    expect(chips.map(chip => chip.getAttribute('data-transporte'))).toEqual([
      'metro',
      'trem',
    ])

    const trem = within(getChips()).getByRole('link', { name: 'Trem' })
    expect(trem.tagName).toBe('A')
    expect(trem).toHaveAttribute('aria-current', 'page')
    expect(trem).toHaveAttribute('href', '/sapucai-acessivel/como-chegar/trem')
    expect(trem).not.toHaveAttribute('aria-disabled')
    expect(trem).toHaveClass('bg-sapucai-aba', 'text-sapucai-texto')

    const metro = within(getChips()).getByRole('link', { name: 'Metrô' })
    expect(metro.tagName).toBe('A')
    expect(metro).toHaveAttribute('href', '/sapucai-acessivel/como-chegar')
    expect(metro).not.toHaveAttribute('aria-current')
    expect(metro).toHaveClass('bg-background', 'border-border')

    expect(within(getChips()).queryByText('Em breve')).not.toBeInTheDocument()
  })

  it('chips com alvo de 56px, foco visível e ícones decorativos', () => {
    renderRoute()

    for (const item of within(getChips()).getAllByRole('listitem')) {
      expect(item).toHaveClass('flex-1')
    }
    for (const chip of within(getChips()).getAllByRole('link')) {
      expect(chip).toHaveClass(
        'min-h-14',
        'w-full',
        'rounded-xl',
        'focus-visible:ring-2',
        'focus-visible:ring-ring'
      )
      const icone = chip.querySelector('svg')
      expect(icone).toHaveAttribute('aria-hidden', 'true')
      expect(icone).toHaveClass('size-6')
    }
  })

  it('pelo teclado, o Tab passa pelos dois chips, Metrô e depois Trem', async () => {
    const user = userEvent.setup()
    renderRoute()

    const metro = within(getChips()).getByRole('link', { name: 'Metrô' })
    const trem = within(getChips()).getByRole('link', { name: 'Trem' })
    metro.focus()
    expect(metro).toHaveFocus()
    await user.tab()
    expect(trem).toHaveFocus()
  })

  it('"De trem: qual é o seu setor?" com o texto de apoio e um único card, o do setor ÍMPAR', () => {
    renderRoute()

    const regiao = getRegiaoSetores()
    expect(
      within(regiao).getByRole('heading', {
        level: 3,
        name: 'De trem: qual é o seu setor?',
      })
    ).toHaveClass('text-base', 'leading-6', 'font-medium')
    expect(
      within(regiao).getByText(
        'Veja o setor no seu ingresso e desça na estação certa.'
      )
    ).toHaveClass('text-sm', 'leading-5', 'text-foreground')

    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(1)
    expect(cards[0]).toHaveAttribute('data-setor', 'impar')
    expect(regiao).toContainElement(cards[0])
  })

  it('card do setor ÍMPAR: setores 1 a 13 e "Desça na estação Central do Brasil", sem linha nem saída', () => {
    renderRoute()

    const card = screen.getByRole('article', { name: 'Setor ÍMPAR' })
    expect(
      within(card).getByRole('heading', { level: 4, name: 'Setor ÍMPAR' })
    ).toHaveClass('uppercase', 'text-xs', 'font-medium')
    const numeros = within(card).getByRole('list', { name: 'Setores' })
    expect(
      within(numeros)
        .getAllByRole('listitem')
        .map(item => item.textContent)
    ).toEqual(['1', '3', '5', '7', '9', '11', '13'])
    for (const item of within(numeros).getAllByRole('listitem')) {
      expect(item).toHaveClass('size-8', 'rounded-full')
    }
    expect(within(card).getByText('Desça na estação')).toBeInTheDocument()
    expect(within(card).getByText('Central do Brasil')).toHaveClass(
      'text-[22px]',
      'leading-7',
      'font-medium'
    )
    expect(card).toHaveClass('bg-sapucai-lilas/50', 'rounded-2xl', 'p-4')

    expect(card.textContent).not.toMatch(/Linha|Saída|Acessibilidade/)
  })

  it('card informativo: sem link nem botão', () => {
    renderRoute()

    const card = screen.getByRole('article', { name: 'Setor ÍMPAR' })
    expect(within(card).queryByRole('link')).not.toBeInTheDocument()
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
  })

  it('os setores pares não aparecem', () => {
    renderRoute()

    expect(
      screen.queryByRole('article', { name: 'Setor PAR' })
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Praça Onze')).not.toBeInTheDocument()
    for (const par of ['2', '4', '6', '8', '10', '12']) {
      expect(screen.queryByText(par, { exact: true })).not.toBeInTheDocument()
    }
  })

  it('sem mapa nem espaço reservado: a etapa termina no card do setor', () => {
    const { container } = renderRoute()

    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(container.querySelector('iframe')).toBeNull()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(getRegiaoSetores().lastElementChild).toBe(
      screen.getByRole('article', { name: 'Setor ÍMPAR' })
    )
    expect(getRegiaoEtapa().lastElementChild).toBe(getRegiaoSetores())
    // Sem o seletor de estação e os cards de recursos do metrô.
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })
})
