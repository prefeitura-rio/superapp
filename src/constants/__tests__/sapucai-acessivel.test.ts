import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import {
  SAPUCAI_ACESSIVEL,
  SAPUCAI_ACESSIVEL_BASE_PATH,
  SAPUCAI_ANTES_DE_IR_CABECALHO,
  type SapucaiEtapa,
} from '../sapucai-acessivel'

const ROTA_SAPUCAI_ACESSIVEL = path.resolve(
  __dirname,
  '../../app/(app)/(logged-in-out)/sapucai-acessivel'
)

/**
 * O conteúdo do Sapucaí Acessível é fixo (sem backend) e as páginas o leem
 * daqui. Estes testes travam o que o PREF-772 pede: as quatro etapas na ordem
 * do Figma, quais estão disponíveis e a frase oficial.
 */
describe('SAPUCAI_ACESSIVEL', () => {
  const { etapas } = SAPUCAI_ACESSIVEL

  test('traz o título e a frase oficial da campanha', () => {
    expect(SAPUCAI_ACESSIVEL.titulo).toBe('Sapucaí Acessível')
    expect(SAPUCAI_ACESSIVEL.frase).toBe(
      'A energia do Carnaval do Rio com recursos de acessibilidade.'
    )
    expect(SAPUCAI_ACESSIVEL.rotuloEmBreve.trim()).not.toBe('')
  })

  test('traz o título e o texto de apoio das etapas do handoff do Figma', () => {
    expect(SAPUCAI_ACESSIVEL.tituloEtapas).toBe(
      'Sua noite na Sapucaí, passo a passo'
    )
    expect(SAPUCAI_ACESSIVEL.apoioEtapas).toBe(
      'Veja o que fazer antes, durante e depois do desfile. Toque em um passo para ver os detalhes.'
    )
  })

  test('traz o título da página, o título e o apoio da etapa "Antes de ir" (DEV-893)', () => {
    expect(SAPUCAI_ANTES_DE_IR_CABECALHO).toEqual({
      tituloPagina: 'Antes de ir | Sapucaí Acessível',
      titulo: 'O que você precisa saber antes de ir para o Carnaval',
      apoio:
        'Veja os horários, o que levar e como se planejar para curtir o desfile com tranquilidade.',
    })
    expect(SAPUCAI_ACESSIVEL.rotuloNavegacaoEtapas.trim()).not.toBe('')
  })

  test('traz os textos da navegação Anterior / Próxima do handoff do Figma (PREF-782)', () => {
    expect(SAPUCAI_ACESSIVEL.navegacaoEtapa).toEqual({
      rotulo: 'Navegação entre etapas',
      anterior: 'Anterior',
      proxima: 'Próxima',
      tituloInicio: 'Página Inicial',
    })
  })

  test('as descrições das etapas são as do handoff do Figma', () => {
    expect(etapas.map(etapa => etapa.descricao)).toEqual([
      'Horários, o que levar e como se planejar',
      'Caminhos acessíveis de metrô, ônibus e a pé',
      'Acessibilidade em cada setor',
      'Metrô, ônibus e carro de aplicativo',
    ])
  })

  test('lista as quatro etapas na ordem da jornada', () => {
    expect(etapas.map(etapa => etapa.titulo)).toEqual([
      'Antes de ir',
      'Como chegar',
      'Na Sapucaí',
      'Como voltar',
    ])
  })

  test('"Antes de ir" e "Como chegar" estão disponíveis: as outras rotas ainda não existem (DEV-886, DEV-893, DEV-898)', () => {
    const disponibilidade = Object.fromEntries(
      etapas.map(etapa => [etapa.id, etapa.disponivel])
    )
    expect(disponibilidade).toEqual({
      'antes-de-ir': true,
      'como-chegar': true,
      'na-sapucai': false,
      'como-voltar': false,
    })
  })

  test.each(etapas.map(etapa => [etapa.id, etapa] as const))(
    '%s só fica disponível com a página da etapa no app',
    (id, etapa: SapucaiEtapa) => {
      const pagina = path.join(ROTA_SAPUCAI_ACESSIVEL, id, 'page.tsx')
      // Card disponível é link: sem a página, o clique cairia em 404.
      expect({
        disponivel: etapa.disponivel,
        temPagina: existsSync(pagina),
      }).not.toEqual({ disponivel: true, temPagina: false })
    }
  )

  test.each(etapas.map(etapa => [etapa.id, etapa] as const))(
    '%s tem os campos de SapucaiEtapa preenchidos',
    (_, etapa: SapucaiEtapa) => {
      expect(Object.keys(etapa).sort()).toEqual(
        ['descricao', 'disponivel', 'href', 'id', 'titulo'].sort()
      )
      expect(etapa.titulo.trim()).not.toBe('')
      expect(etapa.descricao.trim()).not.toBe('')
      expect(typeof etapa.disponivel).toBe('boolean')
    }
  )

  test('cada etapa tem rota própria sob /sapucai-acessivel', () => {
    expect(SAPUCAI_ACESSIVEL_BASE_PATH).toBe('/sapucai-acessivel')
    for (const etapa of etapas) {
      expect(etapa.href).toBe(`${SAPUCAI_ACESSIVEL_BASE_PATH}/${etapa.id}`)
    }
    expect(new Set(etapas.map(etapa => etapa.id)).size).toBe(etapas.length)
  })
})
