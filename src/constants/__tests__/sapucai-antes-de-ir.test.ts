import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import {
  SAPUCAI_ANTES_DE_IR,
  type SapucaiAntesDeIrBloco,
  type SapucaiAntesDeIrCard,
} from '../sapucai-antes-de-ir'

/** Todo texto que um bloco leva ao cidadão. */
function textosDoBloco(bloco: SapucaiAntesDeIrBloco): string[] {
  switch (bloco.tipo) {
    case 'texto':
    case 'aviso':
      return [bloco.texto]
    case 'lista':
      return [...bloco.itens]
    case 'lista-numerada':
      return bloco.itens.flatMap(item =>
        item.texto === undefined ? [item.rotulo] : [item.rotulo, item.texto]
      )
    case 'horarios':
      return bloco.horarios.flatMap(horario => [horario.hora, horario.texto])
    case 'grupos-etiquetas':
      return bloco.grupos.flatMap(grupo => [grupo.titulo, ...grupo.itens])
    case 'itens-rotulados':
      return bloco.itens.flatMap(item => [item.rotulo, item.texto])
  }
}

function textosDoCard(card: SapucaiAntesDeIrCard): string[] {
  return [card.titulo, ...card.blocos.flatMap(textosDoBloco)]
}

/**
 * O conteúdo da etapa "Antes de ir" é fixo (sem backend) e o carrossel o lê
 * daqui. Estes testes travam o que o PREF-779 pede: 6 cards, ids únicos, a
 * ordem e os títulos do Figma, e o marcador [DEFINIR] fora do que se exibe.
 */
describe('SAPUCAI_ANTES_DE_IR', () => {
  const { cards } = SAPUCAI_ANTES_DE_IR

  function cardPorId(id: SapucaiAntesDeIrCard['id']) {
    const encontrado = cards.find(card => card.id === id)
    if (!encontrado) throw new Error(`card ${id} ausente`)
    return encontrado
  }

  test('tem 6 cards com ids únicos', () => {
    expect(cards).toHaveLength(6)
    expect(new Set(cards.map(card => card.id)).size).toBe(cards.length)
  })

  test('os cards seguem a ordem e os títulos do Figma', () => {
    expect(cards.map(card => [card.id, card.titulo])).toEqual([
      ['horarios', 'Horários'],
      ['o-que-levar-para-entrar', 'O que levar para entrar'],
      // Homologação 3 (Figma 267:2, DEV-942): o card de deficiência é o 3º.
      ['se-voce-tem-deficiencia', 'Se você tem deficiência'],
      ['pode-levar', 'Pode levar'],
      ['nao-pode-levar', 'Não pode levar'],
      ['planeje-sua-visita', 'Planeje sua visita'],
    ])
  })

  test('cada card usa a estrutura de blocos do Figma', () => {
    expect(
      Object.fromEntries(
        cards.map(card => [card.id, card.blocos.map(bloco => bloco.tipo)])
      )
    ).toEqual({
      horarios: ['horarios', 'lista'],
      'o-que-levar-para-entrar': ['texto', 'lista-numerada'],
      'pode-levar': ['lista'],
      'nao-pode-levar': ['lista', 'aviso'],
      'se-voce-tem-deficiencia': ['texto', 'grupos-etiquetas'],
      'planeje-sua-visita': ['itens-rotulados'],
    })
  })

  test('traz os horários de abertura dos portões e dos desfiles', () => {
    const [horarios] = cardPorId('horarios').blocos
    expect(horarios).toEqual({
      tipo: 'horarios',
      horarios: [
        { hora: '19h', texto: 'Os portões abrem' },
        { hora: '22h', texto: 'Os desfiles começam' },
      ],
    })
  })

  test('agrupa as etiquetas de quem tem deficiência nos 3 grupos do Figma', () => {
    const grupos = cardPorId('se-voce-tem-deficiencia').blocos.find(
      bloco => bloco.tipo === 'grupos-etiquetas'
    )
    expect(grupos?.tipo === 'grupos-etiquetas' && grupos.grupos).toEqual([
      expect.objectContaining({ titulo: 'Para se identificar' }),
      expect.objectContaining({ titulo: 'Para os sentidos' }),
      expect.objectContaining({ titulo: 'Para o conforto' }),
    ])
  })

  test('nenhum texto exibido ao cidadão está vazio', () => {
    for (const card of cards) {
      expect(card.blocos.length).toBeGreaterThan(0)
      for (const bloco of card.blocos) {
        const textos = textosDoBloco(bloco)
        expect(textos.length).toBeGreaterThan(0)
        for (const texto of textos) expect(texto.trim()).not.toBe('')
      }
    }
    expect(SAPUCAI_ANTES_DE_IR.rotuloCarrossel).toBe('Informações antes de ir')
  })

  test('o marcador [DEFINIR] nunca chega ao cidadão', () => {
    const textos = cards.flatMap(textosDoCard)
    for (const texto of textos) expect(texto).not.toMatch(/DEFINIR/i)

    const planeje = cardPorId('planeje-sua-visita').blocos[0]
    expect(
      planeje.tipo === 'itens-rotulados' &&
        planeje.itens.map(item => item.rotulo)
    ).toEqual(['Quanto tempo', 'Tempo', 'Em volta'])
  })

  test('os pendentes do card 6 ficam registrados como [DEFINIR] no código', () => {
    const fonte = readFileSync(
      path.resolve(__dirname, '../sapucai-antes-de-ir.ts'),
      'utf8'
    )
    expect(fonte).toMatch(/\/\/ \[DEFINIR\] Dias e horários/)
    expect(fonte).toMatch(/\/\/ \[DEFINIR\] Movimento/)
  })
})
