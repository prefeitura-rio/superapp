import { describe, expect, test } from 'vitest'

import {
  ESTACOES_METRO,
  fraseDestaquesSetor,
  type LinhaMetro,
  rotuloLinhaMetro,
  SETORES_SAPUCAI_METRO,
} from '../sapucai-como-chegar'

/**
 * Tabela confirmada pela responsável pelo produto (Decisão — DEV-895), igual
 * ao anexo do PREF-802. A lista em código tem de bater com ela linha a linha.
 */
const TABELA = `
estacao;linha;rampa;elevador;plat_vertical;plat_inclinada;piso_tatil;braille;mapas_braille;cadeira_rodas;assentos_prioritarios;totem_sos
Uruguai / Tijuca;1;1;0;0;0;1;1;1;1;1;0
Saens Peña / Tijuca;1;1;0;0;1;1;1;1;1;1;0
São Francisco Xavier / Tijuca;1;1;1;1;0;1;1;1;1;1;0
Afonso Pena / Tijuca;1;1;1;1;0;1;1;1;1;1;0
Estácio;1/2;1;1;0;1;1;1;1;1;1;1
Praça Onze;1;1;1;1;0;1;1;1;1;1;0
Central do Brasil / Centro;1/2;1;1;1;1;1;1;1;1;1;1
Saara / Presidente Vargas;1/2;1;1;1;0;1;1;1;1;1;1
Uruguaiana / Engenheiro Fernando Mac Dowell;1/2;1;1;0;0;1;1;1;1;1;1
Carioca / Centro;1/2;1;0;0;1;1;1;1;1;1;1
Cinelândia / Centro;1/2;0;1;0;0;1;1;1;1;1;1
Glória;1/2;0;1;0;0;1;1;1;1;1;1
Catete;1/2;0;0;1;0;1;1;1;1;1;1
Largo do Machado;1/2;0;1;1;0;1;1;1;1;1;1
Flamengo;1/2;1;0;1;0;1;1;1;1;1;1
Botafogo;1/2;0;1;0;1;1;1;1;1;1;1
Cardeal Arcoverde / Copacabana;1;0;1;0;1;1;1;1;1;1;0
Siqueira Campos / Copacabana;1;0;1;0;0;1;1;1;1;1;0
Cantagalo / Copacabana;1;0;1;1;0;1;1;1;1;1;0
General Osório / Ipanema;1;0;1;0;0;1;1;1;1;1;0
Pavuna;2;0;1;0;1;1;1;1;1;1;1
Eng. Rubens Paiva;2;0;1;0;0;1;1;1;1;1;1
Acari / Fazenda Botafogo;2;0;1;0;0;1;1;1;1;1;1
Coelho Neto;2;0;1;0;0;1;1;1;1;1;1
Colégio;2;0;0;0;1;1;1;1;1;1;1
Irajá;2;0;0;0;1;1;1;1;1;1;1
Vicente de Carvalho;2;0;1;1;0;1;1;1;1;1;1
Thomaz Coelho;2;0;0;0;1;1;1;1;1;1;1
Engenho da Rainha;2;0;1;0;0;1;1;1;1;1;1
Inhaúma;2;0;0;1;0;1;1;1;1;1;1
Del Castilho;2;0;0;1;0;1;1;1;1;1;1
Maria da Graça;2;0;1;0;0;1;1;1;1;1;1
Triagem;2;0;1;0;0;1;1;1;1;1;1
Rei Pelé / Maracanã;2;0;1;0;0;1;1;1;1;1;1
São Cristóvão;2;1;1;1;0;1;1;1;1;1;1
Cidade Nova;2;0;1;0;0;1;1;1;1;1;1
Jardim Oceânico / Barra da Tijuca;4;1;1;0;0;1;1;1;1;1;0
São Conrado;4;1;1;0;0;1;1;1;1;1;0
Antero de Quental / Leblon;4;1;1;0;0;1;1;1;1;1;0
Jardim de Alah / Leblon;4;1;1;0;0;1;1;1;1;1;0
Nossa Senhora da Paz / Ipanema;4;1;1;0;0;1;1;1;1;1;0
`

const RECURSOS = [
  'rampa',
  'elevador',
  'plataformaVertical',
  'plataformaInclinada',
  'pisoTatil',
  'braille',
  'mapasBraille',
  'cadeiraRodas',
  'assentosPrioritarios',
  'totemSos',
] as const

const linhasDaTabela = TABELA.trim()
  .split('\n')
  .slice(1)
  .map(linha => linha.split(';'))

function estacao(nome: string) {
  return ESTACOES_METRO.find(item => item.nome === nome)
}

describe('ESTACOES_METRO', () => {
  test('tem as 41 estações, sem duplicatas', () => {
    expect(ESTACOES_METRO).toHaveLength(41)
    expect(new Set(ESTACOES_METRO.map(item => item.nome)).size).toBe(41)
  })

  test('tem a Praça Onze e a Central do Brasil', () => {
    expect(estacao('Praça Onze')).toBeDefined()
    expect(estacao('Central do Brasil / Centro')).toBeDefined()
  })

  test('bate com a tabela de origem, na mesma ordem', () => {
    expect(linhasDaTabela).toHaveLength(41)
    expect(
      ESTACOES_METRO.map(item => [
        item.nome,
        item.linha,
        ...RECURSOS.map(recurso => (item.recursos[recurso] ? '1' : '0')),
      ])
    ).toEqual(linhasDaTabela)
  })

  test('cada estação tem os 10 recursos e nenhum outro', () => {
    for (const item of ESTACOES_METRO) {
      expect(Object.keys(item.recursos).sort()).toEqual([...RECURSOS].sort())
    }
  })

  test('a Praça Onze tem elevador (exceção confirmada)', () => {
    expect(estacao('Praça Onze')?.recursos.elevador).toBe(true)
  })
})

describe('SETORES_SAPUCAI_METRO', () => {
  test('PAR vai pela Praça Onze e ÍMPAR pela Central do Brasil', () => {
    expect(
      SETORES_SAPUCAI_METRO.map(setor => [setor.id, setor.setor, setor.estacao])
    ).toEqual([
      ['par', 'PAR', 'Praça Onze'],
      ['impar', 'ÍMPAR', 'Central do Brasil'],
    ])
  })

  test('saída, linha e destaques de cada setor', () => {
    const [par, impar] = SETORES_SAPUCAI_METRO
    expect(`${par.saida} · ${rotuloLinhaMetro(par.linha)}`).toBe(
      'Saída A · Linha 1'
    )
    expect(par.destaques).toEqual(['Elevador no acesso A', 'Sinalização tátil'])
    expect(`${impar.saida} · ${rotuloLinhaMetro(impar.linha)}`).toBe(
      'Saída A · Linhas 1 e 2'
    )
    expect(impar.destaques).toEqual([
      'Plataformas verticais no acesso A e no mezanino',
      'Sinalização tátil',
    ])
  })

  test('PAR tem os setores pares e ÍMPAR os ímpares, de 1 a 13, sem repetir', () => {
    const [par, impar] = SETORES_SAPUCAI_METRO
    expect(par.numeros).toEqual([2, 4, 6, 8, 10, 12])
    expect(impar.numeros).toEqual([1, 3, 5, 7, 9, 11, 13])
    expect([...par.numeros, ...impar.numeros].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 13 }, (_, indice) => indice + 1)
    )
  })

  test('a estação de cada setor está na lista, com a mesma linha', () => {
    for (const setor of SETORES_SAPUCAI_METRO) {
      const item = estacao(setor.nomeEstacao)
      expect(item).toBeDefined()
      expect(item?.linha).toBe(setor.linha)
      expect(item?.nome.startsWith(setor.estacao)).toBe(true)
    }
  })
})

describe('rotuloLinhaMetro', () => {
  test.each<[LinhaMetro, string]>([
    ['1', 'Linha 1'],
    ['2', 'Linha 2'],
    ['4', 'Linha 4'],
    ['1/2', 'Linhas 1 e 2'],
  ])('%s → %s', (linha, rotulo) => {
    expect(rotuloLinhaMetro(linha)).toBe(rotulo)
  })
})

describe('fraseDestaquesSetor', () => {
  test('junta os destaques em minúscula, com "e" antes do último e ponto final', () => {
    expect(
      fraseDestaquesSetor(['Elevador no acesso A', 'Sinalização tátil'])
    ).toBe('elevador no acesso A e sinalização tátil.')
  })

  test('usa vírgula antes do último quando um item já tem " e "', () => {
    expect(
      fraseDestaquesSetor([
        'Plataformas verticais no acesso A e no mezanino',
        'Sinalização tátil',
      ])
    ).toBe(
      'plataformas verticais no acesso A e no mezanino, e sinalização tátil.'
    )
  })

  test('um destaque só, três destaques e nenhum', () => {
    expect(fraseDestaquesSetor(['Rampa'])).toBe('rampa.')
    expect(fraseDestaquesSetor(['Rampa', 'Elevador', 'Piso tátil'])).toBe(
      'rampa, elevador e piso tátil.'
    )
    expect(fraseDestaquesSetor([])).toBe('')
  })
})
