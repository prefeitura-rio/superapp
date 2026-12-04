/**
 * Dados fixos da etapa "Como chegar de metrô" do Sapucaí Acessível (PREF-802,
 * história PREF-801). Sem backend: a lista das estações do MetrôRio e os
 * setores PAR e ÍMPAR saem daqui, para que os componentes só renderizem.
 *
 * Fonte única: a tabela do anexo do PREF-802, na versão confirmada pela
 * responsável pelo produto (DEV-895). Nenhum recurso vem do site do MetrôRio.
 * Exceção confirmada: a Praça Onze tem elevador no acesso A, embora o PDF do
 * ticket não o liste.
 */

import { SAPUCAI_ACESSIVEL_BASE_PATH } from '@/constants/sapucai-acessivel'
import {
  type ImagemMapaSapucai,
  MAPAS_METRO_SAPUCAI,
} from '@/constants/sapucai-mapas-metro'

/**
 * Linha da estação: "1", "2" ou "4"; "1/2" é estação das linhas 1 e 2
 * (baldeação). O texto exibido sai de `rotuloLinhaMetro`.
 */
export type LinhaMetro = '1' | '2' | '4' | '1/2'

/** Os 10 recursos de acessibilidade da tabela, cada um presente ou não. */
export interface RecursosAcessibilidadeMetro {
  rampa: boolean
  elevador: boolean
  plataformaVertical: boolean
  plataformaInclinada: boolean
  pisoTatil: boolean
  braille: boolean
  mapasBraille: boolean
  cadeiraRodas: boolean
  assentosPrioritarios: boolean
  totemSos: boolean
}

export interface EstacaoMetro {
  /**
   * Nome como na tabela. Alguns trazem um complemento depois de " / "
   * (ex.: "Uruguai / Tijuca"); não há campo de bairro.
   */
  nome: string
  linha: LinhaMetro
  recursos: RecursosAcessibilidadeMetro
}

/** Texto da linha como a tela mostra: "Linha 1" ou "Linhas 1 e 2". */
export function rotuloLinhaMetro(linha: LinhaMetro): string {
  return linha === '1/2' ? 'Linhas 1 e 2' : `Linha ${linha}`
}

/** As 41 estações do MetrôRio, na ordem da tabela de origem. */
export const ESTACOES_METRO = [
  {
    nome: 'Uruguai / Tijuca',
    linha: '1',
    recursos: {
      rampa: true,
      elevador: false,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Saens Peña / Tijuca',
    linha: '1',
    recursos: {
      rampa: true,
      elevador: false,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'São Francisco Xavier / Tijuca',
    linha: '1',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Afonso Pena / Tijuca',
    linha: '1',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Estácio',
    linha: '1/2',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Praça Onze',
    linha: '1',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Central do Brasil / Centro',
    linha: '1/2',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Saara / Presidente Vargas',
    linha: '1/2',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Uruguaiana / Engenheiro Fernando Mac Dowell',
    linha: '1/2',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Carioca / Centro',
    linha: '1/2',
    recursos: {
      rampa: true,
      elevador: false,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Cinelândia / Centro',
    linha: '1/2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Glória',
    linha: '1/2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Catete',
    linha: '1/2',
    recursos: {
      rampa: false,
      elevador: false,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Largo do Machado',
    linha: '1/2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Flamengo',
    linha: '1/2',
    recursos: {
      rampa: true,
      elevador: false,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Botafogo',
    linha: '1/2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Cardeal Arcoverde / Copacabana',
    linha: '1',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Siqueira Campos / Copacabana',
    linha: '1',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Cantagalo / Copacabana',
    linha: '1',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'General Osório / Ipanema',
    linha: '1',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Pavuna',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Eng. Rubens Paiva',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Acari / Fazenda Botafogo',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Coelho Neto',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Colégio',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: false,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Irajá',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: false,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Vicente de Carvalho',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Thomaz Coelho',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: false,
      plataformaVertical: false,
      plataformaInclinada: true,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Engenho da Rainha',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Inhaúma',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: false,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Del Castilho',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: false,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Maria da Graça',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Triagem',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Rei Pelé / Maracanã',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'São Cristóvão',
    linha: '2',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: true,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Cidade Nova',
    linha: '2',
    recursos: {
      rampa: false,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: true,
    },
  },
  {
    nome: 'Jardim Oceânico / Barra da Tijuca',
    linha: '4',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'São Conrado',
    linha: '4',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Antero de Quental / Leblon',
    linha: '4',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Jardim de Alah / Leblon',
    linha: '4',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
  {
    nome: 'Nossa Senhora da Paz / Ipanema',
    linha: '4',
    recursos: {
      rampa: true,
      elevador: true,
      plataformaVertical: false,
      plataformaInclinada: false,
      pisoTatil: true,
      braille: true,
      mapasBraille: true,
      cadeiraRodas: true,
      assentosPrioritarios: true,
      totemSos: false,
    },
  },
] as const satisfies readonly EstacaoMetro[]

/** Nome de uma estação de `ESTACOES_METRO`. */
export type NomeEstacaoMetro = (typeof ESTACOES_METRO)[number]['nome']

/**
 * As estações como o seletor as lista: em ordem alfabética (pt-BR), cada nome
 * uma vez só.
 */
export const ESTACOES_METRO_EM_ORDEM_ALFABETICA: readonly EstacaoMetro[] =
  ESTACOES_METRO.filter(
    (estacao, indice) =>
      ESTACOES_METRO.findIndex(item => item.nome === estacao.nome) === indice
  ).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

/**
 * Texto comparável na busca do seletor: sem acento, sem caixa e sem espaços
 * nas pontas ("  ESTACIO" e "Estácio" viram "estacio").
 */
export function normalizarBuscaEstacao(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/** Estações cujo nome contém a busca, ignorando acento e caixa. */
export function filtrarEstacoesMetro(
  estacoes: readonly EstacaoMetro[],
  busca: string
): readonly EstacaoMetro[] {
  const termo = normalizarBuscaEstacao(busca)
  if (!termo) return estacoes
  return estacoes.filter(estacao =>
    normalizarBuscaEstacao(estacao.nome).includes(termo)
  )
}

/** Estação que o seletor mostra ao abrir a página (Figma 167:1020). */
export const ESTACAO_METRO_INICIAL: NomeEstacaoMetro = 'Praça Onze'

/**
 * Cabeçalho da estação escolhida: o nome antes de " / " em destaque e, no
 * subtítulo, o complemento depois da barra e as linhas ("Tijuca · Linha 1");
 * sem barra, só as linhas ("Linhas 1 e 2").
 */
export function cabecalhoEstacaoMetro(estacao: EstacaoMetro): {
  nome: string
  subtitulo: string
} {
  const separador = estacao.nome.indexOf(' / ')
  const linha = rotuloLinhaMetro(estacao.linha)
  if (separador === -1) return { nome: estacao.nome, subtitulo: linha }
  return {
    nome: estacao.nome.slice(0, separador),
    subtitulo: `${estacao.nome.slice(separador + 3)} · ${linha}`,
  }
}

export type RecursoAcessibilidadeMetro = keyof RecursosAcessibilidadeMetro

export type CardRecursosMetroId =
  | 'subir-e-descer'
  | 'para-quem-nao-enxerga'
  | 'na-plataforma'

export interface CardRecursosMetro {
  id: CardRecursosMetroId
  titulo: string
  apoio: string
  recursos: readonly {
    recurso: RecursoAcessibilidadeMetro
    nome: string
  }[]
}

/**
 * Os 3 cards de recursos de cada estação (Figma 167:1020), com os 10 recursos
 * da tabela distribuídos 4, 3 e 3, na ordem da tela.
 */
export const CARDS_RECURSOS_METRO: readonly CardRecursosMetro[] = [
  {
    id: 'subir-e-descer',
    titulo: 'Subir e descer',
    apoio: 'Como chegar até a plataforma',
    recursos: [
      { recurso: 'rampa', nome: 'Rampa' },
      { recurso: 'elevador', nome: 'Elevador' },
      { recurso: 'plataformaVertical', nome: 'Plataforma vertical' },
      { recurso: 'plataformaInclinada', nome: 'Plataforma inclinada' },
    ],
  },
  {
    id: 'para-quem-nao-enxerga',
    titulo: 'Para quem não enxerga',
    apoio: 'Orientação com o tato',
    recursos: [
      { recurso: 'pisoTatil', nome: 'Piso tátil' },
      { recurso: 'braille', nome: 'Marcação em Braille' },
      { recurso: 'mapasBraille', nome: 'Mapas em Braille' },
    ],
  },
  {
    id: 'na-plataforma',
    titulo: 'Na plataforma',
    apoio: 'Conforto e ajuda no embarque',
    recursos: [
      { recurso: 'cadeiraRodas', nome: 'Marcação para cadeira de rodas' },
      { recurso: 'assentosPrioritarios', nome: 'Assentos prioritários' },
      { recurso: 'totemSos', nome: 'Totem SOS' },
    ],
  },
]

/** Textos da seção "Acessibilidade nas estações do metrô" (Figma 167:1020). */
export const SAPUCAI_ESTACOES_METRO = {
  titulo: 'Acessibilidade nas estações do metrô',
  apoio: 'Escolha a estação para ver o que ela oferece.',
  /** Label visível do seletor, acima do campo (DEV-957). */
  rotuloSeletor: 'Estação',
  /** Folha (ou janela, no desktop) que o campo abre (DEV-957). */
  folha: {
    titulo: 'Escolha a estação',
    rotuloFechar: 'Fechar',
    rotuloBusca: 'Buscar estação',
    semResultado:
      'Nenhuma estação encontrada. Confira a grafia ou tire uma letra.',
  },
  rotuloCarrossel: 'Recursos de acessibilidade da estação',
  /** Texto para leitor de tela ao lado de cada recurso (a marca é visual). */
  rotuloTem: 'tem',
  rotuloNaoTem: 'não tem',
  fonte: {
    texto: 'Informações da página de acessibilidade do MetrôRio.',
    link: 'Ver a página oficial',
    href: 'https://www.metrorio.com.br/Facilidade/Acessibilidade',
    rotuloNovaAba: '(abre em nova aba)',
  },
} as const

export type SetorSapucaiId = 'par' | 'impar'

/** Os três itens da legenda do mapa, na ordem da tela. */
export interface LegendaRotaSetorMetro {
  /** Ao lado da menina em cadeira de rodas. */
  acessivel: string
  /** Ao lado do selo do metrô. */
  estacao: string
  /** Ao lado do traço roxo da rota. */
  rota: string
}

/**
 * Caminho a pé da estação até a entrada acessível do setor, com o mapa da
 * rota (Handoff 6, Figma 206:2).
 */
export interface RotaSetorMetro {
  /** Frase antes do mapa ("Da estação até o Setor 1: …"). */
  texto: string
  mapa: ImagemMapaSapucai
  /** Texto alternativo do mapa. */
  alt: string
  /** Nome acessível do mapa, que também abre o mapa ampliado. */
  rotuloLinkMapa: string
  /** O mapa ampliado que o mapa e o botão "Ampliar mapa" abrem (DEV-966). */
  ampliado: MapaAmpliadoSetorMetro
  legenda: LegendaRotaSetorMetro
}

/**
 * Mapa ampliado de um lado (Handoff 6, Figma 206:166 e 237:325): o mesmo
 * componente nos dois lados, com título, subtítulo e imagens de cada um.
 */
export interface MapaAmpliadoSetorMetro {
  /** Título do cabeçalho (e nome acessível da janela). */
  titulo: string
  /** Linha abaixo do título: de onde a rota sai e aonde chega. */
  subtitulo: string
  /** Imagem abaixo de 768px, arrastável na largura da tela. */
  mapaMobile: ImagemMapaSapucai
  /** Imagem a partir de 768px, na área de 840px (a mesma do mobile no par). */
  mapaDesktop: ImagemMapaSapucai
}

/** Estação recomendada para chegar a um setor da Sapucaí. */
export interface SetorSapucaiMetro {
  id: SetorSapucaiId
  /** Nome do setor como a tela mostra. */
  setor: string
  /** Nome curto da estação, como a tela mostra. */
  estacao: string
  /** A estação em `ESTACOES_METRO`, de onde saem a linha e os recursos. */
  nomeEstacao: NomeEstacaoMetro
  saida: string
  linha: LinhaMetro
  /** Números dos setores da Sapucaí deste grupo (de 1 a 13). */
  numeros: readonly number[]
  /** Recursos de acessibilidade do caminho até o setor. */
  destaques: readonly string[]
  /** Rota a pé até o setor, com o mapa; sem ela, o card não mostra mapa. */
  rota?: RotaSetorMetro
}

export const SETORES_SAPUCAI_METRO: readonly SetorSapucaiMetro[] = [
  {
    id: 'par',
    setor: 'PAR',
    estacao: 'Praça Onze',
    nomeEstacao: 'Praça Onze',
    saida: 'Saída A',
    linha: '1',
    numeros: [2, 4, 6, 8, 10, 12],
    destaques: ['Elevador no acesso A', 'Sinalização tátil'],
    rota: {
      texto:
        'Da estação até o Setor 2: siga a rota preferencial de 287 m, saindo do acesso A.',
      mapa: MAPAS_METRO_SAPUCAI.par.card,
      alt: 'Mapa da rota preferencial de 287 m entre a saída A da Praça Onze e a entrada acessível do Setor 2',
      rotuloLinkMapa: 'Ampliar o mapa da rota do lado par',
      ampliado: {
        titulo: 'Mapa da rota do lado par',
        subtitulo: 'Saída A da Praça Onze até o Setor 2 · 287 m',
        mapaMobile: MAPAS_METRO_SAPUCAI.par.ampliado,
        mapaDesktop: MAPAS_METRO_SAPUCAI.par.ampliado,
      },
      legenda: {
        acessivel: 'Entrada e saída acessível',
        estacao: 'Estação Praça Onze, acesso A',
        rota: 'Rota preferencial · 287 m',
      },
    },
  },
  {
    id: 'impar',
    setor: 'ÍMPAR',
    estacao: 'Central do Brasil',
    nomeEstacao: 'Central do Brasil / Centro',
    saida: 'Saída A',
    linha: '1/2',
    numeros: [1, 3, 5, 7, 9, 11, 13],
    destaques: [
      'Plataformas verticais no acesso A e no mezanino',
      'Sinalização tátil',
    ],
    rota: {
      texto:
        'Da estação até o Setor 1: siga a rota preferencial de 1 km, saindo do acesso A.',
      mapa: MAPAS_METRO_SAPUCAI.impar.card,
      alt: 'Mapa da rota preferencial de 1 km entre a saída A da Central do Brasil e a entrada acessível do Setor 1',
      rotuloLinkMapa: 'Ampliar o mapa da rota do lado ímpar',
      ampliado: {
        titulo: 'Mapa da rota do lado ímpar',
        subtitulo: 'Saída A da Central do Brasil até o Setor 1 · 1 km',
        mapaMobile: MAPAS_METRO_SAPUCAI.impar.ampliadoMobile,
        mapaDesktop: MAPAS_METRO_SAPUCAI.impar.ampliadoDesktop,
      },
      legenda: {
        acessivel: 'Entrada e saída acessível',
        estacao: 'Estação Central do Brasil, acesso A',
        rota: 'Rota preferencial · 1 km',
      },
    },
  },
]

/**
 * Destaques de um setor numa frase, como o card mostra: "elevador no acesso A
 * e sinalização tátil.". Quando um item já tem " e ", o último vem depois de
 * vírgula ("…no acesso A e no mezanino, e sinalização tátil."), para a frase
 * não ficar ambígua.
 */
export function fraseDestaquesSetor(destaques: readonly string[]): string {
  const itens = destaques.map(
    item => item.charAt(0).toLocaleLowerCase('pt-BR') + item.slice(1)
  )
  if (itens.length === 0) return ''
  if (itens.length === 1) return `${itens[0]}.`

  const ultimo = itens[itens.length - 1]
  const anteriores = itens.slice(0, -1)
  const separador = anteriores.some(item => item.includes(' e '))
    ? ', e '
    : ' e '
  return `${anteriores.join(', ')}${separador}${ultimo}.`
}

/**
 * Números dos setores de um grupo numa linha de texto corrido, como o card
 * mostra (DEV-955, decisão de design no lugar das bolinhas): "Setores 2, 4, 6,
 * 8, 10 e 12". Com um número só, "Setor 5".
 */
export function fraseNumerosSetor(numeros: readonly number[]): string {
  if (numeros.length === 0) return ''
  if (numeros.length === 1) return `Setor ${numeros[0]}`

  const ultimo = numeros[numeros.length - 1]
  const anteriores = numeros.slice(0, -1)
  return `Setores ${anteriores.join(', ')} e ${ultimo}`
}

/** Textos da etapa "Como chegar", aba Metrô (Figma 167:1020). */
export const SAPUCAI_COMO_CHEGAR_METRO = {
  /** Título do grupo dos chips de transporte. */
  tituloTransporte: 'Como você vai?',
  transportes: {
    metro: 'Metrô',
    trem: 'Trem',
  },
  tituloSetores: 'De metrô: qual é o seu setor?',
  apoioSetores:
    'Veja o setor no seu ingresso e desça na estação certa. Use as linhas 1, 2 ou 4.',
  /** Prefixo do nome do setor ("Setor PAR"); a tela mostra em caixa alta. */
  prefixoSetor: 'Setor',
  rotuloDesembarque: 'Desça na estação',
  rotuloAcessibilidade: 'Acessibilidade da estação:',
  /** Botão sobre o mapa da rota (Handoff 6). */
  ampliarMapa: 'Ampliar mapa',
  rotuloLegenda: 'Legenda do mapa',
  /** Controles do mapa ampliado (DEV-966; nomes do Figma, "Observações"). */
  mapaAmpliado: {
    aproximar: 'Aproximar',
    afastar: 'Afastar',
    centralizar: 'Voltar ao enquadramento da rota',
    fechar: 'Fechar mapa',
    /** Botão que abre a folha da legenda no mobile e título dela. */
    legenda: 'Legenda',
    fecharLegenda: 'Fechar legenda',
    rotuloControles: 'Controles do mapa',
    /** Área do mapa, focável para mover pelo teclado (DEV-967). */
    rotuloArea: 'Área do mapa',
    instrucaoTeclado:
      'Use as setas do teclado para mover o mapa e as teclas + e − para aproximar e afastar.',
  },
} as const

/**
 * Quanto cada seta do teclado move o mapa ampliado, em px da área visível
 * (DEV-967): a alternativa ao arrasto para quem usa teclado.
 */
export const PASSO_TECLADO_MAPA_AMPLIADO = 48

/**
 * Zoom do mapa ampliado: "+" multiplica por 1,6 e "−" divide, sempre entre 1×
 * (o enquadramento) e 5× (Handoff 6, "Controles do mapa ampliado").
 */
export const ZOOM_MAPA_AMPLIADO = {
  passo: 1.6,
  minimo: 1,
  maximo: 5,
} as const

/**
 * Etapa "Como chegar de trem" (PREF-821, história PREF-820). Diferente do
 * metrô, aqui não há tabela de recursos: só as estações com elevador
 * informado. Ausência de uma estação na lista quer dizer "não informado",
 * nunca que ela não tem elevador. Não há lista das demais estações nem totais.
 */

/**
 * As 13 estações de trem com elevador informado, em ordem alfabética (pt-BR),
 * como a lista da aba Trem mostra (Figma 167:2367).
 */
export const ESTACOES_TREM_COM_ELEVADOR = [
  'Bonsucesso',
  'Cascadura',
  'Deodoro',
  'Madureira',
  'Magalhães Bastos',
  'Manguinhos',
  'Maracanã',
  'Mocidade Padre Miguel',
  'Olímpica de Engenho de Dentro',
  'Quintino',
  'Ricardo de Albuquerque',
  'São Cristóvão',
  'São Francisco Xavier',
] as const satisfies readonly string[]

/** Nome de uma estação de `ESTACOES_TREM_COM_ELEVADOR`. */
export type EstacaoTremComElevador = (typeof ESTACOES_TREM_COM_ELEVADOR)[number]

/**
 * Setor da Sapucaí que se alcança de trem. Sem linha e sem saída: o card só
 * diz em que estação descer.
 */
export interface SetorSapucaiTrem {
  id: SetorSapucaiId
  /** Nome do setor como a tela mostra. */
  setor: string
  /** Estação onde descer, como a tela mostra. */
  estacao: string
  /** Números dos setores da Sapucaí deste grupo (de 1 a 13). */
  numeros: readonly number[]
}

/**
 * O único setor da aba Trem: o trem leva à Central do Brasil, que atende os
 * setores ímpares. Os setores pares não aparecem na aba Trem.
 */
export const SETOR_IMPAR_SAPUCAI_TREM: SetorSapucaiTrem = {
  id: 'impar',
  setor: 'ÍMPAR',
  estacao: 'Central do Brasil',
  numeros: [1, 3, 5, 7, 9, 11, 13],
}

/**
 * Página da fonte da lista de estações com elevador (site dos Trens RJ), como
 * no Figma 167:2517. A URL definitiva vem da responsável pelo produto
 * (PREF-820): para trocar, mude só esta constante.
 */
export const FONTE_ESTACOES_TREM_HREF =
  'https://trensrj.com.br/pt/conheca-as-estacoes'

/** Textos da etapa "Como chegar", aba Trem (Figma 167:2367, Handoff 5). */
export const SAPUCAI_COMO_CHEGAR_TREM = {
  tituloPagina: 'Como chegar de trem | Sapucaí Acessível',
  tituloSetores: 'De trem: qual é o seu setor?',
  apoioSetores: 'Veja o setor no seu ingresso e desça na estação certa.',
} as const

/**
 * Textos da seção "Estações de trem com elevador" da aba Trem (Figma 167:2460,
 * PREF-823). A nota não tem números (o texto do PREF-823 vale sobre o "outras
 * 91" do Figma) e nunca diz "Não há": estação fora da lista é "não informado".
 * O link da nota vai a `FONTE_ESTACOES_TREM_HREF`.
 */
export const SAPUCAI_ESTACOES_TREM = {
  titulo: 'Estações de trem com elevador',
  apoio: 'Estas são as estações com elevador informado.',
  nota: {
    /** Texto antes do link; a frase termina no link e num ponto final. */
    texto:
      'Não encontramos informação divulgada sobre elevador nas outras estações. Antes de sair de casa, confira os detalhes de cada estação no',
    link: 'site dos Trens RJ',
    rotuloNovaAba: '(abre em nova aba)',
  },
} as const

export type TransporteSapucaiId = 'metro' | 'trem'

/**
 * Página de cada aba de "Como você vai?": as abas trocam de página. O metrô
 * fica na rota da etapa; o trem, numa rota própria abaixo dela (PREF-822).
 */
export const HREF_TRANSPORTE_SAPUCAI: Record<TransporteSapucaiId, string> = {
  metro: `${SAPUCAI_ACESSIVEL_BASE_PATH}/como-chegar`,
  trem: `${SAPUCAI_ACESSIVEL_BASE_PATH}/como-chegar/trem`,
}
