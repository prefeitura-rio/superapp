import { describe, expect, it } from 'vitest'
import {
  aplicarZoom,
  arrastarVista,
  enquadramentoMapa,
  tamanhoBaseMapa,
} from '../vista-mapa'

// Área do mobile (390×788 abaixo do cabeçalho) e o ampliado ímpar do mobile.
const AREA = { largura: 390, altura: 788 }
const BASE = tamanhoBaseMapa(AREA, { largura: 1100, altura: 1570 })

describe('vista do mapa ampliado (DEV-966)', () => {
  it('na escala 1× o mapa tem a largura da área e a proporção da imagem', () => {
    expect(BASE.largura).toBe(390)
    expect(BASE.altura).toBeCloseTo((390 * 1570) / 1100)
  })

  it('o enquadramento é 1× com o mapa centrado na área', () => {
    const vista = enquadramentoMapa(AREA, BASE)
    expect(vista.escala).toBe(1)
    expect(vista.x).toBe(0)
    expect(vista.y).toBeCloseTo((788 - BASE.altura) / 2)
  })

  it('+ aproxima 1,6× por vez e para em 5×', () => {
    let vista = enquadramentoMapa(AREA, BASE)
    const escalas: number[] = []
    for (let i = 0; i < 5; i++) {
      vista = aplicarZoom(vista, 1, AREA, BASE)
      escalas.push(vista.escala)
    }
    expect(escalas).toEqual([1.6, 2.56, 4.096, 5, 5])
  })

  it('− afasta 1,6× por vez e para em 1×, voltando exatamente a 1×', () => {
    let vista = enquadramentoMapa(AREA, BASE)
    vista = aplicarZoom(vista, 1, AREA, BASE)
    vista = aplicarZoom(vista, 1, AREA, BASE)
    vista = aplicarZoom(vista, -1, AREA, BASE)
    expect(vista.escala).toBe(1.6)
    vista = aplicarZoom(vista, -1, AREA, BASE)
    expect(vista.escala).toBe(1)
    vista = aplicarZoom(vista, -1, AREA, BASE)
    expect(vista.escala).toBe(1)
  })

  it('o zoom mantém parado o ponto do mapa no centro da área', () => {
    const inicio = enquadramentoMapa(AREA, BASE)
    const vista = aplicarZoom(inicio, 1, AREA, BASE)
    // Ponto do mapa (em px da escala 1×) sob o centro da área, antes e depois.
    const antes = (AREA.largura / 2 - inicio.x) / inicio.escala
    const depois = (AREA.largura / 2 - vista.x) / vista.escala
    expect(depois).toBeCloseTo(antes)
  })

  it('arrastar move o mapa, mas ele nunca sai da área', () => {
    const aproximado = aplicarZoom(enquadramentoMapa(AREA, BASE), 1, AREA, BASE)
    const movido = arrastarVista(aproximado, -40, 30, AREA, BASE)
    expect(movido.x).toBeCloseTo(aproximado.x - 40)
    expect(movido.y).toBeCloseTo(aproximado.y + 30)

    const longe = arrastarVista(aproximado, -5000, -5000, AREA, BASE)
    expect(longe.x).toBeCloseTo(AREA.largura - BASE.largura * 1.6)
    expect(longe.y).toBeCloseTo(AREA.altura - BASE.altura * 1.6)

    const outroLado = arrastarVista(aproximado, 5000, 5000, AREA, BASE)
    expect(outroLado.x).toBe(0)
    expect(outroLado.y).toBe(0)
  })

  it('na escala 1×, o mapa na largura da área não se move na horizontal', () => {
    const vista = arrastarVista(
      enquadramentoMapa(AREA, BASE),
      80,
      0,
      AREA,
      BASE
    )
    expect(vista.x).toBe(0)
  })
})
