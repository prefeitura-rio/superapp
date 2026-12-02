/**
 * Conteúdo fixo da etapa "Antes de ir" do Sapucaí Acessível (PREF-779). Sem
 * backend: os 6 cards do carrossel e os textos deles saem daqui, para que os
 * componentes só renderizem e o conteúdo mude num lugar só.
 *
 * Textos do Figma (handoff da etapa, node 167-2, seção "Cards do carrossel").
 * Ordem da Homologação 3 (node 267-2, DEV-942): "Se você tem deficiência" é o
 * 3º card, logo depois de "O que levar para entrar".
 */

export type SapucaiAntesDeIrCardId =
  | 'horarios'
  | 'o-que-levar-para-entrar'
  | 'pode-levar'
  | 'nao-pode-levar'
  | 'se-voce-tem-deficiencia'
  | 'planeje-sua-visita'

/** Box de horário: a hora em destaque e a legenda abaixo. */
export interface SapucaiHorario {
  hora: string
  texto: string
}

/**
 * Item de lista numerada. `rotulo` vai em destaque; com `texto`, o item é
 * exibido como "rotulo: texto" (os dois-pontos são do componente).
 */
export interface SapucaiItemNumerado {
  rotulo: string
  texto?: string
}

/**
 * Grupo de etiquetas (pills). O título é guardado em caixa normal; a caixa
 * alta do Figma é estilo (CSS), para o leitor de tela não soletrar.
 */
export interface SapucaiGrupoEtiquetas {
  titulo: string
  itens: readonly string[]
}

/** Item "rótulo: texto"; os dois-pontos são do componente. */
export interface SapucaiItemRotulado {
  rotulo: string
  texto: string
}

export type SapucaiAntesDeIrBloco =
  /** Parágrafo de apoio logo abaixo do título do card. */
  | { tipo: 'texto'; texto: string }
  /** Lista simples com marcador (`ul`). */
  | { tipo: 'lista'; itens: readonly string[] }
  /** Lista numerada (`ol`), com o número em círculo. */
  | { tipo: 'lista-numerada'; itens: readonly SapucaiItemNumerado[] }
  /** Boxes de horário lado a lado. */
  | { tipo: 'horarios'; horarios: readonly SapucaiHorario[] }
  /** Grupos de etiquetas, cada um com título e itens. */
  | { tipo: 'grupos-etiquetas'; grupos: readonly SapucaiGrupoEtiquetas[] }
  /** Aviso em texto secundário, no fim do card. */
  | { tipo: 'aviso'; texto: string }
  /** Lista de itens "rótulo: texto". */
  | { tipo: 'itens-rotulados'; itens: readonly SapucaiItemRotulado[] }

export type SapucaiAntesDeIrBlocoTipo = SapucaiAntesDeIrBloco['tipo']

export interface SapucaiAntesDeIrCard {
  id: SapucaiAntesDeIrCardId
  titulo: string
  /** Blocos na ordem em que aparecem no card, abaixo do título. */
  blocos: readonly SapucaiAntesDeIrBloco[]
}

export interface SapucaiAntesDeIrConteudo {
  /** Nome acessível da região rolável do carrossel (observações do Figma). */
  rotuloCarrossel: string
  cards: readonly SapucaiAntesDeIrCard[]
}

export const SAPUCAI_ANTES_DE_IR: SapucaiAntesDeIrConteudo = {
  rotuloCarrossel: 'Informações antes de ir',
  cards: [
    {
      id: 'horarios',
      titulo: 'Horários',
      blocos: [
        {
          tipo: 'horarios',
          horarios: [
            { hora: '19h', texto: 'Os portões abrem' },
            { hora: '22h', texto: 'Os desfiles começam' },
          ],
        },
        {
          tipo: 'lista',
          itens: [
            'Chegue 1 hora antes do desfile para entrar com calma.',
            'Os portões ficam abertos durante todos os desfiles.',
            'A hora de fechar depende de quanto o desfile durar.',
          ],
        },
      ],
    },
    {
      id: 'o-que-levar-para-entrar',
      titulo: 'O que levar para entrar',
      blocos: [
        { tipo: 'texto', texto: 'Sem esses dois itens, você não entra.' },
        {
          tipo: 'lista-numerada',
          itens: [
            { rotulo: 'Documento oficial com foto' },
            {
              rotulo: 'Seu ingresso',
              texto:
                'impresso, no app da Ticketmaster ou o PDF que chegou no e-mail do seu cadastro',
            },
          ],
        },
      ],
    },
    {
      id: 'se-voce-tem-deficiencia',
      titulo: 'Se você tem deficiência',
      blocos: [
        {
          tipo: 'texto',
          texto:
            'Leve só o que ajuda no seu conforto. Veja antes qual setor tem a acessibilidade de que você precisa.',
        },
        {
          tipo: 'grupos-etiquetas',
          grupos: [
            {
              titulo: 'Para se identificar',
              itens: [
                'Colar de girassol',
                'Colar de quebra-cabeça (autismo)',
                'Documento de pessoa com deficiência, com contato de família',
              ],
            },
            {
              titulo: 'Para os sentidos',
              itens: [
                'Objeto que acalma',
                'Abafador de ruído',
                'Óculos escuros',
                'Prancha de comunicação no celular',
              ],
            },
            {
              titulo: 'Para o conforto',
              itens: [
                'Roupa e sapato confortáveis',
                'Mochila leve',
                'Água e lanche',
                'Capa de chuva ou leque',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'pode-levar',
      titulo: 'Pode levar',
      blocos: [
        {
          tipo: 'lista',
          itens: [
            'Até 2 garrafas de 500 ml por pessoa, com água, suco, refrigerante ou cerveja',
            'Até 2 itens de comida por pessoa: sanduíche, fruta, salgado ou biscoito',
            'Capa de chuva de plástico',
          ],
        },
      ],
    },
    {
      id: 'nao-pode-levar',
      titulo: 'Não pode levar',
      blocos: [
        {
          tipo: 'lista',
          itens: [
            'Garrafa de vidro, lata e garrafa térmica',
            'Desodorante spray e perfume',
            'Pau de selfie, gelo e gelo em gel',
            'Objeto cortante e arma',
            'Sinalizador e fogos de artifício',
            'Isopor, cooler, bolsa térmica e saco plástico',
            'Guarda-chuva e animais',
          ],
        },
        {
          tipo: 'aviso',
          texto:
            'Menores de 16 anos só entram com pai, mãe ou responsável. Menores de 5 anos não entram, nem acompanhados.',
        },
      ],
    },
    {
      id: 'planeje-sua-visita',
      titulo: 'Planeje sua visita',
      blocos: [
        {
          tipo: 'itens-rotulados',
          itens: [
            { rotulo: 'Quanto tempo', texto: 'de 6 a 7 horas por noite.' },
            // [DEFINIR] Dias e horários: desfile mirim, grupo de acesso e
            // grupo especial. O item fica fora da lista até a Jessica
            // (PREF-778) confirmar o texto; o marcador nunca vai ao cidadão.
            {
              rotulo: 'Tempo',
              texto:
                'a Sapucaí é aberta. Veja a previsão e leve capa de chuva.',
            },
            // [DEFINIR] Movimento: texto pendente de confirmação (PREF-778).
            // O item fica fora da lista até lá.
            {
              rotulo: 'Em volta',
              texto:
                'a região fica bem cheia. Siga as placas oficiais da Prefeitura e da LIESA.',
            },
          ],
        },
      ],
    },
  ],
}
