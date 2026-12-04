/**
 * Bloco "Barreiras identificadas no caminho" do metrô do Sapucaí Acessível,
 * lados par e ímpar (história PREF-806, seção B; subtarefa PREF-826; Figma
 * 235:23 e 237:2).
 *
 * As barreiras são o levantamento da SMPD, no texto exato da PREF-806: cada
 * item "Título: detalhe." vira o título e o detalhe da linha da lista, com o
 * detalhe começando em maiúscula, como no Figma. O número de cada barreira é
 * a posição dela na lista (de 1 a N), o mesmo número do pino no mapa. Fotos e
 * sugestões de melhoria do PDF da SMPD não entram nesta versão.
 */

import type { SetorSapucaiId } from '@/constants/sapucai-como-chegar'
import {
  type ImagemMapaSapucai,
  MAPAS_METRO_SAPUCAI,
} from '@/constants/sapucai-mapas-metro'

/** Uma barreira do caminho, como a linha da lista mostra. */
export interface BarreiraCaminho {
  /** Tipo do problema ("Piso irregular"). */
  titulo: string
  /** Onde e como ele aparece, numa frase com ponto final. */
  detalhe: string
}

/** O bloco de barreiras de um lado da Sapucaí. */
export interface BarreirasCaminhoSetor {
  /** Texto de apoio, abaixo do título; muda com a distância do trajeto. */
  apoio: string
  /** Mapa da rota com os pinos numerados (informativo, sem toque). */
  mapa: ImagemMapaSapucai
  /** Texto alternativo do mapa, com a quantidade de barreiras numeradas. */
  alt: string
  /** Barreiras na ordem dos pinos: a primeira é o pino 1. */
  itens: readonly BarreiraCaminho[]
}

/** Textos fixos do bloco, iguais nos dois lados. */
export const SAPUCAI_BARREIRAS_METRO = {
  titulo: 'Barreiras identificadas no caminho',
} as const

/** Nome acessível da lista: "Barreiras do caminho, 6 no total". */
export function rotuloListaBarreiras(total: number): string {
  return `Barreiras do caminho, ${total} no total`
}

const BARREIRAS_PAR: readonly BarreiraCaminho[] = [
  {
    titulo: 'Ausência de sinalização informativa',
    detalhe: 'Beco Pereira Pinto, nada indica a direção do Sambódromo.',
  },
  {
    titulo: 'Piso irregular e obstruções',
    detalhe:
      'Entre o Beco Pereira Pinto e a Rua Júlio do Carmo, vistos no dia da visita.',
  },
  {
    titulo: 'Ausência de piso tátil',
    detalhe: 'Travessia elevada.',
  },
  {
    titulo: 'Piso danificado e buracos',
    detalhe: 'Rua Júlio do Carmo (Alameda Rio Carnaval).',
  },
  {
    titulo: 'Piso irregular',
    detalhe: 'Rebaixamento de calçada com pavimento desgastado.',
  },
  {
    titulo: 'Piso tátil inadequado',
    detalhe: 'Direciona para o canteiro da árvore e está danificado.',
  },
]

const BARREIRAS_IMPAR: readonly BarreiraCaminho[] = [
  {
    titulo: 'Obstrução e ausência de rota tátil',
    detalhe:
      'Calçada da Praça Procópio Ferreira (ambulantes, piso irregular, sem piso tátil).',
  },
  {
    titulo: 'Piso irregular',
    detalhe: 'Travessia da Praça Procópio Ferreira, com problema de drenagem.',
  },
  {
    titulo: 'Obstrução na rota tátil',
    detalhe: 'Praça Procópio Ferreira (ambulantes).',
  },
  {
    titulo: 'Rota tátil danificada',
    detalhe: 'Entre a Praça Procópio Ferreira e a Av. Presidente Vargas.',
  },
  {
    titulo: 'Rota tátil danificada e obstrução',
    detalhe: 'Filas dos pontos de ônibus.',
  },
  {
    titulo: 'Piso tátil interrompido',
    detalhe: 'Mesmo trecho do item 4.',
  },
  {
    titulo: 'Obstrução na rota tátil',
    detalhe: 'Av. Presidente Vargas (ambulantes).',
  },
  {
    titulo: 'Sinalização insuficiente',
    detalhe:
      'Travessia da Av. Presidente Vargas com tempo curto e sem sinal sonoro.',
  },
  {
    titulo: 'Piso danificado e buracos',
    detalhe: 'Travessia da Av. Presidente Vargas.',
  },
  {
    titulo: 'Inclinação excessiva',
    detalhe:
      'Rampas de travessia entre a Rua Santana e a R. Benedito Hipólito.',
  },
  {
    titulo: 'Asfalto irregular',
    detalhe: 'R. Benedito Hipólito.',
  },
  {
    titulo: 'Buracos na via',
    detalhe: 'Extremidades da R. Benedito Hipólito.',
  },
]

/**
 * Bloco de barreiras de cada lado, para o card do setor do metrô com a mesma
 * `id` (o ímpar também vale para o trem, PREF-807, com o mesmo arquivo).
 */
export const BARREIRAS_CAMINHO_METRO: Record<
  SetorSapucaiId,
  BarreirasCaminhoSetor
> = {
  par: {
    apoio:
      'Levantamento da SMPD. Pontos que podem exigir atenção no trajeto de 287 m.',
    mapa: MAPAS_METRO_SAPUCAI.par.barreiras,
    alt: `Mapa da rota preferencial de 287 m entre a saída A da Praça Onze e a entrada acessível do Setor 2, com ${BARREIRAS_PAR.length} barreiras numeradas`,
    itens: BARREIRAS_PAR,
  },
  impar: {
    apoio:
      'Levantamento da SMPD. Pontos que podem exigir atenção no trajeto de 1 km.',
    mapa: MAPAS_METRO_SAPUCAI.impar.barreiras,
    alt: `Mapa da rota preferencial de 1 km entre a saída A da Central do Brasil e a entrada acessível do Setor 1, com ${BARREIRAS_IMPAR.length} barreiras numeradas`,
    itens: BARREIRAS_IMPAR,
  },
}
