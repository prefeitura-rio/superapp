import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OportunidadesCariocas } from '../oportunidades-cariocas'

// Handoff (PREF-716): a faixa intermediária começa na passagem de 576px.
// Convenção do repositório: `max-[576px]:` = mobile, `min-[577px]:` = intermediário.
const BREAKPOINT_INTERMEDIARIO = 'min-[577px]:'

function classesDe(element: Element): string[] {
  return (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
}

function todasAsClasses(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('[class]')).flatMap(classesDe)
}

// WCAG 1.4.3 (AA): texto que não é grande precisa de pelo menos 4,5:1.
const CONTRASTE_MINIMO_AA = 4.5

type Rgb = [number, number, number]

// O jsdom não resolve classes Tailwind: sem a cor inline o texto cairia na cor
// padrão (preto) e o teste mediria outra coisa. Por isso o card define as três
// cores via `style` e o teste exige que elas existam.
function paraRgb(cor: string, onde: string): Rgb {
  const partes = cor.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
  if (!partes) {
    throw new Error(
      `Cor inline de ${onde} ausente ou em formato não esperado: "${cor}"`
    )
  }
  return [Number(partes[1]), Number(partes[2]), Number(partes[3])]
}

function luminancia([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map(canal => {
    const c = canal / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

function contraste(a: Rgb, b: Rgb): number {
  const [maior, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (maior + 0.05) / (menor + 0.05)
}

describe('OportunidadesCariocas', () => {
  it('não usa o breakpoint sm: (640px) do Tailwind', () => {
    const { container } = render(<OportunidadesCariocas />)

    const classesSm = todasAsClasses(container).filter(c => c.startsWith('sm:'))
    expect(classesSm).toEqual([])
  })

  it.each([
    ['Cursos Gratuitos', '/servicos/cursos'],
    ['Vagas de Trabalho', '/servicos/trabalho'],
  ])(
    'card "%s" troca de altura (240px → 160px) a partir de 577px',
    (titulo, href) => {
      render(<OportunidadesCariocas />)

      const card = screen.getByRole('link', { name: new RegExp(titulo) })
      expect(card).toHaveAttribute('href', href)
      const classes = classesDe(card)
      expect(classes).toContain('h-60')
      expect(classes).toContain(`${BREAKPOINT_INTERMEDIARIO}h-40`)
    }
  )

  it('alterna os grupos de personagem mobile/intermediário em 577px', () => {
    const { container } = render(<OportunidadesCariocas />)

    const classes = todasAsClasses(container)
    expect(
      classes.filter(c => c === `${BREAKPOINT_INTERMEDIARIO}hidden`)
    ).toHaveLength(4)
    expect(
      classes.filter(c => c === `${BREAKPOINT_INTERMEDIARIO}block`)
    ).toHaveLength(2)
  })

  it('aumenta a tipografia (título 16px, subtítulo e botão 14px, linha 20px) a partir de 577px', () => {
    render(<OportunidadesCariocas />)

    for (const titulo of ['Cursos Gratuitos', 'Vagas de Trabalho']) {
      expect(classesDe(screen.getByText(titulo))).toEqual(
        expect.arrayContaining([
          'text-sm',
          `${BREAKPOINT_INTERMEDIARIO}text-base`,
          'leading-4',
          `${BREAKPOINT_INTERMEDIARIO}leading-5`,
        ])
      )
    }

    for (const texto of [
      'Aulas presenciais e online',
      'Cadastre o seu currículo',
      'Ver cursos',
      'Ver vagas',
    ]) {
      expect(classesDe(screen.getByText(texto))).toEqual(
        expect.arrayContaining([
          'text-xs',
          `${BREAKPOINT_INTERMEDIARIO}text-sm`,
          'leading-4',
          `${BREAKPOINT_INTERMEDIARIO}leading-5`,
        ])
      )
    }
  })

  describe('card "Vagas de Trabalho": contraste do texto (WCAG 1.4.3)', () => {
    it.each([
      ['Vagas de Trabalho (título)', 'Vagas de Trabalho'],
      ['Cadastre o seu currículo (subtítulo)', 'Cadastre o seu currículo'],
    ])('%s tem pelo menos 4,5:1 sobre o fundo do card', (_nome, texto) => {
      render(<OportunidadesCariocas />)

      const card = screen.getByRole('link', { name: /Vagas de Trabalho/ })
      const fundo = paraRgb(card.style.backgroundColor, 'fundo do card')
      const cor = paraRgb(screen.getByText(texto).style.color, `"${texto}"`)

      expect(contraste(cor, fundo)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_AA)
    })
  })
})
