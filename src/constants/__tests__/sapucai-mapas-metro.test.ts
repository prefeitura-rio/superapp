import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import {
  type ImagemMapaSapucai,
  MAPAS_METRO_SAPUCAI,
  SAPUCAI_MAPA_BASE_PATH,
} from '../sapucai-mapas-metro'

const PASTA_PUBLICA = path.join(process.cwd(), 'public')
const PASTA_MAPA = path.join(PASTA_PUBLICA, 'sapucai-acessivel', 'mapa')

function arquivoPublico(src: string): string {
  return path.join(PASTA_PUBLICA, ...src.split('/').filter(Boolean))
}

/** Largura e altura do cabeçalho IHDR de um PNG. */
function dimensoesPng(src: string): { largura: number; altura: number } {
  const conteudo = readFileSync(arquivoPublico(src))
  expect(conteudo.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  return {
    largura: conteudo.readUInt32BE(16),
    altura: conteudo.readUInt32BE(20),
  }
}

const MAPAS_2X: readonly [string, ImagemMapaSapucai, number, number][] = [
  ['card ímpar', MAPAS_METRO_SAPUCAI.impar.card, 1240, 1440],
  [
    'ampliado ímpar mobile',
    MAPAS_METRO_SAPUCAI.impar.ampliadoMobile,
    1100,
    1570,
  ],
  [
    'ampliado ímpar desktop',
    MAPAS_METRO_SAPUCAI.impar.ampliadoDesktop,
    1700,
    1303,
  ],
  ['barreiras ímpar', MAPAS_METRO_SAPUCAI.impar.barreiras, 1290, 1440],
  ['card par', MAPAS_METRO_SAPUCAI.par.card, 1050, 750],
  ['ampliado par', MAPAS_METRO_SAPUCAI.par.ampliado, 1603, 1352],
  ['barreiras par', MAPAS_METRO_SAPUCAI.par.barreiras, 1250, 800],
]

const TODAS: readonly ImagemMapaSapucai[] = [
  ...MAPAS_2X.map(([, imagem]) => imagem),
  MAPAS_METRO_SAPUCAI.legenda.meninaCadeiraDeRodas,
  MAPAS_METRO_SAPUCAI.legenda.iconeMetro,
]

describe('MAPAS_METRO_SAPUCAI (PREF-808)', () => {
  test('as pastas e os nomes dos arquivos são os da história', () => {
    expect(SAPUCAI_MAPA_BASE_PATH).toBe('/sapucai-acessivel/mapa')
    expect(TODAS.map(({ src }) => src)).toEqual([
      '/sapucai-acessivel/mapa/metro-mapa-card@2x.png',
      '/sapucai-acessivel/mapa/metro-mapa-ampliado-mobile@2x.png',
      '/sapucai-acessivel/mapa/metro-mapa-ampliado-desktop@2x.png',
      '/sapucai-acessivel/mapa/metro-barreiras-impar-card@2x.png',
      '/sapucai-acessivel/mapa/metro-mapa-par-card@2x.png',
      '/sapucai-acessivel/mapa/metro-mapa-par-ampliado@2x.png',
      '/sapucai-acessivel/mapa/metro-barreiras-par-card@2x.png',
      '/sapucai-acessivel/mapa/menina-cadeira-de-rodas.png',
      '/sapucai-acessivel/mapa/icone-metro.png',
    ])
  })

  test.each(MAPAS_2X)(
    '%s: dimensões de exibição %s',
    (_nome, imagem, largura, altura) => {
      expect(imagem.largura).toBe(largura)
      expect(imagem.altura).toBe(altura)
    }
  )

  test.each(MAPAS_2X)(
    '%s: o PNG em public/ tem o dobro das dimensões de exibição (@2x)',
    (_nome, imagem) => {
      expect(dimensoesPng(imagem.src)).toEqual({
        largura: imagem.largura * 2,
        altura: imagem.altura * 2,
      })
    }
  )

  test('legenda: largura e altura são as do próprio arquivo', () => {
    for (const imagem of [
      MAPAS_METRO_SAPUCAI.legenda.meninaCadeiraDeRodas,
      MAPAS_METRO_SAPUCAI.legenda.iconeMetro,
    ]) {
      expect(dimensoesPng(imagem.src)).toEqual({
        largura: imagem.largura,
        altura: imagem.altura,
      })
    }
  })

  test('a pasta do mapa tem só as 9 imagens; mapa-base.jpg fica fora do bundle', () => {
    const nomes = TODAS.map(({ src }) => path.basename(src)).sort()
    expect(readdirSync(PASTA_MAPA).sort()).toEqual(nomes)
    expect(nomes).not.toContain('mapa-base.jpg')
  })

  test('o selo da legenda é o mesmo arquivo do selo da aba Metrô (DEV-956)', () => {
    expect(
      readFileSync(arquivoPublico(MAPAS_METRO_SAPUCAI.legenda.iconeMetro.src))
    ).toEqual(
      readFileSync(arquivoPublico('/sapucai-acessivel/icone-metro.png'))
    )
  })
})
