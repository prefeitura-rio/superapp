import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SapucaiAcessivelLayout from '../../../layout'
import SapucaiComoChegarTremPage, { metadata } from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

const { sendGAEvent, sendGAEventToDataLayer } = vi.hoisted(() => ({
  sendGAEvent: vi.fn(),
  sendGAEventToDataLayer: vi.fn(),
}))

vi.mock('@/lib/analytics/send-ga-event', () => ({ sendGAEvent }))
vi.mock('@next/third-parties/google', () => ({
  sendGAEvent: sendGAEventToDataLayer,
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

function iconeDoChip(chip: HTMLElement) {
  const icone = chip.querySelector<HTMLImageElement>(
    'img[data-icone-transporte]'
  )
  if (!icone) throw new Error('chip sem selo de transporte')
  return icone
}

/** O `src` do next/image traz o arquivo de `public/` codificado em `url=`. */
function arquivoDoIcone(icone: HTMLImageElement) {
  const src = icone.getAttribute('src') ?? ''
  const url = new URL(src, 'http://localhost').searchParams.get('url')
  return url ?? src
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
      const icone = iconeDoChip(chip)
      expect(icone).toHaveAttribute('alt', '')
      expect(icone).toHaveAttribute('width', '28')
      expect(icone).toHaveAttribute('height', '28')
      expect(icone).toHaveClass('size-7')
    }
  })

  it('selos da legenda do mapa nas abas: icone-metro.png no Metrô e icone-trem.png no Trem (DEV-956)', () => {
    renderRoute()

    const metro = within(getChips()).getByRole('link', { name: 'Metrô' })
    const trem = within(getChips()).getByRole('link', { name: 'Trem' })
    expect(arquivoDoIcone(iconeDoChip(metro))).toBe(
      '/sapucai-acessivel/icone-metro.png'
    )
    expect(arquivoDoIcone(iconeDoChip(trem))).toBe(
      '/sapucai-acessivel/icone-trem.png'
    )
    expect(getChips().querySelector('svg')).toBeNull()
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

  it('card do setor ÍMPAR: setores 1 a 13 em texto corrido, sem bolinhas (DEV-955), e "Desça na estação Central do Brasil", sem linha nem saída', () => {
    renderRoute()

    const card = screen.getByRole('article', { name: 'Setor ÍMPAR' })
    expect(
      within(card).getByRole('heading', { level: 4, name: 'Setor ÍMPAR' })
    ).toHaveClass('uppercase', 'text-xs', 'font-medium')
    expect(
      within(card).getByText('Setores 1, 3, 5, 7, 9, 11 e 13')
    ).toHaveClass('text-base', 'text-sapucai-titulo')
    expect(within(card).queryByRole('list')).not.toBeInTheDocument()
    expect(card.querySelector('.rounded-full')).toBeNull()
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
    expect(screen.queryByText(/Setores 2, 4/)).not.toBeInTheDocument()
  })

  it('sem mapa nem espaço reservado: o card do setor é seguido só pelas estações com elevador', () => {
    const { container } = renderRoute()

    // Além dos selos das abas (DEV-956), só a ilustração do hero.
    expect(
      container.querySelectorAll('img:not([data-icone-transporte])')
    ).toHaveLength(1)
    expect(container.querySelector('iframe')).toBeNull()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(getRegiaoSetores().lastElementChild).toBe(
      screen.getByRole('article', { name: 'Setor ÍMPAR' })
    )
    expect(getRegiaoSetores().nextElementSibling).toBe(getRegiaoEstacoes())
    expect(getRegiaoEtapa().lastElementChild).toBe(getRegiaoEstacoes())
    // Sem o seletor de estação e os cards de recursos do metrô.
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /^Estação, / })
    ).not.toBeInTheDocument()
  })
})

function getRegiaoEstacoes() {
  return screen.getByRole('region', { name: 'Estações de trem com elevador' })
}

function getListaEstacoes() {
  return within(getRegiaoEstacoes()).getByRole('list', {
    name: 'Estações de trem com elevador',
  })
}

const ESTACOES_ESPERADAS = [
  'Bonsucesso',
  'Cascadura',
  'Deodoro',
  'Madureira',
  'Magalhães Bastos',
  'Manguinhos',
  'Maracanã',
  'Mocidade Padre Miguel',
  'Olímpica de Engenho de Dentro',
  'Quintino',
  'Ricardo de Albuquerque',
  'São Cristóvão',
  'São Francisco Xavier',
]

describe('Sapucaí Acessível — aba Trem, estações com elevador e nota (DEV-947)', () => {
  it('título "Estações de trem com elevador" e o texto de apoio', () => {
    renderRoute()

    const regiao = getRegiaoEstacoes()
    expect(regiao.tagName).toBe('SECTION')
    expect(regiao).toHaveClass('flex', 'flex-col', 'gap-2')
    expect(
      within(regiao).getByRole('heading', {
        level: 3,
        name: 'Estações de trem com elevador',
      })
    ).toHaveClass('text-base', 'leading-6', 'font-medium', 'text-foreground')
    expect(
      within(regiao).getByText('Estas são as estações com elevador informado.')
    ).toHaveClass('text-sm', 'leading-5', 'text-foreground-light')
  })

  it('lista semântica (ul/li) com as 13 estações em ordem alfabética, o nome como conteúdo', () => {
    renderRoute()

    const lista = getListaEstacoes()
    expect(lista.tagName).toBe('UL')
    const itens = within(lista).getAllByRole('listitem')
    expect(itens).toHaveLength(13)
    for (const item of itens) expect(item.tagName).toBe('LI')
    expect(itens.map(item => item.textContent)).toEqual(
      ESTACOES_ESPERADAS.map(nome => `✓${nome}`)
    )
    // O leitor de tela lê só o nome: a marca ✓ fica fora da árvore acessível.
    for (const [indice, item] of itens.entries()) {
      expect(within(item).getByText(ESTACOES_ESPERADAS[indice])).toBeVisible()
    }
  })

  it('um único card #f1f1f4 com divisores de 1px #d4d4d8 entre as linhas', () => {
    renderRoute()

    expect(within(getRegiaoEstacoes()).getAllByRole('list')).toHaveLength(1)
    const lista = getListaEstacoes()
    expect(lista).toHaveClass('bg-card', 'rounded-2xl', 'px-4', 'py-2')
    for (const item of within(lista).getAllByRole('listitem')) {
      expect(item).toHaveClass(
        'border-t',
        'border-terciary',
        'first:border-t-0',
        'py-2.5',
        'gap-3'
      )
    }
  })

  it('cada linha tem a marca verde ✓ decorativa (aria-hidden) antes do nome', () => {
    renderRoute()

    for (const item of within(getListaEstacoes()).getAllByRole('listitem')) {
      const marca = item.firstElementChild
      expect(marca).toHaveTextContent('✓')
      expect(marca).toHaveAttribute('aria-hidden', 'true')
      expect(marca).toHaveClass(
        'size-6',
        'rounded-full',
        'bg-sapucai-tem',
        'text-sapucai-claro'
      )
    }
  })

  it('nomes longos quebram em vez de serem cortados', () => {
    renderRoute()

    const nome = within(getListaEstacoes()).getByText(
      'Olímpica de Engenho de Dentro'
    )
    expect(nome).toHaveClass('min-w-0', 'break-words', 'text-sm', 'leading-5')
    expect(nome.className).not.toMatch(/truncate|line-clamp|whitespace-nowrap/)
    expect(getListaEstacoes()).toHaveClass('flex-col')
  })

  it('lista informativa: sem link, botão nem seletor de estação', () => {
    renderRoute()

    const lista = getListaEstacoes()
    expect(within(lista).queryByRole('link')).not.toBeInTheDocument()
    expect(within(lista).queryByRole('button')).not.toBeInTheDocument()
    expect(
      within(getRegiaoEstacoes()).queryByRole('combobox')
    ).not.toBeInTheDocument()
    expect(
      within(getRegiaoEstacoes()).queryByRole('group')
    ).not.toBeInTheDocument()
  })

  it('nota abaixo da lista, sem números, com o link externo para o site dos Trens RJ', () => {
    renderRoute()

    const regiao = getRegiaoEstacoes()
    const nota = regiao.lastElementChild
    expect(getListaEstacoes().nextElementSibling).toBe(nota)
    expect(nota?.tagName).toBe('P')
    expect(nota).toHaveClass(
      'text-[13px]',
      'leading-4.5',
      'text-foreground-light'
    )
    expect(nota).toHaveTextContent(
      'Não encontramos informação divulgada sobre elevador nas outras estações. Antes de sair de casa, confira os detalhes de cada estação no site dos Trens RJ (abre em nova aba).'
    )
    expect(nota?.textContent).not.toMatch(/\d/)

    const link = within(regiao).getByRole('link', {
      name: 'site dos Trens RJ (abre em nova aba)',
    })
    expect(nota).toContainElement(link)
    expect(link).toHaveAttribute(
      'href',
      'https://trensrj.com.br/pt/conheca-as-estacoes'
    )
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveClass('underline', 'focus-visible:ring-2')
  })

  it('nunca escreve "Não há"', () => {
    const { container } = renderRoute()

    expect(container.textContent).not.toMatch(/não há/i)
  })
})

describe('Sapucaí Acessível — navegação Anterior / Próxima da aba Trem (DEV-948)', () => {
  function getNavegacao() {
    return screen.getByRole('navigation', { name: 'Navegação entre etapas' })
  }

  it('fecha a página, logo depois da seção da etapa, como na aba Metrô (Figma 167:2518)', () => {
    const { container } = renderRoute()

    const navegacao = getNavegacao()
    expect(navegacao.tagName).toBe('NAV')
    expect(getRegiaoEtapa().nextElementSibling).toBe(navegacao)
    expect(container.querySelector('main')?.lastElementChild).toBe(navegacao)
    expect(getRegiaoEstacoes().nextElementSibling).toBeNull()
    // Mesmo componente da aba Metrô: 16px acima, 16px nas laterais até 1199px
    // e 64px abaixo; os 896px do layout a partir de 1200px.
    expect(navegacao).toHaveClass('pt-4', 'px-4', 'pb-16', 'min-[1200px]:px-0')
    expect(
      screen.getAllByRole('navigation', { name: 'Navegação entre etapas' })
    ).toHaveLength(1)
  })

  it('"Anterior" leva a Antes de ir, em #f1f1f4', () => {
    renderRoute()

    const anterior = within(getNavegacao()).getByRole('link', {
      name: 'Anterior Antes de ir',
    })
    expect(anterior.tagName).toBe('A')
    expect(anterior).toHaveAttribute('href', '/sapucai-acessivel/antes-de-ir')
    expect(anterior).not.toHaveAttribute('aria-disabled')
    expect(anterior).toHaveAttribute('data-navegacao', 'anterior')
    expect(anterior).toHaveClass('bg-card', 'min-h-16', 'rounded-2xl')
    expect(within(anterior).getByText('Anterior')).toBeInTheDocument()
    expect(within(anterior).getByText('Antes de ir')).toHaveClass(
      'text-lg',
      'leading-6',
      'font-medium'
    )
  })

  it('"Próxima" mostra Na Sapucaí em azul-marinho, sem link enquanto a etapa não tem página', () => {
    renderRoute()

    const proxima = within(getNavegacao()).getByRole('link', {
      name: 'Próxima Na Sapucaí',
    })
    expect(within(proxima).getByText('Próxima')).toBeInTheDocument()
    expect(within(proxima).getByText('Na Sapucaí')).toBeInTheDocument()
    expect(proxima.tagName).not.toBe('A')
    expect(proxima).not.toHaveAttribute('href')
    expect(proxima).not.toHaveAttribute('tabindex')
    expect(proxima).toHaveAttribute('aria-disabled', 'true')
    expect(proxima).toHaveAttribute('data-navegacao', 'proxima')
    expect(proxima).toHaveClass('bg-sapucai-titulo', 'text-sapucai-claro')
  })

  it('a navegação é a mesma da aba Metrô (mesmos destinos e rótulos)', async () => {
    const { default: SapucaiComoChegarPage } = await import('../../page')
    const { container: metro } = render(<SapucaiComoChegarPage />)
    const navMetro = metro.querySelector(
      'nav[aria-label="Navegação entre etapas"]'
    )
    if (!navMetro) throw new Error('aba Metrô sem a navegação entre etapas')
    const htmlMetro = navMetro.outerHTML
    metro.remove()

    const { container: trem } = render(<SapucaiComoChegarTremPage />)
    const navTrem = trem.querySelector(
      'nav[aria-label="Navegação entre etapas"]'
    )
    expect(navTrem?.outerHTML).toBe(htmlMetro)
  })

  it('pelo teclado, o Tab vai do link da fonte à "Anterior" e sai sem parar na "Próxima" sem página', async () => {
    const user = userEvent.setup()
    renderRoute()

    const navegacao = getNavegacao()
    const anterior = within(navegacao).getByRole('link', {
      name: 'Anterior Antes de ir',
    })
    const linkFonte = screen.getByRole('link', {
      name: 'site dos Trens RJ (abre em nova aba)',
    })
    linkFonte.focus()
    await user.tab()
    expect(anterior).toHaveFocus()
    expect(anterior).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-ring'
    )
    await user.tab()
    expect(navegacao.contains(document.activeElement)).toBe(false)
  })

  it('ícones da navegação decorativos: o leitor de tela lê só "Anterior Antes de ir" e "Próxima Na Sapucaí"', () => {
    renderRoute()

    for (const icone of getNavegacao().querySelectorAll('svg')) {
      expect(icone).toHaveAttribute('aria-hidden', 'true')
      expect(icone).toHaveAttribute('focusable', 'false')
    }
    const links = within(getNavegacao()).getAllByRole('link')
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAccessibleName('Anterior Antes de ir')
    expect(links[1]).toHaveAccessibleName('Próxima Na Sapucaí')
  })
})

describe('Sapucaí Acessível — aba Trem sem backend e sem GA (DEV-948)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sendGAEvent.mockClear()
    sendGAEventToDataLayer.mockClear()
  })

  it('não chama o backend nem envia evento de GA ao renderizar, navegar por Tab e clicar', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const user = userEvent.setup()
    const { container } = renderRoute()

    for (const link of screen.getAllByRole('link')) {
      if (link.getAttribute('aria-disabled') === 'true') {
        await user.click(link)
      }
    }
    await user.click(screen.getByRole('article', { name: 'Setor ÍMPAR' }))
    await user.click(screen.getByText('Bonsucesso'))
    const metro = screen.getByRole('link', { name: 'Metrô' })
    metro.focus()
    for (let i = 0; i < 6; i++) await user.tab()

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(sendGAEvent).not.toHaveBeenCalled()
    expect(sendGAEventToDataLayer).not.toHaveBeenCalled()
    expect(container.querySelector('script')).toBeNull()
  })

  it('nunca escreve "Não há" em nenhum ponto da página, navegação incluída', () => {
    const { container } = renderRoute()

    expect(container.textContent).not.toMatch(/não há/i)
    for (const el of container.querySelectorAll('[aria-label]')) {
      expect(el.getAttribute('aria-label')).not.toMatch(/não há/i)
    }
  })
})
