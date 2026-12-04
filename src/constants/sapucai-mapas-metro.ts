/**
 * Imagens dos mapas e das barreiras do metrô do Sapucaí Acessível, lados ímpar
 * e par (PREF-806, subtarefa PREF-808; Figma "Imagens do mapa", nó 209:2).
 *
 * Os arquivos são os originais anexados à história, sem edição, em
 * `public/sapucai-acessivel/mapa/`. Os mapas e as barreiras vêm em @2x: o PNG
 * tem o dobro da largura e da altura de exibição declaradas aqui. O
 * `mapa-base.jpg` da história é só referência e não entra no projeto.
 */

import { SAPUCAI_ACESSIVEL_BASE_PATH } from '@/constants/sapucai-acessivel'

/** Pasta pública das imagens do mapa, como a URL que o navegador pede. */
export const SAPUCAI_MAPA_BASE_PATH = `${SAPUCAI_ACESSIVEL_BASE_PATH}/mapa`

/** Uma imagem estática do mapa: caminho público e tamanho em px. */
export interface ImagemMapaSapucai {
  /** Caminho público, sob `SAPUCAI_MAPA_BASE_PATH`. */
  src: string
  /** Largura de exibição, em px (para `next/image`). */
  largura: number
  /** Altura de exibição, em px (para `next/image`). */
  altura: number
}

/** Imagens do lado ímpar: o mapa ampliado muda entre celular e desktop. */
export interface MapasMetroLadoImpar {
  /** Mapa do card "Setor ímpar". */
  card: ImagemMapaSapucai
  /** Mapa ampliado no celular. */
  ampliadoMobile: ImagemMapaSapucai
  /** Mapa ampliado no desktop. */
  ampliadoDesktop: ImagemMapaSapucai
  /** Bloco "Barreiras identificadas no caminho". */
  barreiras: ImagemMapaSapucai
}

/** O lado par tem um só mapa ampliado, o mesmo no celular e no desktop. */
export interface MapasMetroLadoPar {
  /** Mapa do card "Setor par". */
  card: ImagemMapaSapucai
  /** Mapa ampliado (celular e desktop). */
  ampliado: ImagemMapaSapucai
  /** Bloco "Barreiras identificadas no caminho". */
  barreiras: ImagemMapaSapucai
}

/** Ilustrações da legenda do mapa. */
export interface LegendaMapaMetro {
  /** Pessoa em cadeira de rodas: o caminho acessível. */
  meninaCadeiraDeRodas: ImagemMapaSapucai
  /** Selo da estação do metrô. */
  iconeMetro: ImagemMapaSapucai
}

export interface MapasMetroSapucai {
  impar: MapasMetroLadoImpar
  par: MapasMetroLadoPar
  legenda: LegendaMapaMetro
}

function imagemMapa(
  arquivo: string,
  largura: number,
  altura: number
): ImagemMapaSapucai {
  return { src: `${SAPUCAI_MAPA_BASE_PATH}/${arquivo}`, largura, altura }
}

/**
 * Caminhos e dimensões de exibição dos mapas do metrô (critérios da PREF-808).
 * Na legenda, que não tem tamanho de exibição definido, largura e altura são
 * as do próprio arquivo.
 */
export const MAPAS_METRO_SAPUCAI: MapasMetroSapucai = {
  impar: {
    card: imagemMapa('metro-mapa-card@2x.png', 1240, 1440),
    ampliadoMobile: imagemMapa('metro-mapa-ampliado-mobile@2x.png', 1100, 1570),
    ampliadoDesktop: imagemMapa(
      'metro-mapa-ampliado-desktop@2x.png',
      1700,
      1303
    ),
    barreiras: imagemMapa('metro-barreiras-impar-card@2x.png', 1290, 1440),
  },
  par: {
    card: imagemMapa('metro-mapa-par-card@2x.png', 1050, 750),
    ampliado: imagemMapa('metro-mapa-par-ampliado@2x.png', 1603, 1352),
    barreiras: imagemMapa('metro-barreiras-par-card@2x.png', 1250, 800),
  },
  legenda: {
    meninaCadeiraDeRodas: imagemMapa('menina-cadeira-de-rodas.png', 297, 393),
    iconeMetro: imagemMapa('icone-metro.png', 382, 382),
  },
}
