import { describe, expect, test } from 'vitest'

import {
  CARDS_RECURSOS_METRO,
  cabecalhoEstacaoMetro,
  ESTACAO_METRO_INICIAL,
  ESTACOES_METRO,
  ESTACOES_METRO_EM_ORDEM_ALFABETICA,
  ESTACOES_TREM_COM_ELEVADOR,
  type EstacaoMetro,
  FONTE_ESTACOES_TREM_HREF,
  filtrarEstacoesMetro,
  fraseDestaquesSetor,
  fraseNumerosSetor,
  HREF_TRANSPORTE_SAPUCAI,
  type LinhaMetro,
  normalizarBuscaEstacao,
  rotuloLinhaMetro,
  SAPUCAI_COMO_CHEGAR_TREM,
  SAPUCAI_ESTACOES_METRO,
  SAPUCAI_ESTACOES_TREM,
  SETOR_IMPAR_SAPUCAI_TREM,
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

describe('aba Trem de "Como você vai?" (DEV-946)', () => {
  test('textos da aba Trem', () => {
    expect(SAPUCAI_COMO_CHEGAR_TREM).toEqual({
      tituloPagina: 'Como chegar de trem | Sapucaí Acessível',
      tituloSetores: 'De trem: qual é o seu setor?',
      apoioSetores: 'Veja o setor no seu ingresso e desça na estação certa.',
    })
  })

  test('cada aba de "Como você vai?" tem a própria página', () => {
    expect(HREF_TRANSPORTE_SAPUCAI).toEqual({
      metro: '/sapucai-acessivel/como-chegar',
      trem: '/sapucai-acessivel/como-chegar/trem',
    })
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

describe('fraseNumerosSetor', () => {
  test('junta os números numa linha de texto corrido, com "e" antes do último (DEV-955)', () => {
    expect(fraseNumerosSetor([2, 4, 6, 8, 10, 12])).toBe(
      'Setores 2, 4, 6, 8, 10 e 12'
    )
    expect(fraseNumerosSetor([1, 3, 5, 7, 9, 11, 13])).toBe(
      'Setores 1, 3, 5, 7, 9, 11 e 13'
    )
  })

  test('um número só fica no singular; dois, só com "e"; nenhum, vazio', () => {
    expect(fraseNumerosSetor([5])).toBe('Setor 5')
    expect(fraseNumerosSetor([1, 3])).toBe('Setores 1 e 3')
    expect(fraseNumerosSetor([])).toBe('')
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

/** A lista do seletor, como no Figma 167:1020 (Estações do metrô, 41). */
const ORDEM_DO_SELETOR = [
  'Acari / Fazenda Botafogo',
  'Afonso Pena / Tijuca',
  'Antero de Quental / Leblon',
  'Botafogo',
  'Cantagalo / Copacabana',
  'Cardeal Arcoverde / Copacabana',
  'Carioca / Centro',
  'Catete',
  'Central do Brasil / Centro',
  'Cidade Nova',
  'Cinelândia / Centro',
  'Coelho Neto',
  'Colégio',
  'Del Castilho',
  'Eng. Rubens Paiva',
  'Engenho da Rainha',
  'Estácio',
  'Flamengo',
  'General Osório / Ipanema',
  'Glória',
  'Inhaúma',
  'Irajá',
  'Jardim de Alah / Leblon',
  'Jardim Oceânico / Barra da Tijuca',
  'Largo do Machado',
  'Maria da Graça',
  'Nossa Senhora da Paz / Ipanema',
  'Pavuna',
  'Praça Onze',
  'Rei Pelé / Maracanã',
  'Saara / Presidente Vargas',
  'Saens Peña / Tijuca',
  'São Conrado',
  'São Cristóvão',
  'São Francisco Xavier / Tijuca',
  'Siqueira Campos / Copacabana',
  'Thomaz Coelho',
  'Triagem',
  'Uruguai / Tijuca',
  'Uruguaiana / Engenheiro Fernando Mac Dowell',
  'Vicente de Carvalho',
]

describe('ESTACOES_METRO_EM_ORDEM_ALFABETICA (DEV-897)', () => {
  test('as 41 estações em ordem alfabética, cada nome uma vez, como no Figma', () => {
    expect(ESTACOES_METRO_EM_ORDEM_ALFABETICA.map(item => item.nome)).toEqual(
      ORDEM_DO_SELETOR
    )
  })

  test('são as mesmas estações da tabela, com os mesmos dados', () => {
    for (const item of ESTACOES_METRO_EM_ORDEM_ALFABETICA) {
      expect(item).toBe(estacao(item.nome))
    }
  })

  test('a estação inicial do seletor é a Praça Onze, que está na lista', () => {
    expect(ESTACAO_METRO_INICIAL).toBe('Praça Onze')
    expect(estacao(ESTACAO_METRO_INICIAL)).toBeDefined()
  })
})

describe('cabecalhoEstacaoMetro (DEV-897)', () => {
  function cabecalho(nome: string) {
    const item = estacao(nome)
    if (!item) throw new Error(`estação ausente: ${nome}`)
    return cabecalhoEstacaoMetro(item)
  }

  test('antes da barra em destaque; depois dela e as linhas no subtítulo', () => {
    expect(cabecalho('Uruguai / Tijuca')).toEqual({
      nome: 'Uruguai',
      subtitulo: 'Tijuca · Linha 1',
    })
    expect(cabecalho('Central do Brasil / Centro')).toEqual({
      nome: 'Central do Brasil',
      subtitulo: 'Centro · Linhas 1 e 2',
    })
    expect(cabecalho('Uruguaiana / Engenheiro Fernando Mac Dowell')).toEqual({
      nome: 'Uruguaiana',
      subtitulo: 'Engenheiro Fernando Mac Dowell · Linhas 1 e 2',
    })
  })

  test('sem barra, o nome inteiro e só as linhas', () => {
    expect(cabecalho('Botafogo')).toEqual({
      nome: 'Botafogo',
      subtitulo: 'Linhas 1 e 2',
    })
    expect(cabecalho('Eng. Rubens Paiva')).toEqual({
      nome: 'Eng. Rubens Paiva',
      subtitulo: 'Linha 2',
    })
    expect(cabecalho('São Conrado')).toEqual({
      nome: 'São Conrado',
      subtitulo: 'Linha 4',
    })
  })

  test('nome com barra sem espaços não é cortado', () => {
    const item: EstacaoMetro = {
      ...ESTACOES_METRO[0],
      nome: 'A/B',
    }
    expect(cabecalhoEstacaoMetro(item)).toEqual({
      nome: 'A/B',
      subtitulo: 'Linha 1',
    })
  })
})

describe('CARDS_RECURSOS_METRO (DEV-897)', () => {
  test('três cards, na ordem do Figma, com título e apoio', () => {
    expect(
      CARDS_RECURSOS_METRO.map(card => [card.id, card.titulo, card.apoio])
    ).toEqual([
      ['subir-e-descer', 'Subir e descer', 'Como chegar até a plataforma'],
      [
        'para-quem-nao-enxerga',
        'Para quem não enxerga',
        'Orientação com o tato',
      ],
      ['na-plataforma', 'Na plataforma', 'Conforto e ajuda no embarque'],
    ])
  })

  test('os nomes dos recursos de cada card, como nos critérios', () => {
    expect(
      CARDS_RECURSOS_METRO.map(card => card.recursos.map(item => item.nome))
    ).toEqual([
      ['Rampa', 'Elevador', 'Plataforma vertical', 'Plataforma inclinada'],
      ['Piso tátil', 'Marcação em Braille', 'Mapas em Braille'],
      ['Marcação para cadeira de rodas', 'Assentos prioritários', 'Totem SOS'],
    ])
  })

  test('os 10 recursos da tabela aparecem uma vez cada, na ordem das colunas', () => {
    expect(
      CARDS_RECURSOS_METRO.flatMap(card =>
        card.recursos.map(item => item.recurso)
      )
    ).toEqual([...RECURSOS])
  })
})

describe('SAPUCAI_ESTACOES_METRO (DEV-897)', () => {
  test('textos da seção e a nota de fonte com o link oficial do MetrôRio', () => {
    expect(SAPUCAI_ESTACOES_METRO.titulo).toBe(
      'Acessibilidade nas estações do metrô'
    )
    expect(SAPUCAI_ESTACOES_METRO.apoio).toBe(
      'Escolha a estação para ver o que ela oferece.'
    )
    expect(SAPUCAI_ESTACOES_METRO.rotuloSeletor).toBe('Estação')
    const { fonte } = SAPUCAI_ESTACOES_METRO
    expect(`${fonte.texto} ${fonte.link}`).toBe(
      'Informações da página de acessibilidade do MetrôRio. Ver a página oficial'
    )
    expect(new URL(fonte.href).protocol).toBe('https:')
    expect(new URL(fonte.href).hostname).toBe('www.metrorio.com.br')
  })
})

describe('busca do seletor de estação (DEV-957)', () => {
  test('textos da folha do seletor, como no documento de homologação', () => {
    expect(SAPUCAI_ESTACOES_METRO.folha).toEqual({
      titulo: 'Escolha a estação',
      rotuloFechar: 'Fechar',
      rotuloBusca: 'Buscar estação',
      semResultado:
        'Nenhuma estação encontrada. Confira a grafia ou tire uma letra.',
    })
  })

  test('normalizarBuscaEstacao tira acento, caixa e espaços das pontas', () => {
    expect(normalizarBuscaEstacao('  ESTÁCIO ')).toBe('estacio')
    expect(normalizarBuscaEstacao('Praça Onze')).toBe('praca onze')
    expect(normalizarBuscaEstacao('Saens Peña')).toBe('saens pena')
  })

  test('filtrarEstacoesMetro acha por parte do nome, sem acento nem caixa', () => {
    const nomes = (busca: string) =>
      filtrarEstacoesMetro(ESTACOES_METRO_EM_ORDEM_ALFABETICA, busca).map(
        estacao => estacao.nome
      )
    expect(nomes('')).toHaveLength(41)
    expect(nomes('   ')).toHaveLength(41)
    expect(nomes('estacio')).toEqual(['Estácio'])
    expect(nomes('PRAÇA')).toEqual(['Praça Onze'])
    expect(nomes('tijuca')).toEqual(
      ESTACOES_METRO_EM_ORDEM_ALFABETICA.filter(estacao =>
        estacao.nome.includes('Tijuca')
      ).map(estacao => estacao.nome)
    )
    expect(nomes('tijuca').length).toBeGreaterThan(1)
    expect(nomes('xyz')).toEqual([])
  })
})

describe('ESTACOES_TREM_COM_ELEVADOR', () => {
  test('lista exatamente as 13 estações com elevador informado (PREF-821)', () => {
    expect(ESTACOES_TREM_COM_ELEVADOR).toEqual([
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
    ])
  })

  test('13 nomes, sem repetir', () => {
    expect(ESTACOES_TREM_COM_ELEVADOR).toHaveLength(13)
    expect(new Set(ESTACOES_TREM_COM_ELEVADOR).size).toBe(13)
  })

  test('está em ordem alfabética (pt-BR)', () => {
    expect([...ESTACOES_TREM_COM_ELEVADOR]).toEqual(
      [...ESTACOES_TREM_COM_ELEVADOR].sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      )
    )
  })
})

describe('SETOR_IMPAR_SAPUCAI_TREM', () => {
  test('ÍMPAR, descendo na Central do Brasil', () => {
    expect(SETOR_IMPAR_SAPUCAI_TREM.id).toBe('impar')
    expect(SETOR_IMPAR_SAPUCAI_TREM.setor).toBe('ÍMPAR')
    expect(SETOR_IMPAR_SAPUCAI_TREM.estacao).toBe('Central do Brasil')
  })

  test('tem os setores ímpares de 1 a 13, os mesmos do ÍMPAR do metrô', () => {
    expect(SETOR_IMPAR_SAPUCAI_TREM.numeros).toEqual([1, 3, 5, 7, 9, 11, 13])
    const imparMetro = SETORES_SAPUCAI_METRO.find(setor => setor.id === 'impar')
    expect(SETOR_IMPAR_SAPUCAI_TREM.numeros).toEqual(imparMetro?.numeros)
  })

  test('não traz linha nem saída', () => {
    expect(Object.keys(SETOR_IMPAR_SAPUCAI_TREM).sort()).toEqual([
      'estacao',
      'id',
      'numeros',
      'setor',
    ])
  })
})

describe('FONTE_ESTACOES_TREM_HREF', () => {
  test('é uma URL https do site dos Trens RJ', () => {
    const url = new URL(FONTE_ESTACOES_TREM_HREF)
    expect(url.protocol).toBe('https:')
    expect(url.hostname).toBe('trensrj.com.br')
  })
})

describe('SAPUCAI_ESTACOES_TREM', () => {
  test('título e texto de apoio da seção (PREF-823)', () => {
    expect(SAPUCAI_ESTACOES_TREM.titulo).toBe('Estações de trem com elevador')
    expect(SAPUCAI_ESTACOES_TREM.apoio).toBe(
      'Estas são as estações com elevador informado.'
    )
  })

  test('nota sem números e sem "Não há", que termina no link do site dos Trens RJ', () => {
    const { texto, link } = SAPUCAI_ESTACOES_TREM.nota
    expect(`${texto} ${link}.`).toBe(
      'Não encontramos informação divulgada sobre elevador nas outras estações. Antes de sair de casa, confira os detalhes de cada estação no site dos Trens RJ.'
    )
    expect(`${texto} ${link}`).not.toMatch(/\d/)
    expect(`${texto} ${link}`).not.toMatch(/não há/i)
  })
})
