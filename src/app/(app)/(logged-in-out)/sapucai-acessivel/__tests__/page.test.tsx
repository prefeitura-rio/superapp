import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import { textoVisivel } from '@/test/texto-visivel'
import { EtapaCard } from '../components/etapa-card'
import SapucaiAcessivelLayout from '../layout'
import SapucaiAcessivelPage from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

const GLOBALS_CSS = path.resolve(__dirname, '../../../../globals.css')
const ILUSTRACAO_HERO = path.resolve(
  __dirname,
  '../../../../../../public/banners/home/sapucai-acessivel.png'
)

function renderRoute() {
  return render(
    <SapucaiAcessivelLayout>
      <SapucaiAcessivelPage />
    </SapucaiAcessivelLayout>
  )
}

function getEtapasRegion() {
  return screen.getByRole('region', { name: SAPUCAI_ACESSIVEL.tituloEtapas })
}

function getEtapasList() {
  return within(getEtapasRegion()).getByRole('list')
}

function getHero() {
  const titulo = screen.getByRole('heading', {
    level: 1,
    name: 'Sapucaí Acessível',
  })
  const hero = titulo.closest('section')
  if (!hero) throw new Error('hero sem <section>')
  return { titulo, hero }
}

describe('Sapucaí Acessível — página inicial (DEV-867)', () => {
  it('mostra o hero com o título e a frase das constantes, 120px no mobile e 160px a partir de 768px', () => {
    renderRoute()

    const { hero } = getHero()
    expect(
      within(hero).getByText(
        'A energia do Carnaval do Rio com recursos de acessibilidade.'
      )
    ).toBeInTheDocument()
    expect(hero).toHaveClass('h-30', 'md:h-40')
  })

  it('monta o hero como o Handoff 8 do Figma: gradiente, raio 16px e só a ilustração à direita (DEV-938)', () => {
    renderRoute()

    const { titulo, hero } = getHero()
    expect(hero).toHaveClass(
      'bg-sapucai-hero',
      'rounded-2xl',
      'overflow-clip',
      'relative'
    )

    // Handoff 8: saem os círculos de fundo e os ícones soltos de Carnaval; o
    // destaque é só o degradê e a ilustração (DEV-938).
    expect(
      within(hero).queryByTestId('sapucai-hero-decoracao')
    ).not.toBeInTheDocument()
    expect(hero.querySelectorAll('svg')).toHaveLength(0)
    expect(hero.querySelectorAll('.rounded-full')).toHaveLength(0)
    expect(hero.querySelectorAll('img')).toHaveLength(1)

    // Ilustração nova do Handoff 8 (DEV-944), decorativa: alt vazio, nas
    // medidas do frame "Hero A" aprovado: 145×85 a 17px do topo e 3px da
    // direita no mobile; 270×152 a 4px do topo e 16px da direita a partir de
    // 768px (736 e 896).
    const ilustracao = hero.querySelector('img')
    expect(ilustracao).not.toBeNull()
    expect(ilustracao).toHaveAttribute('alt', '')
    expect(decodeURIComponent(ilustracao?.getAttribute('src') ?? '')).toContain(
      '/banners/home/sapucai-acessivel.png'
    )
    expect(ilustracao).toHaveAttribute('width', '1920')
    expect(ilustracao).toHaveAttribute('height', '1080')
    expect(ilustracao).toHaveClass(
      'top-4.25',
      'right-0.75',
      'w-36.25',
      'h-21.25',
      'md:top-1',
      'md:right-4',
      'md:w-67.5',
      'md:h-38',
      'object-contain'
    )

    // Texto: 16/20 e 12/16 no mobile; 20/28 e 14/20 light a partir de 768px.
    expect(titulo).toHaveClass(
      'text-base',
      'leading-5',
      'font-medium',
      'text-sapucai-titulo',
      'md:text-xl',
      'md:leading-7'
    )
    expect(
      within(hero).getByText(SAPUCAI_ACESSIVEL.frase, { selector: 'p' })
    ).toHaveClass(
      'text-xs',
      'leading-4',
      'md:text-sm',
      'md:leading-5',
      'md:font-light'
    )
  })

  it('usa a ilustração nova do Handoff 8: PNG 1920×1080 (16:9) com transparência (DEV-944)', () => {
    const png = readFileSync(ILUSTRACAO_HERO)
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(1920)
    expect(png.readUInt32BE(20)).toBe(1080)
    // Color type 6 do IHDR = RGBA.
    expect(png.readUInt8(25)).toBe(6)
  })

  it('mostra o título das etapas e o texto de apoio, das constantes', () => {
    renderRoute()

    const regiao = getEtapasRegion()
    const titulo = within(regiao).getByRole('heading', {
      level: 2,
      name: 'Sua noite na Sapucaí, passo a passo',
    })
    expect(titulo).toHaveClass('text-xl', 'leading-6', 'font-medium')
    expect(
      within(regiao).getByText(
        'Veja o que fazer antes, durante e depois do desfile. Toque em um passo para ver os detalhes.'
      )
    ).toHaveClass('text-sm', 'leading-5', 'text-foreground-light')
  })

  it('mostra os 4 cards na ordem das etapas', () => {
    renderRoute()

    const cards = within(getEtapasList()).getAllByRole('link')
    expect(cards).toHaveLength(4)
    expect(cards.map(card => card.getAttribute('data-etapa'))).toEqual([
      'antes-de-ir',
      'como-chegar',
      'na-sapucai',
      'como-voltar',
    ])
    expect(cards.map(card => card.textContent)).toEqual([
      expect.stringContaining('Antes de ir'),
      expect.stringContaining('Como chegar'),
      expect.stringContaining('Na Sapucaí'),
      expect.stringContaining('Como voltar'),
    ])
  })

  it('só os cards "Antes de ir" e "Como chegar" navegam; as etapas sem página estão em breve, sem href (DEV-886, DEV-893, DEV-898)', () => {
    renderRoute()

    const lista = getEtapasList()
    const anchors = Array.from(lista.querySelectorAll('a[href]'))
    expect(
      anchors.map(anchor => [
        anchor.getAttribute('data-etapa'),
        anchor.getAttribute('href'),
      ])
    ).toEqual([
      ['antes-de-ir', '/sapucai-acessivel/antes-de-ir'],
      ['como-chegar', '/sapucai-acessivel/como-chegar'],
    ])
    expect(within(lista).queryAllByText('Em breve')).toHaveLength(2)

    for (const etapa of SAPUCAI_ACESSIVEL.etapas.filter(e => !e.disponivel)) {
      const card = within(lista).getByRole('link', {
        name: `Em breve ${etapa.titulo} ${etapa.descricao}`,
      })
      expect(card.tagName).not.toBe('A')
      expect(card).not.toHaveAttribute('href')
      expect(card).toHaveAttribute('aria-disabled', 'true')
      // Fora da ordem de tabulação: o teclado não "abre" o card.
      expect(card).not.toHaveAttribute('tabindex')
      expect(within(card).getByText('Em breve')).toBeInTheDocument()
    }
  })

  it('o card "Antes de ir" liga a página inicial à rota da etapa (DEV-893)', () => {
    renderRoute()

    const etapa = SAPUCAI_ACESSIVEL.etapas[0]
    const link = within(getEtapasList()).getByRole('link', {
      name: `${etapa.titulo} ${etapa.descricao}`,
    })
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '/sapucai-acessivel/antes-de-ir')
    expect(link).not.toHaveAttribute('aria-disabled')
  })

  it('o card "Como chegar" liga a página inicial à rota da etapa, que está no ar (DEV-898)', () => {
    renderRoute()

    const link = within(getEtapasList()).getByRole('link', {
      name: 'Como chegar Caminhos acessíveis de metrô, ônibus e a pé',
    })
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '/sapucai-acessivel/como-chegar')
    expect(link).not.toHaveAttribute('aria-disabled')
    expect(within(link).queryByText('Em breve')).not.toBeInTheDocument()
  })

  it('etapa disponível continua sendo link para a rota dela, sem "em breve"', () => {
    const etapa = { ...SAPUCAI_ACESSIVEL.etapas[0], disponivel: true }
    render(
      <EtapaCard
        etapa={etapa}
        rotuloEmBreve={SAPUCAI_ACESSIVEL.rotuloEmBreve}
      />
    )

    const link = screen.getByRole('link', {
      name: `${etapa.titulo} ${etapa.descricao}`,
    })
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '/sapucai-acessivel/antes-de-ir')
    expect(link).not.toHaveAttribute('aria-disabled')
    expect(within(link).queryByText('Em breve')).not.toBeInTheDocument()
  })

  it('dá a cada card o nome acessível "título descrição"', () => {
    renderRoute()

    for (const etapa of SAPUCAI_ACESSIVEL.etapas.filter(e => e.disponivel)) {
      expect(
        screen.getByRole('link', {
          name: `${etapa.titulo} ${etapa.descricao}`,
        })
      ).toHaveAttribute('href', etapa.href)
    }
  })

  it('o nome acessível de cada card é o texto visível, sem aria-label (WCAG 2.5.3, DEV-973)', () => {
    renderRoute()

    const cards = within(getEtapasList()).getAllByRole('link')
    expect(cards).toHaveLength(SAPUCAI_ACESSIVEL.etapas.length)
    for (const card of cards) {
      expect(card).not.toHaveAttribute('aria-label')
      expect(card).toHaveAccessibleName(textoVisivel(card))
    }
  })

  it('marca as etapas indisponíveis com "em breve", no texto e no nome acessível', () => {
    renderRoute()

    const indisponiveis = SAPUCAI_ACESSIVEL.etapas.filter(e => !e.disponivel)
    expect(indisponiveis.length).toBeGreaterThan(0)

    for (const etapa of indisponiveis) {
      const link = screen.getByRole('link', {
        name: `Em breve ${etapa.titulo} ${etapa.descricao}`,
      })
      expect(within(link).getByText('Em breve')).toBeInTheDocument()
    }

    for (const etapa of SAPUCAI_ACESSIVEL.etapas.filter(e => e.disponivel)) {
      const link = screen.getByRole('link', {
        name: `${etapa.titulo} ${etapa.descricao}`,
      })
      expect(within(link).queryByText('Em breve')).not.toBeInTheDocument()
    }
  })

  it('usa grade 2×2 até 1199px, com linhas de mesma altura, e 4 colunas a partir de 1200px', () => {
    renderRoute()

    const lista = getEtapasList()
    expect(lista).toHaveClass(
      'grid',
      'grid-cols-2',
      'auto-rows-fr',
      'min-[1200px]:grid-cols-4',
      'gap-x-2',
      'gap-y-4'
    )
    expect(lista.className).not.toMatch(/(?:^|\s)(?:sm|md|lg|xl):grid-cols-/)
  })

  it('a partir de 1200px, hero e cards ocupam os 896px do max-w-4xl, sem o recuo lateral de 16px (DEV-885)', () => {
    renderRoute()

    // Até 1199px o recuo de 16px continua (360 e 768px não mudam); a partir
    // de 1200px hero e grade ocupam os 896px do layout: início em 152px na
    // viewport de 1200px e cards de (896 − 3×8) / 4 = 218px.
    const { hero } = getHero()
    expect(hero).toHaveClass('mx-4', 'min-[1200px]:mx-0')
    expect(getEtapasRegion()).toHaveClass('px-4', 'min-[1200px]:px-0')
  })

  it('cards preenchem a célula, com altura mínima de 124px, alvo de toque ≥44px e foco visível', () => {
    renderRoute()

    for (const link of within(getEtapasList()).getAllByRole('link')) {
      expect(link).toHaveClass(
        'h-full',
        'min-h-31',
        'min-w-11',
        'focus-visible:ring-2',
        'focus-visible:ring-ring'
      )
      expect(link.closest('li')).toHaveClass('h-full')
    }
  })

  it('cada card tem o fundo pastel a 50% do Figma, raio 16px e padding 16px', () => {
    renderRoute()

    const links = within(getEtapasList()).getAllByRole('link')
    const fundos = [
      'bg-sapucai-rosa/50',
      'bg-sapucai-lilas/50',
      'bg-sapucai-amarelo/50',
      'bg-sapucai-verde-agua/50',
    ]
    links.forEach((link, i) => {
      expect(link).toHaveClass(fundos[i], 'rounded-2xl', 'p-4')
      expect(link).not.toHaveClass('bg-card')
    })
  })

  it('o card "Na Sapucaí" é amarelo pastel, não lilás como o "Como chegar"', () => {
    renderRoute()

    const lista = getEtapasList()
    const naSapucai = lista.querySelector('[data-etapa="na-sapucai"]')
    const comoChegar = lista.querySelector('[data-etapa="como-chegar"]')
    if (!naSapucai || !comoChegar) throw new Error('card de etapa ausente')

    expect(naSapucai).toHaveClass(
      'bg-sapucai-amarelo/50',
      'hover:bg-sapucai-amarelo/80',
      'dark:bg-sapucai-amarelo',
      'dark:hover:bg-sapucai-amarelo/90'
    )
    expect(naSapucai.className).not.toMatch(/sapucai-lilas/)
    expect(comoChegar).toHaveClass('bg-sapucai-lilas/50')
  })

  it('cada card tem ícone de 24px à esquerda e chevron de 16px à direita, decorativos', () => {
    renderRoute()

    for (const link of within(getEtapasList()).getAllByRole('link')) {
      const icone = link.querySelector('[data-icone="etapa"]')
      const chevron = link.querySelector('[data-icone="chevron"]')
      if (!icone || !chevron) throw new Error('card sem ícone ou chevron')
      expect(icone).toHaveClass('size-6')
      expect(icone).toHaveAttribute('aria-hidden', 'true')
      expect(chevron).toHaveClass('size-4')
      expect(chevron).toHaveAttribute('aria-hidden', 'true')
      // O ícone vem antes do chevron na linha do topo do card.
      expect(
        icone.compareDocumentPosition(chevron) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    }
  })

  it('usa a tipografia do Figma: título 16/24 Medium e descrição 13/18', () => {
    renderRoute()

    for (const etapa of SAPUCAI_ACESSIVEL.etapas) {
      expect(screen.getByText(etapa.titulo)).toHaveClass(
        'text-base',
        'leading-6',
        'font-medium',
        'text-sapucai-titulo'
      )
      expect(screen.getByText(etapa.descricao)).toHaveClass(
        'text-[13px]',
        'leading-4.5',
        'text-sapucai-texto'
      )
    }
  })

  it('não traz texto próprio: título, descrição e rótulo saem das constantes', () => {
    renderRoute()

    for (const etapa of SAPUCAI_ACESSIVEL.etapas) {
      expect(screen.getByText(etapa.titulo)).toBeInTheDocument()
      expect(screen.getByText(etapa.descricao)).toBeInTheDocument()
    }
  })

  it('define no tema as cores do handoff do Figma', () => {
    const css = readFileSync(GLOBALS_CSS, 'utf8')

    expect(css).toMatch(
      /--background-image-sapucai-hero:\s*linear-gradient\(\s*135deg,\s*#f8c7e0 0%,\s*#e6c2f2 28%,\s*#c2b8f2 55%,\s*#a8e0d2 100%\s*\)/
    )
    expect(css).toContain('--color-sapucai-rosa: #fbe1ea;')
    expect(css).toContain('--color-sapucai-lilas: #e7e3f7;')
    expect(css).toContain('--color-sapucai-amarelo: #fbe7a1;')
    expect(css).toContain('--color-sapucai-verde-agua: #c9eee4;')
    expect(css).toContain('--color-sapucai-titulo: #13335a;')
    expect(css).toContain('--color-sapucai-texto: #09090b;')
  })
})
