import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { EmpregabilidadeVaga } from '@/http-courses/models'
import { VagaCard } from '../vaga-card'
import { transformVagaToCardData } from '../vagas-utils'

const UUID = '45a1378e-9452-44ac-abbe-337e42eae217'
const SLUG = 'agente-de-campo-45a1378e9452'

function vaga(
  overrides: Partial<EmpregabilidadeVaga> = {}
): EmpregabilidadeVaga {
  return {
    id: UUID,
    slug: SLUG,
    titulo: 'Agente de Campo',
    status: 'publicado_ativo',
    ...overrides,
  }
}

describe('VagaCard — URL de SEO', () => {
  it('leva o slug da API para o card', () => {
    expect(transformVagaToCardData(vaga())).toMatchObject({
      id: UUID,
      slug: SLUG,
    })
  })

  it('aponta para /servicos/trabalho/<slug>', () => {
    render(<VagaCard vaga={transformVagaToCardData(vaga())} variant="all" />)

    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      `/servicos/trabalho/${SLUG}`
    )
  })

  it('mantém o link pelo id quando a vaga não tem slug', () => {
    render(
      <VagaCard
        vaga={transformVagaToCardData(vaga({ slug: undefined }))}
        variant="recent"
      />
    )

    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      `/servicos/trabalho/${UUID}`
    )
  })
})

// Razão de contraste WCAG 2.x entre duas cores RGB (0–255)
function contrastRatio(
  a: [number, number, number],
  b: [number, number, number]
): number {
  const luminance = (rgb: [number, number, number]) => {
    const [r, g, bl] = rgb.map(c => {
      const s = c / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('VagaCard — contraste do "Publicada em" (WCAG AA)', () => {
  const RECENT_BG: [number, number, number] = [0x3e, 0x57, 0x82]
  const card = {
    id: UUID,
    slug: SLUG,
    titulo: 'Agente de Campo',
    empresaNome: 'Empresa Exemplo',
    badges: [],
    dataPublicacao: '01/11/2026',
  }

  it('usa branco com opacidade de contraste ≥ 4.5:1 sobre o fundo do card recente', () => {
    render(<VagaCard vaga={card} variant="recent" />)

    expect(screen.getByRole('link').className).toContain('bg-[#3E5782]')
    const publicada = screen.getByText('Publicada em 01/11/2026')
    expect(publicada.className).not.toContain('rgba(255,255,255,0.60)')

    const match = publicada.className.match(
      /(?:^|\s)text-white(?:\/(\d+))?(?:\s|$)/
    )
    expect(match).not.toBeNull()
    const alpha = match?.[1] ? Number(match[1]) / 100 : 1
    const blended = RECENT_BG.map(c => alpha * 255 + (1 - alpha) * c) as [
      number,
      number,
      number,
    ]

    expect(contrastRatio(blended, RECENT_BG)).toBeGreaterThanOrEqual(4.5)
  })

  // Fundo do card da listagem geral (`bg-card`): `--card` em globals.css
  const ALL_BG_LIGHT: [number, number, number] = [0xf1, 0xf1, 0xf4]
  const ALL_BG_DARK: [number, number, number] = [0x18, 0x18, 0x1b]

  function hexClassColor(
    className: string,
    prefix: '' | 'dark:'
  ): [number, number, number] | null {
    const escaped = prefix.replace(':', '\\:')
    const match = className.match(
      new RegExp(`(?:^|\\s)${escaped}text-\\[#([0-9a-fA-F]{6})\\](?:\\s|$)`)
    )
    if (!match) return null
    const hex = match[1]
    return [0, 2, 4].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as [
      number,
      number,
      number,
    ]
  }

  it('usa cor de contraste ≥ 4.5:1 sobre o fundo claro do card "all"', () => {
    render(<VagaCard vaga={card} variant="all" />)

    expect(screen.getByRole('link').className).toContain('bg-card')
    const publicada = screen.getByText('Publicada em 01/11/2026')
    expect(publicada.className).not.toContain('text-[#0084D1]')

    const light = hexClassColor(publicada.className, '')
    expect(light).not.toBeNull()
    expect(
      contrastRatio(light as [number, number, number], ALL_BG_LIGHT)
    ).toBeGreaterThanOrEqual(4.5)
  })

  it('usa cor de contraste ≥ 4.5:1 sobre o fundo escuro do card "all"', () => {
    render(<VagaCard vaga={card} variant="all" />)

    const dark = hexClassColor(
      screen.getByText('Publicada em 01/11/2026').className,
      'dark:'
    )
    expect(dark).not.toBeNull()
    expect(
      contrastRatio(dark as [number, number, number], ALL_BG_DARK)
    ).toBeGreaterThanOrEqual(4.5)
  })
})

describe('VagaCard — contraste dos badges de informação (WCAG AA)', () => {
  // Fundo do card da listagem geral (`bg-card`) e cor do `bg-foreground/5`
  // do badge, de `--card` e `--foreground` em globals.css
  const CARD_LIGHT: [number, number, number] = [0xf1, 0xf1, 0xf4]
  const CARD_DARK: [number, number, number] = [0x18, 0x18, 0x1b]
  const FOREGROUND_LIGHT: [number, number, number] = [0x09, 0x09, 0x0b]
  const FOREGROUND_DARK: [number, number, number] = [0xf8, 0xfa, 0xfc]

  function blend(
    top: [number, number, number],
    alpha: number,
    bottom: [number, number, number]
  ): [number, number, number] {
    return top.map((c, i) => alpha * c + (1 - alpha) * bottom[i]) as [
      number,
      number,
      number,
    ]
  }

  function hexClassColor(
    className: string,
    prefix: '' | 'dark:'
  ): [number, number, number] | null {
    const escaped = prefix.replace(':', '\\:')
    const match = className.match(
      new RegExp(`(?:^|\\s)${escaped}text-\\[#([0-9a-fA-F]{6})\\](?:\\s|$)`)
    )
    if (!match) return null
    const hex = match[1]
    return [0, 2, 4].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as [
      number,
      number,
      number,
    ]
  }

  const card = {
    id: UUID,
    slug: SLUG,
    titulo: 'Agente de Campo',
    empresaNome: 'Empresa Exemplo',
    badges: [
      { text: 'Temporário', type: 'regime' as const },
      { text: 'Laranjeiras', type: 'bairro' as const },
      { text: 'R$ 3.000', type: 'salary' as const },
      { text: '20 vagas', type: 'contratacoes' as const },
    ],
  }

  function badges(): HTMLElement[] {
    return card.badges.map(
      b => screen.getByText(b.text).parentElement as HTMLElement
    )
  }

  function badgeAlpha(className: string): number {
    const match = className.match(/(?:^|\s)bg-foreground\/(\d+)(?:\s|$)/)
    expect(match).not.toBeNull()
    return Number(match?.[1]) / 100
  }

  it('não usa a cor #71717B (3,83:1) nos badges do card "all"', () => {
    render(<VagaCard vaga={card} variant="all" />)

    for (const badge of badges()) {
      expect(badge.getAttribute('style') ?? '').not.toContain('#71717B')
    }
  })

  it('usa cor de contraste ≥ 4.5:1 sobre o fundo claro do badge', () => {
    render(<VagaCard vaga={card} variant="all" />)

    expect(screen.getByRole('link').className).toContain('bg-card')
    for (const badge of badges()) {
      const bg = blend(
        FOREGROUND_LIGHT,
        badgeAlpha(badge.className),
        CARD_LIGHT
      )
      const color = hexClassColor(badge.className, '')
      expect(color).not.toBeNull()
      expect(
        contrastRatio(color as [number, number, number], bg)
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('usa cor de contraste ≥ 4.5:1 sobre o fundo escuro do badge', () => {
    render(<VagaCard vaga={card} variant="all" />)

    for (const badge of badges()) {
      const bg = blend(FOREGROUND_DARK, badgeAlpha(badge.className), CARD_DARK)
      const color = hexClassColor(badge.className, 'dark:')
      expect(color).not.toBeNull()
      expect(
        contrastRatio(color as [number, number, number], bg)
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('mantém o texto branco nos badges do card recente', () => {
    render(<VagaCard vaga={card} variant="recent" />)

    for (const badge of badges()) {
      expect(badge.className).toContain('text-white')
    }
  })
})

describe('VagaCard — variante "perfil" ("Vagas com o seu perfil")', () => {
  // Fundo do card (`bg-background`) e do badge (`bg-foreground/5`), de
  // `--background` e `--foreground` em globals.css
  const BG_LIGHT: [number, number, number] = [0xf9, 0xfa, 0xfb]
  const BG_DARK: [number, number, number] = [0x09, 0x09, 0x0b]
  const FOREGROUND_LIGHT: [number, number, number] = [0x09, 0x09, 0x0b]
  const FOREGROUND_DARK: [number, number, number] = [0xf8, 0xfa, 0xfc]

  function hex(
    className: string,
    prefix: '' | 'dark:'
  ): [number, number, number] {
    const escaped = prefix.replace(':', '\\:')
    const match = className.match(
      new RegExp(`(?:^|\\s)${escaped}text-\\[#([0-9a-fA-F]{6})\\](?:\\s|$)`)
    )
    expect(match).not.toBeNull()
    const h = match?.[1] ?? '000000'
    return [0, 2, 4].map(i => Number.parseInt(h.slice(i, i + 2), 16)) as [
      number,
      number,
      number,
    ]
  }

  function blend(
    top: [number, number, number],
    alpha: number,
    bottom: [number, number, number]
  ): [number, number, number] {
    return top.map((c, i) => alpha * c + (1 - alpha) * bottom[i]) as [
      number,
      number,
      number,
    ]
  }

  const card = {
    id: UUID,
    slug: SLUG,
    titulo: 'Operador de Supermercados - Setor Hortifruti',
    empresaNome: 'Super Pax',
    dataPublicacao: '20 MAI',
    badges: [
      { text: 'Efetivo (CLT)', type: 'regime' as const },
      { text: 'Presencial', type: 'modality' as const },
      { text: 'Cachambi', type: 'bairro' as const },
      { text: 'R$ 1.769', type: 'salary' as const },
      { text: '10 vagas', type: 'contratacoes' as const },
    ],
  }

  function textosDosBadges(): string[] {
    const link = screen.getByRole('link')
    return Array.from(link.querySelectorAll('span[class*="rounded-full"]')).map(
      b => b.textContent ?? ''
    )
  }

  it('é um card claro, com fundo `background` e cantos arredondados', () => {
    render(<VagaCard vaga={card} variant="perfil" />)

    const link = screen.getByRole('link')
    expect(link).toHaveClass('bg-background', 'rounded-2xl', 'p-6')
    expect(link).not.toHaveClass('bg-[#3E5782]')
    expect(link).not.toHaveClass('bg-card')
    expect(link).toHaveAttribute('href', `/servicos/trabalho/${SLUG}`)
  })

  it('mostra o logo num círculo de 36px com borda', () => {
    render(<VagaCard vaga={card} variant="perfil" />)

    const inicial = screen.getByText('S')
    const circulo = inicial.parentElement as HTMLElement
    expect(circulo).toHaveClass(
      'size-9',
      'border',
      'border-border',
      'rounded-full'
    )
  })

  it('deixa o título da vaga em até 3 linhas', () => {
    render(<VagaCard vaga={card} variant="perfil" />)

    const titulo = screen.getByRole('heading', { level: 3 })
    expect(titulo).toHaveClass('line-clamp-3', 'text-foreground')
    expect(titulo).not.toHaveClass('line-clamp-2')
  })

  it('mostra os mesmos badges que o card de "Mais recentes", na mesma ordem', () => {
    const { unmount } = render(<VagaCard vaga={card} variant="recent" />)
    const doRecente = textosDosBadges()
    unmount()

    render(<VagaCard vaga={card} variant="perfil" />)
    const doPerfil = textosDosBadges()

    expect(doPerfil).toEqual(doRecente)
    expect(doPerfil).toHaveLength(4)
    expect(doPerfil).toContain('10 vagas')
  })

  it('mostra o ícone em cada badge', () => {
    render(<VagaCard vaga={card} variant="perfil" />)

    const badges = screen
      .getByRole('link')
      .querySelectorAll('span[class*="rounded-full"]')
    for (const badge of badges) {
      expect(badge.querySelector('svg')).not.toBeNull()
    }
  })

  it('não usa a cor #0084D1 (3,85:1) no "Publicada em" e passa de 4.5:1 no claro e no escuro', () => {
    render(<VagaCard vaga={card} variant="perfil" />)

    const publicada = screen.getByText('Publicada em 20 MAI')
    expect(publicada.className).not.toContain('text-card-2')
    expect(publicada.className).not.toContain('#0084D1')
    expect(
      contrastRatio(hex(publicada.className, ''), BG_LIGHT)
    ).toBeGreaterThanOrEqual(4.5)
    expect(
      contrastRatio(hex(publicada.className, 'dark:'), BG_DARK)
    ).toBeGreaterThanOrEqual(4.5)
  })

  it('os badges passam de 4.5:1 sobre o próprio fundo, no claro e no escuro', () => {
    render(<VagaCard vaga={card} variant="perfil" />)

    const badges = Array.from(
      screen.getByRole('link').querySelectorAll('span[class*="rounded-full"]')
    ) as HTMLElement[]
    expect(badges.length).toBeGreaterThan(0)
    for (const badge of badges) {
      const alpha = badge.className.match(
        /(?:^|\s)bg-foreground\/(\d+)(?:\s|$)/
      )
      expect(alpha).not.toBeNull()
      const a = Number(alpha?.[1]) / 100
      expect(
        contrastRatio(
          hex(badge.className, ''),
          blend(FOREGROUND_LIGHT, a, BG_LIGHT)
        )
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastRatio(
          hex(badge.className, 'dark:'),
          blend(FOREGROUND_DARK, a, BG_DARK)
        )
      ).toBeGreaterThanOrEqual(4.5)
    }
  })
})
