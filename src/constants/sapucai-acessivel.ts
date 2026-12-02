/**
 * Conteúdo fixo do Sapucaí Acessível (PREF-770). A feature não tem backend:
 * todo texto que as páginas mostram sai daqui, para que nenhum componente
 * carregue texto próprio e o conteúdo mude num lugar só.
 */

export const SAPUCAI_ACESSIVEL_BASE_PATH = '/sapucai-acessivel'

export interface SapucaiEtapa {
  id: SapucaiEtapaId
  titulo: string
  descricao: string
  /** Rota própria da etapa, sob `SAPUCAI_ACESSIVEL_BASE_PATH`. */
  href: string
  /**
   * `false` enquanto a página da etapa não existe: o card mostra "em breve" e
   * não é link. Só passe a `true` junto com a rota da etapa no ar (DEV-886).
   */
  disponivel: boolean
}

/**
 * Textos da navegação "Anterior / Próxima" no fim da página de uma etapa
 * (Figma 167:153). Cada botão mostra o rótulo e, abaixo, o nome do destino.
 */
export interface SapucaiNavegacaoEtapa {
  /** Nome acessível da navegação. */
  rotulo: string
  anterior: string
  proxima: string
  /** Nome do destino "Anterior" da primeira etapa: a página inicial. */
  tituloInicio: string
}

export interface SapucaiAcessivelConteudo {
  titulo: string
  /** Frase oficial da campanha. */
  frase: string
  /** Rótulo das etapas com `disponivel: false`. */
  rotuloEmBreve: string
  /** Título da seção das etapas, abaixo do hero da página inicial. */
  tituloEtapas: string
  /** Texto de apoio do título das etapas. */
  apoioEtapas: string
  /** Nome acessível da navegação entre as etapas (chips). */
  rotuloNavegacaoEtapas: string
  navegacaoEtapa: SapucaiNavegacaoEtapa
  etapas: readonly SapucaiEtapa[]
}

/** Cabeçalho da página de uma etapa, abaixo do hero e dos chips. */
export interface SapucaiEtapaCabecalho {
  /** `<title>` da página. */
  tituloPagina: string
  titulo: string
  apoio: string
}

export const SAPUCAI_ACESSIVEL: SapucaiAcessivelConteudo = {
  titulo: 'Sapucaí Acessível',
  frase: 'A energia do Carnaval do Rio com recursos de acessibilidade.',
  rotuloEmBreve: 'Em breve',
  tituloEtapas: 'Sua noite na Sapucaí, passo a passo',
  apoioEtapas:
    'Veja o que fazer antes, durante e depois do desfile. Toque em um passo para ver os detalhes.',
  rotuloNavegacaoEtapas: 'Etapas do Sapucaí Acessível',
  navegacaoEtapa: {
    rotulo: 'Navegação entre etapas',
    anterior: 'Anterior',
    proxima: 'Próxima',
    tituloInicio: 'Página Inicial',
  },
  etapas: [
    {
      id: 'antes-de-ir',
      titulo: 'Antes de ir',
      descricao: 'Horários, o que levar e como se planejar',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/antes-de-ir`,
      disponivel: true,
    },
    {
      id: 'como-chegar',
      titulo: 'Como chegar',
      descricao: 'Caminhos acessíveis de metrô, ônibus e a pé',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/como-chegar`,
      disponivel: false,
    },
    {
      id: 'na-sapucai',
      titulo: 'Na Sapucaí',
      descricao: 'Acessibilidade em cada setor',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/na-sapucai`,
      disponivel: false,
    },
    {
      id: 'como-voltar',
      titulo: 'Como voltar',
      descricao: 'Metrô, ônibus e carro de aplicativo',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/como-voltar`,
      disponivel: false,
    },
  ],
}

/** Cabeçalho da etapa "Antes de ir" (Figma 167:52). */
export const SAPUCAI_ANTES_DE_IR_CABECALHO: SapucaiEtapaCabecalho = {
  tituloPagina: 'Antes de ir | Sapucaí Acessível',
  titulo: 'O que você precisa saber antes de ir para o Carnaval',
  apoio:
    'Veja os horários, o que levar e como se planejar para curtir o desfile com tranquilidade.',
}

/** Cabeçalho da etapa "Como chegar" (Figma 167:1020). */
export const SAPUCAI_COMO_CHEGAR_CABECALHO: SapucaiEtapaCabecalho = {
  tituloPagina: 'Como chegar | Sapucaí Acessível',
  titulo: 'Como chegar à Sapucaí',
  apoio:
    'Mostramos o caminho completo, da saída de casa até a entrada do seu setor. Escolha como você vai.',
}

export type SapucaiEtapaId =
  | 'antes-de-ir'
  | 'como-chegar'
  | 'na-sapucai'
  | 'como-voltar'
