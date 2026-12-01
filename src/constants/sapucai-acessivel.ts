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
  /** `false` enquanto a página da etapa não existe: o card mostra "em breve". */
  disponivel: boolean
}

export interface SapucaiAcessivelConteudo {
  titulo: string
  /** Frase oficial da campanha. */
  frase: string
  /** Rótulo das etapas com `disponivel: false`. */
  rotuloEmBreve: string
  etapas: readonly SapucaiEtapa[]
}

export const SAPUCAI_ACESSIVEL: SapucaiAcessivelConteudo = {
  titulo: 'Sapucaí Acessível',
  frase: 'Acessibilidade do início ao fim do Carnaval',
  rotuloEmBreve: 'Em breve',
  etapas: [
    {
      id: 'antes-de-ir',
      titulo: 'Antes de ir',
      descricao: 'Planeje sua ida e saiba o que levar',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/antes-de-ir`,
      disponivel: true,
    },
    {
      id: 'como-chegar',
      titulo: 'Como chegar',
      descricao: 'Transporte acessível até o Sambódromo',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/como-chegar`,
      disponivel: true,
    },
    {
      id: 'na-sapucai',
      titulo: 'Na Sapucaí',
      descricao: 'Estrutura e atendimento durante os desfiles',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/na-sapucai`,
      disponivel: false,
    },
    {
      id: 'como-voltar',
      titulo: 'Como voltar',
      descricao: 'Opções acessíveis para a volta para casa',
      href: `${SAPUCAI_ACESSIVEL_BASE_PATH}/como-voltar`,
      disponivel: false,
    },
  ],
}

export type SapucaiEtapaId =
  | 'antes-de-ir'
  | 'como-chegar'
  | 'na-sapucai'
  | 'como-voltar'
