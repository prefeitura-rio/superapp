import { describe, expect, test } from 'vitest'

import {
  BARREIRAS_CAMINHO_METRO,
  rotuloListaBarreiras,
  SAPUCAI_BARREIRAS_METRO,
} from '../sapucai-barreiras-metro'
import { MAPAS_METRO_SAPUCAI } from '../sapucai-mapas-metro'

/** Os itens de um lado como "Título: Detalhe.". */
function itensDoLado(lado: 'par' | 'impar'): string[] {
  return BARREIRAS_CAMINHO_METRO[lado].itens.map(
    ({ titulo, detalhe }) => `${titulo}: ${detalhe}`
  )
}

/**
 * Linha da PREF-806 ("Título: detalhe.") como a lista mostra: o detalhe vai
 * para a linha de baixo e começa em maiúscula (Figma 237:2).
 */
function comoNaLista(linhaDaHistoria: string): string {
  const separador = linhaDaHistoria.indexOf(': ')
  const detalhe = linhaDaHistoria.slice(separador + 2)
  return `${linhaDaHistoria.slice(0, separador)}: ${detalhe.charAt(0).toLocaleUpperCase('pt-BR')}${detalhe.slice(1)}`
}

describe('barreiras do caminho do metrô (DEV-969, PREF-806 seção B)', () => {
  test('título do bloco', () => {
    expect(SAPUCAI_BARREIRAS_METRO.titulo).toBe(
      'Barreiras identificadas no caminho'
    )
  })

  test('lado par: as 6 barreiras no texto exato da PREF-806, na ordem dos pinos', () => {
    expect(itensDoLado('par')).toEqual(
      [
        'Ausência de sinalização informativa: Beco Pereira Pinto, nada indica a direção do Sambódromo.',
        'Piso irregular e obstruções: entre o Beco Pereira Pinto e a Rua Júlio do Carmo, vistos no dia da visita.',
        'Ausência de piso tátil: travessia elevada.',
        'Piso danificado e buracos: Rua Júlio do Carmo (Alameda Rio Carnaval).',
        'Piso irregular: rebaixamento de calçada com pavimento desgastado.',
        'Piso tátil inadequado: direciona para o canteiro da árvore e está danificado.',
      ].map(comoNaLista)
    )
  })

  test('lado ímpar: as 12 barreiras no texto exato da PREF-806, na ordem dos pinos', () => {
    expect(itensDoLado('impar')).toEqual(
      [
        'Obstrução e ausência de rota tátil: calçada da Praça Procópio Ferreira (ambulantes, piso irregular, sem piso tátil).',
        'Piso irregular: travessia da Praça Procópio Ferreira, com problema de drenagem.',
        'Obstrução na rota tátil: Praça Procópio Ferreira (ambulantes).',
        'Rota tátil danificada: entre a Praça Procópio Ferreira e a Av. Presidente Vargas.',
        'Rota tátil danificada e obstrução: filas dos pontos de ônibus.',
        'Piso tátil interrompido: mesmo trecho do item 4.',
        'Obstrução na rota tátil: Av. Presidente Vargas (ambulantes).',
        'Sinalização insuficiente: travessia da Av. Presidente Vargas com tempo curto e sem sinal sonoro.',
        'Piso danificado e buracos: travessia da Av. Presidente Vargas.',
        'Inclinação excessiva: rampas de travessia entre a Rua Santana e a R. Benedito Hipólito.',
        'Asfalto irregular: R. Benedito Hipólito.',
        'Buracos na via: extremidades da R. Benedito Hipólito.',
      ].map(comoNaLista)
    )
  })

  test('o detalhe começa em maiúscula e termina em ponto, como no Figma', () => {
    for (const lado of ['par', 'impar'] as const) {
      for (const { titulo, detalhe } of BARREIRAS_CAMINHO_METRO[lado].itens) {
        expect(titulo).not.toMatch(/[:.]$/)
        expect(detalhe.charAt(0)).toBe(
          detalhe.charAt(0).toLocaleUpperCase('pt-BR')
        )
        expect(detalhe).toMatch(/\.$/)
      }
    }
  })

  test('apoio muda com a distância do trajeto', () => {
    expect(BARREIRAS_CAMINHO_METRO.par.apoio).toBe(
      'Levantamento da SMPD. Pontos que podem exigir atenção no trajeto de 287 m.'
    )
    expect(BARREIRAS_CAMINHO_METRO.impar.apoio).toBe(
      'Levantamento da SMPD. Pontos que podem exigir atenção no trajeto de 1 km.'
    )
  })

  test('usa as imagens de barreiras de cada lado, com 1250:800 (par) e 1290:1440 (ímpar)', () => {
    expect(BARREIRAS_CAMINHO_METRO.par.mapa).toBe(
      MAPAS_METRO_SAPUCAI.par.barreiras
    )
    expect(BARREIRAS_CAMINHO_METRO.par.mapa).toMatchObject({
      src: '/sapucai-acessivel/mapa/metro-barreiras-par-card@2x.png',
      largura: 1250,
      altura: 800,
    })
    expect(BARREIRAS_CAMINHO_METRO.impar.mapa).toBe(
      MAPAS_METRO_SAPUCAI.impar.barreiras
    )
    expect(BARREIRAS_CAMINHO_METRO.impar.mapa).toMatchObject({
      src: '/sapucai-acessivel/mapa/metro-barreiras-impar-card@2x.png',
      largura: 1290,
      altura: 1440,
    })
  })

  test('o texto alternativo do mapa diz a quantidade de barreiras numeradas', () => {
    expect(BARREIRAS_CAMINHO_METRO.par.alt).toBe(
      'Mapa da rota preferencial de 287 m entre a saída A da Praça Onze e a entrada acessível do Setor 2, com 6 barreiras numeradas'
    )
    expect(BARREIRAS_CAMINHO_METRO.impar.alt).toBe(
      'Mapa da rota preferencial de 1 km entre a saída A da Central do Brasil e a entrada acessível do Setor 1, com 12 barreiras numeradas'
    )
  })

  test('nome acessível da lista com o total', () => {
    expect(rotuloListaBarreiras(6)).toBe('Barreiras do caminho, 6 no total')
    expect(rotuloListaBarreiras(12)).toBe('Barreiras do caminho, 12 no total')
  })
})
