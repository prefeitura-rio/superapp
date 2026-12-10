import { render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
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

// Geometria do grupo personagem + bolas do card "Vagas de Trabalho" (577 px em
// diante). O CSSOM do jsdom descarta `clamp()`, então o teste lê o atributo
// `style` do HTML renderizado (o que o navegador recebe) e avalia o CSS para uma
// largura de card, como o navegador faz: 100cqw = largura do card (o grupo não
// tem padding).
function emPx(valor: string | undefined, larguraCard: number): number {
  const simples = valor?.match(/^(-?[\d.]+)px$/)
  if (simples) return Number(simples[1])

  const interpolado = valor?.match(
    /^clamp\((-?[\d.]+)px, calc\((-?[\d.]+)px ([+-]) ([\d.]+)cqw\), (-?[\d.]+)px\)$/
  )
  if (!interpolado) {
    throw new Error(`Valor de posição em formato não esperado: "${valor}"`)
  }
  const [menor, base, sinal, porCqw, maior] = [
    Number(interpolado[1]),
    Number(interpolado[2]),
    interpolado[3],
    Number(interpolado[4]),
    Number(interpolado[5]),
  ]
  const calculado =
    base + (sinal === '-' ? -porCqw : porCqw) * (larguraCard / 100)
  return Math.min(Math.max(calculado, menor), maior)
}

type Estilo = Record<string, string>

function estiloDe(elemento: Element): Estilo {
  const estilo = Object.fromEntries(
    (elemento.getAttribute('style') ?? '')
      .split(';')
      .map(declaracao => declaracao.trim())
      .filter(Boolean)
      .map(declaracao => {
        const separador = declaracao.indexOf(':')
        return [
          declaracao.slice(0, separador).trim(),
          declaracao.slice(separador + 1).trim(),
        ]
      })
  )
  // O atributo `width` de uma <img> vale como `width` do CSS quando o `style` não
  // define a largura.
  const larguraDoAtributo = elemento.getAttribute('width')
  if (!estilo.width && larguraDoAtributo) {
    estilo.width = `${larguraDoAtributo}px`
  }
  return estilo
}

// Caixa do elemento (borda esquerda e largura) num card de `larguraCard` px,
// ancorado pela direita.
function caixaEm(estilo: Estilo, larguraCard: number) {
  const largura = emPx(estilo.width, larguraCard)
  return {
    esquerda: larguraCard - emPx(estilo.right, larguraCard) - largura,
    largura,
  }
}

// Onde o texto do card termina (fim do subtítulo "Cadastre o seu currículo",
// 14px, medido no Chromium: o card começa o texto em x=16).
const TEXTO_TRABALHO_ATE_X = 178
// A imagem da personagem tem margem transparente à esquerda: na altura do texto,
// o cabelo começa a ~22% da largura da imagem (medido no PNG); o teste usa 20%.
const MARGEM_TRANSPARENTE_DA_PERSONAGEM = 0.2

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

  describe('card "Vagas de Trabalho": personagem e bolas fora do texto (577 px em diante)', () => {
    // Card de 268 px = janela de 576 px; 428 px = desktop (a partir de 896 px).
    const LARGURAS_DO_CARD = [268.5, 300, 330, 370, 400, 428, 500]

    function grupoDoTrabalho() {
      const html = new DOMParser().parseFromString(
        renderToStaticMarkup(<OportunidadesCariocas />),
        'text/html'
      )
      const card = html.querySelector('a[href="/servicos/trabalho"]')
      const grupo = card?.querySelector(
        `div[class~="${BREAKPOINT_INTERMEDIARIO}block"]`
      )
      const [bolaMaior, bolaMenor] = Array.from(grupo?.children ?? [])
      const personagem = grupo?.querySelector('img')
      if (!bolaMaior || !bolaMenor || !personagem) {
        throw new Error('Esperava duas bolas e a imagem da personagem')
      }
      return {
        bolaMaior: estiloDe(bolaMaior),
        bolaMenor: estiloDe(bolaMenor),
        personagem: estiloDe(personagem),
      }
    }

    it.each(LARGURAS_DO_CARD)(
      'a personagem não cobre o texto num card de %s px',
      larguraCard => {
        const { personagem } = grupoDoTrabalho()

        const { esquerda, largura } = caixaEm(personagem, larguraCard)

        expect(
          esquerda + largura * MARGEM_TRANSPARENTE_DA_PERSONAGEM
        ).toBeGreaterThanOrEqual(TEXTO_TRABALHO_ATE_X)
      }
    )

    it.each(LARGURAS_DO_CARD)(
      'as bolas não passam atrás do texto num card de %s px',
      larguraCard => {
        const { bolaMaior, bolaMenor } = grupoDoTrabalho()

        for (const bola of [bolaMaior, bolaMenor]) {
          expect(caixaEm(bola, larguraCard).esquerda).toBeGreaterThanOrEqual(
            TEXTO_TRABALHO_ATE_X
          )
        }
      }
    )

    it.each([428, 500])(
      'mantém a geometria do desktop num card de %s px',
      larguraCard => {
        const { bolaMaior, bolaMenor, personagem } = grupoDoTrabalho()

        expect(caixaEm(personagem, larguraCard).esquerda).toBeCloseTo(
          larguraCard - 60.51 - 152,
          1
        )
        expect(emPx(personagem.top, larguraCard)).toBeCloseTo(5.37, 1)
        expect(caixaEm(bolaMaior, larguraCard).largura).toBeCloseTo(222.829, 1)
        expect(caixaEm(bolaMenor, larguraCard).largura).toBeCloseTo(158.889, 1)
      }
    )
  })
})
