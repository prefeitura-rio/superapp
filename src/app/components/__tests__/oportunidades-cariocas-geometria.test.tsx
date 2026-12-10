import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OportunidadesCariocas } from '../oportunidades-cariocas'
import {
  LARGURA_CARD_DESKTOP,
  LARGURA_CARD_QUADRO_576,
  medidaCss,
  medidaNaLargura,
} from '../oportunidades-cariocas-geometria'

// Largura do card entre 577px de janela (`(577 − 40) / 2`) e o desktop.
const LARGURAS_DO_CARD = [268.5, 280, 300, 330, 370, 400, 428]

// Onde o texto do card "Cursos Gratuitos" termina (px a partir da borda esquerda
// do card), medido no Chromium com a DM Sans (e2e/home-oportunidades-cariocas.spec.ts
// confere o mesmo no navegador). O que passar daqui cobre o texto.
const TEXTO = {
  titulo: { direita: 144.1, topo: 16, base: 36 },
  subtitulo: { direita: 182.9, topo: 36, base: 56 },
  botao: { direita: 96.9, topo: 71, base: 95 },
} as const

type Comprimento = (larguraDoCard: number) => number

// O jsdom não calcula `calc()`: lê o que o componente escreveu no `style`
// (`12px` ou `calc(12px + 3cqw)`, em que 1cqw é 1% da largura do card).
function comoFuncaoDaLargura(css: string, onde: string): Comprimento {
  const simples = css.match(/^(-?[\d.]+)px$/)
  if (simples) return () => Number(simples[1])
  const calc = css.match(/^calc\((-?[\d.]+)px ([+-]) ([\d.]+)cqw\)$/)
  if (!calc) {
    throw new Error(
      `Medida de ${onde} ausente ou fora do formato esperado: "${css}"`
    )
  }
  const [, fixo, sinal, porLargura] = calc
  const inclinacao = (sinal === '-' ? -1 : 1) * (Number(porLargura) / 100)
  return largura => Number(fixo) + inclinacao * largura
}

describe('medidaNaLargura / medidaCss', () => {
  const medida = { quadro576: 10, desktop: 26 }

  it('vale o valor de cada quadro do Figma nas duas larguras de card', () => {
    expect(medidaNaLargura(medida, LARGURA_CARD_QUADRO_576)).toBeCloseTo(10, 6)
    expect(medidaNaLargura(medida, LARGURA_CARD_DESKTOP)).toBeCloseTo(26, 6)
  })

  it('varia linearmente entre os dois quadros', () => {
    expect(
      medidaNaLargura(
        medida,
        (LARGURA_CARD_QUADRO_576 + LARGURA_CARD_DESKTOP) / 2
      )
    ).toBeCloseTo(18, 6)
  })

  it.each([
    ['cresce com a largura', { quadro576: 10, desktop: 26 }],
    ['diminui com a largura', { quadro576: 40, desktop: 15 }],
    ['não muda', { quadro576: 7, desktop: 7 }],
  ])('o CSS reproduz a medida que %s', (_nome, m) => {
    const css = comoFuncaoDaLargura(medidaCss(m), 'teste')
    for (const largura of LARGURAS_DO_CARD) {
      expect(css(largura)).toBeCloseTo(medidaNaLargura(m, largura), 3)
    }
  })

  it('escreve o desconto como subtração', () => {
    expect(medidaCss({ quadro576: 40, desktop: 15 })).toMatch(/ - [\d.]+cqw\)$/)
  })
})

describe('card "Cursos Gratuitos": grafismos a partir de 577px', () => {
  function elementosDoGrupoDesktop() {
    render(<OportunidadesCariocas />)
    const card = screen.getByRole('link', { name: /Cursos Gratuitos/ })
    // O grupo que aparece a partir de 577px (os outros ficam só no mobile).
    const grupo = card.querySelector<HTMLElement>('.min-\\[577px\\]\\:block')
    if (!grupo) throw new Error('Grupo desktop do card ausente')
    const [quadradoMaior, quadradoMenor] = Array.from(
      grupo.querySelectorAll<HTMLElement>('div')
    )
    const personagem = grupo.querySelector<HTMLElement>('img')
    if (!personagem) throw new Error('Personagem do grupo desktop ausente')
    return { grupo, quadradoMaior, quadradoMenor, personagem }
  }

  function geometria() {
    const { quadradoMaior, quadradoMenor, personagem } =
      elementosDoGrupoDesktop()
    // A imagem do Next traz o tamanho nos atributos `width`/`height` quando o
    // `style` não o define.
    const medida = (
      el: HTMLElement,
      prop: 'width' | 'height' | 'right' | 'top',
      onde: string
    ) => {
      const atributo = el.getAttribute(prop)
      const css = el.style[prop] || (atributo ? `${atributo}px` : '')
      return comoFuncaoDaLargura(css, `${onde} (${prop})`)
    }
    return {
      personagem: {
        largura: medida(personagem, 'width', 'personagem'),
        altura: medida(personagem, 'height', 'personagem'),
        right: medida(personagem, 'right', 'personagem'),
        top: medida(personagem, 'top', 'personagem'),
      },
      quadrados: [quadradoMaior, quadradoMenor].map((el, i) => ({
        lado: medida(el, 'width', `quadrado ${i}`),
        right: medida(el, 'right', `quadrado ${i}`),
        top: medida(el, 'top', `quadrado ${i}`),
      })),
    }
  }

  it('mede o grupo pela largura do card, que nunca passa da do desktop', () => {
    const { grupo } = elementosDoGrupoDesktop()

    expect(grupo.className.split(/\s+/)).toContain('@container')
    expect(grupo.style.width).toBe('100%')
    expect(grupo.style.maxWidth).toBe(`${LARGURA_CARD_DESKTOP}px`)
  })

  it('segue o quadro de 576px do Figma no card de 268px (personagem 84,65×152,97)', () => {
    const { personagem } = geometria()
    const l = LARGURA_CARD_QUADRO_576

    expect(personagem.largura(l)).toBeCloseTo(84.65, 1)
    expect(personagem.altura(l)).toBeCloseTo(152.97, 1)
    // 168 + 16,58 = 184,58px da borda esquerda; sai 1,23px do card pela direita.
    expect(l - personagem.right(l) - personagem.largura(l)).toBeCloseTo(
      184.58,
      1
    )
    expect(personagem.top(l)).toBeCloseTo(41.21, 1)
  })

  it('mantém a geometria desktop de antes no card de 428px', () => {
    const { personagem, quadrados } = geometria()
    const l = LARGURA_CARD_DESKTOP

    expect(personagem.largura(l)).toBeCloseTo(132, 1)
    expect(personagem.altura(l)).toBeCloseTo(239, 1)
    expect(personagem.right(l)).toBeCloseTo(69.15, 1)
    expect(personagem.top(l)).toBeCloseTo(15.13, 1)
    expect(quadrados[0].lado(l)).toBeCloseTo(205.061, 1)
    expect(quadrados[0].right(l)).toBeCloseTo(-20.56, 1)
    expect(quadrados[0].top(l)).toBeCloseTo(49.5, 1)
    expect(quadrados[1].lado(l)).toBeCloseTo(136.52, 1)
    expect(quadrados[1].right(l)).toBeCloseTo(13.77, 1)
    expect(quadrados[1].top(l)).toBeCloseTo(83.7, 1)
  })

  it.each(LARGURAS_DO_CARD)(
    'a personagem não encosta no texto em um card de %spx',
    larguraDoCard => {
      const { personagem } = geometria()

      const esquerda =
        larguraDoCard -
        personagem.right(larguraDoCard) -
        personagem.largura(larguraDoCard)

      for (const [nome, { direita }] of Object.entries(TEXTO)) {
        expect(
          esquerda,
          `${nome} termina em ${direita}px e a personagem começa em ${esquerda.toFixed(1)}px`
        ).toBeGreaterThanOrEqual(direita)
      }
    }
  )

  it.each(LARGURAS_DO_CARD)(
    'os quadrados (girados em 45°) não passam por baixo do texto em um card de %spx',
    larguraDoCard => {
      const { quadrados } = geometria()

      for (const { lado, right, top } of quadrados) {
        const centroX =
          larguraDoCard - right(larguraDoCard) - lado(larguraDoCard) / 2
        const centroY = top(larguraDoCard) + lado(larguraDoCard) / 2
        const meiaDiagonal = lado(larguraDoCard) / Math.SQRT2

        for (const [nome, { direita, topo, base }] of Object.entries(TEXTO)) {
          // A borda esquerda do losango é a reta que sai do vértice da esquerda:
          // quanto mais longe da altura do centro, mais à direita ela está.
          const ponto = (y: number) =>
            centroX - meiaDiagonal + Math.abs(y - centroY)
          const dentroDoLosangoEmAltura = (y: number) =>
            Math.abs(y - centroY) <= meiaDiagonal
          for (const y of [topo, base]) {
            if (!dentroDoLosangoEmAltura(y)) continue
            expect(
              ponto(y),
              `${nome} (até ${direita}px) a ${y}px de altura`
            ).toBeGreaterThanOrEqual(direita)
          }
        }
      }
    }
  )
})
