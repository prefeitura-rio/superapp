import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import SapucaiAcessivelLayout from '../../layout'
import SapucaiComoChegarPage, { metadata } from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

function renderRoute() {
  return render(
    <SapucaiAcessivelLayout>
      <SapucaiComoChegarPage />
    </SapucaiAcessivelLayout>
  )
}

function getRegiaoEtapa() {
  return screen.getByRole('region', { name: 'Como chegar à Sapucaí' })
}

function getChips() {
  return screen.getByRole('navigation', { name: 'Como você vai?' })
}

function iconeDoChip(chip: HTMLElement) {
  const icone = chip.querySelector<HTMLImageElement>(
    'img[data-icone-transporte]'
  )
  if (!icone) throw new Error('chip sem selo de transporte')
  return icone
}

/** O `src` do next/image traz o arquivo de `public/` codificado em `url=`. */
function arquivoDoIcone(icone: HTMLImageElement) {
  const src = icone.getAttribute('src') ?? ''
  const url = new URL(src, 'http://localhost').searchParams.get('url')
  return url ?? src
}

function getCard(nome: string) {
  return screen.getByRole('article', { name: nome })
}

describe('Sapucaí Acessível — etapa "Como chegar" de metrô (DEV-896)', () => {
  it('define o título da página "Como chegar | Sapucaí Acessível"', () => {
    expect(metadata.title).toBe('Como chegar | Sapucaí Acessível')
  })

  it('fica sob o hero compartilhado, com a ilustração oficial do repositório', () => {
    const { container } = renderRoute()

    const hero = screen
      .getByRole('heading', { level: 1, name: 'Sapucaí Acessível' })
      .closest('section')
    if (!hero) throw new Error('hero sem <section>')
    expect(
      within(hero).getByText(
        'A energia do Carnaval do Rio com recursos de acessibilidade.'
      )
    ).toBeInTheDocument()
    // Hero de 896px a partir de 1200px (sem o recuo de 16px).
    expect(hero).toHaveClass('mx-4', 'min-[1200px]:mx-0', 'md:h-40')

    // Além dos selos das abas (DEV-956), do mapa da rota (DEV-965) e dos
    // mapas de barreiras (DEV-969), só a ilustração do hero.
    const imagens = Array.from(
      container.querySelectorAll<HTMLImageElement>(
        'img:not([data-icone-transporte])'
      )
    ).filter(
      imagem =>
        !imagem.closest('[data-mapa-rota]') &&
        !imagem.closest('[data-barreiras-caminho]')
    )
    expect(imagens).toHaveLength(1)
    expect(hero).toContainElement(imagens[0])
    expect(decodeURIComponent(imagens[0].getAttribute('src') ?? '')).toContain(
      '/banners/home/sapucai-acessivel.png'
    )
    expect(container.querySelectorAll('main')).toHaveLength(1)
    expect(container.querySelectorAll('h1')).toHaveLength(1)

    // O conteúdo da etapa vem logo depois do hero, 24px abaixo.
    expect(hero.nextElementSibling).toBe(getRegiaoEtapa())
    expect(getRegiaoEtapa()).toHaveClass('pt-6', 'gap-5')
  })

  it('mostra o título "Como chegar à Sapucaí" e o texto de apoio, com a tipografia do Figma', () => {
    renderRoute()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Como chegar à Sapucaí' })
    ).toHaveClass('text-xl', 'leading-6', 'font-medium', 'text-foreground')
    expect(
      within(getRegiaoEtapa()).getByText(
        'Mostramos o caminho completo, da saída de casa até a entrada do seu setor. Escolha como você vai.'
      )
    ).toHaveClass('text-sm', 'leading-5', 'text-foreground-light')
  })

  it('não mostra os chips das etapas: só os chips de transporte e a navegação Anterior / Próxima', () => {
    renderRoute()

    expect(
      screen.queryByRole('navigation', {
        name: SAPUCAI_ACESSIVEL.rotuloNavegacaoEtapas,
      })
    ).not.toBeInTheDocument()
    expect(screen.getAllByRole('navigation')).toEqual([
      getChips(),
      screen.getByRole('navigation', { name: 'Navegação entre etapas' }),
    ])
  })

  it('chips "Como você vai?": Metrô ativo e Trem como link para a aba Trem (DEV-946)', () => {
    renderRoute()

    expect(
      screen.getByRole('heading', { level: 3, name: 'Como você vai?' })
    ).toBeInTheDocument()
    const chips = within(getChips()).getAllByRole('link')
    expect(chips.map(chip => chip.getAttribute('data-transporte'))).toEqual([
      'metro',
      'trem',
    ])

    const metro = within(getChips()).getByRole('link', { name: 'Metrô' })
    expect(metro.tagName).toBe('A')
    expect(metro).toHaveAttribute('aria-current', 'page')
    expect(metro).toHaveAttribute('href', '/sapucai-acessivel/como-chegar')
    expect(metro).toHaveClass('bg-sapucai-aba', 'text-sapucai-texto')

    const trem = within(getChips()).getByRole('link', { name: 'Trem' })
    expect(trem.tagName).toBe('A')
    expect(trem).toHaveAttribute('href', '/sapucai-acessivel/como-chegar/trem')
    expect(trem).not.toHaveAttribute('aria-current')
    expect(trem).not.toHaveAttribute('aria-disabled')
    expect(trem).toHaveClass('bg-background', 'border-border')
    expect(within(getChips()).queryByText('Em breve')).not.toBeInTheDocument()
  })

  it('pelo teclado, o Tab passa do chip Metrô ao chip Trem', async () => {
    const user = userEvent.setup()
    renderRoute()

    const metro = within(getChips()).getByRole('link', { name: 'Metrô' })
    metro.focus()
    await user.tab()
    expect(within(getChips()).getByRole('link', { name: 'Trem' })).toHaveFocus()
  })

  it('chips lado a lado, com metade da largura, raio 12px e alvo de 56px; ícones decorativos', () => {
    renderRoute()

    for (const item of within(getChips()).getAllByRole('listitem')) {
      expect(item).toHaveClass('flex-1')
    }
    for (const chip of within(getChips()).getAllByRole('link')) {
      expect(chip).toHaveClass('min-h-14', 'w-full', 'rounded-xl', 'border')
      const icone = iconeDoChip(chip)
      expect(icone).toHaveAttribute('alt', '')
      expect(icone).toHaveAttribute('width', '28')
      expect(icone).toHaveAttribute('height', '28')
      expect(icone).toHaveClass('size-7')
    }
  })

  it('selos da legenda do mapa nas abas: icone-metro.png no Metrô e icone-trem.png no Trem (DEV-956)', () => {
    renderRoute()

    const metro = within(getChips()).getByRole('link', { name: 'Metrô' })
    const trem = within(getChips()).getByRole('link', { name: 'Trem' })
    expect(arquivoDoIcone(iconeDoChip(metro))).toBe(
      '/sapucai-acessivel/icone-metro.png'
    )
    expect(arquivoDoIcone(iconeDoChip(trem))).toBe(
      '/sapucai-acessivel/icone-trem.png'
    )
    expect(getChips().querySelector('svg')).toBeNull()
  })

  it.each(['icone-metro.png', 'icone-trem.png'])(
    'o selo %s está em public/sapucai-acessivel e é um PNG (DEV-956)',
    arquivo => {
      const conteudo = readFileSync(
        path.join(process.cwd(), 'public', 'sapucai-acessivel', arquivo)
      )
      // Assinatura PNG: 89 50 4E 47 0D 0A 1A 0A.
      expect(conteudo.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    }
  )

  it('"De metrô: qual é o seu setor?" com o texto de apoio e os dois cards, PAR e depois ÍMPAR', () => {
    renderRoute()

    const regiao = screen.getByRole('region', {
      name: 'De metrô: qual é o seu setor?',
    })
    expect(
      within(regiao).getByText(
        'Veja o setor no seu ingresso e desça na estação certa. Use as linhas 1, 2 ou 4.'
      )
    ).toHaveClass('text-sm', 'leading-5', 'text-foreground')
    const cards = within(regiao).getAllByRole('article')
    expect(cards.map(card => card.getAttribute('data-setor'))).toEqual([
      'par',
      'impar',
    ])
  })

  it('card do setor PAR: setores pares em texto corrido, sem bolinhas (DEV-955), Praça Onze, Saída A · Linha 1 e a acessibilidade', () => {
    renderRoute()

    const card = getCard('Setor PAR')
    // A legenda e o botão do mapa (DEV-968) ficam fora da coluna de
    // informações; nela, os números seguem sem bolinhas (DEV-955).
    const informacoes = card.firstElementChild
    if (!(informacoes instanceof HTMLElement)) {
      throw new Error('card sem a coluna de informações')
    }
    expect(
      within(card).getByRole('heading', { level: 4, name: 'Setor PAR' })
    ).toHaveClass('uppercase', 'text-xs', 'font-medium')
    expect(
      within(informacoes).getByText('Setores 2, 4, 6, 8, 10 e 12')
    ).toHaveClass('text-base', 'text-sapucai-titulo')
    expect(within(informacoes).queryByRole('list')).not.toBeInTheDocument()
    expect(informacoes.querySelector('.rounded-full')).toBeNull()
    expect(within(card).getByText('Desça na estação')).toBeInTheDocument()
    expect(within(card).getByText('Praça Onze')).toHaveClass(
      'text-[22px]',
      'leading-7',
      'font-medium'
    )
    expect(within(card).getByText('Saída A · Linha 1')).toBeInTheDocument()
    expect(card).toHaveTextContent(
      'Acessibilidade da estação: elevador no acesso A e sinalização tátil.'
    )
    expect(card).toHaveClass('bg-sapucai-rosa/50', 'rounded-2xl', 'p-4')
  })

  it('card do setor ÍMPAR: setores ímpares em texto corrido, Central do Brasil, Saída A · Linhas 1 e 2 e a acessibilidade', () => {
    renderRoute()

    const card = getCard('Setor ÍMPAR')
    // A legenda e o botão do mapa (DEV-965) ficam fora da coluna de
    // informações; nela, os números seguem sem bolinhas (DEV-955).
    const informacoes = card.firstElementChild
    if (!(informacoes instanceof HTMLElement)) {
      throw new Error('card sem a coluna de informações')
    }
    expect(
      within(informacoes).getByText('Setores 1, 3, 5, 7, 9, 11 e 13')
    ).toBeInTheDocument()
    expect(within(informacoes).queryByRole('list')).not.toBeInTheDocument()
    expect(informacoes.querySelector('.rounded-full')).toBeNull()
    expect(within(card).getByText('Central do Brasil')).toBeInTheDocument()
    expect(within(card).getByText('Saída A · Linhas 1 e 2')).toBeInTheDocument()
    expect(card).toHaveTextContent(
      'Acessibilidade da estação: plataformas verticais no acesso A e no mezanino, e sinalização tátil.'
    )
    expect(card).toHaveClass('bg-sapucai-lilas/50')
  })

  it('cards empilhados em todas as larguras, 12px entre eles, para o ÍMPAR usar os 896px no desktop (DEV-965)', () => {
    renderRoute()

    const card = getCard('Setor PAR')
    const lista = card.closest('ul')
    expect(lista).toHaveClass('flex-col', 'gap-3')
    expect(lista).not.toHaveClass('md:flex-row')
    expect(card.parentElement).not.toHaveClass('md:flex-1')
    expect(card).toHaveClass('h-full')
  })

  it('depois dos cards de setor, "Acessibilidade nas estações do metrô" com o seletor e os 3 cards (DEV-897)', () => {
    renderRoute()

    const setores = screen.getByRole('region', {
      name: 'De metrô: qual é o seu setor?',
    })
    const estacoes = screen.getByRole('region', {
      name: 'Acessibilidade nas estações do metrô',
    })
    expect(setores.nextElementSibling).toBe(estacoes)
    expect(getRegiaoEtapa()).toContainElement(estacoes)
    expect(
      within(estacoes).getByRole('button', { name: 'Estação, Praça Onze' })
    ).toHaveAttribute('aria-haspopup', 'dialog')
    expect(
      within(estacoes)
        .getByRole('region', { name: 'Recursos de acessibilidade da estação' })
        .querySelectorAll('[aria-roledescription="card"]')
    ).toHaveLength(3)
  })

  it('a partir de 1200px, o conteúdo ocupa os 896px, sem o recuo de 16px', () => {
    renderRoute()

    expect(getRegiaoEtapa()).toHaveClass('px-4', 'min-[1200px]:px-0')
  })
})

describe('Sapucaí Acessível — mapa da rota no card "Setor ímpar" (DEV-965)', () => {
  const ALT_MAPA =
    'Mapa da rota preferencial de 1 km entre a saída A da Central do Brasil e a entrada acessível do Setor 1'

  function getCardImpar() {
    return getCard('Setor ÍMPAR')
  }

  function getMapa() {
    return within(getCardImpar()).getByRole('img', { name: ALT_MAPA })
  }

  function getLegenda() {
    return within(getCardImpar()).getByRole('list', { name: 'Legenda do mapa' })
  }

  it('mostra a frase da rota e, logo depois dela, o mapa metro-mapa-card@2x.png', () => {
    renderRoute()

    const frase = within(getCardImpar()).getByText(
      'Da estação até o Setor 1: siga a rota preferencial de 1 km, saindo do acesso A.'
    )
    expect(frase).toHaveClass('text-[13px]', 'leading-4.5')

    const mapa = getMapa()
    expect(arquivoDoIcone(mapa as HTMLImageElement)).toBe(
      '/sapucai-acessivel/mapa/metro-mapa-card@2x.png'
    )
    // A frase vem antes do mapa na ordem do documento.
    expect(
      frase.compareDocumentPosition(mapa) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('mapa na largura total do bloco, proporção fixa 1240:1440 e fundo #f4f4f4 enquanto carrega', () => {
    renderRoute()

    const mapa = getMapa()
    expect(mapa).toHaveAttribute('width', '1240')
    expect(mapa).toHaveAttribute('height', '1440')
    expect(mapa).toHaveClass('w-full', 'h-auto', 'block')
    const bloco = mapa.closest('a')?.parentElement
    expect(bloco).toHaveClass('relative', 'w-full', 'bg-sapucai-mapa')
  })

  it('o mapa inteiro é link para o mapa ampliado, com o nome "Ampliar o mapa da rota do lado ímpar"', () => {
    renderRoute()

    const link = within(getCardImpar()).getByRole('link', {
      name: 'Ampliar o mapa da rota do lado ímpar',
    })
    expect(link).toContainElement(getMapa())
    expect(link).toHaveAttribute(
      'href',
      '/sapucai-acessivel/mapa/metro-mapa-ampliado-mobile@2x.png'
    )
  })

  it('botão "Ampliar mapa" sobre o mapa, no canto inferior direito: 44px, #13335a, texto #f8fafc 14/500 e lupa', () => {
    renderRoute()

    const botao = within(getCardImpar()).getByRole('link', {
      name: 'Ampliar mapa',
    })
    expect(botao).toHaveAttribute(
      'href',
      '/sapucai-acessivel/mapa/metro-mapa-ampliado-mobile@2x.png'
    )
    expect(botao).toHaveClass(
      'absolute',
      'right-2',
      'bottom-2',
      'md:right-3',
      'md:bottom-3',
      'h-11',
      'rounded-full',
      'bg-sapucai-titulo',
      'text-sapucai-claro',
      'text-sm',
      'font-medium'
    )
    const lupa = botao.querySelector('svg')
    expect(lupa).toHaveAttribute('aria-hidden', 'true')
    // O botão fica dentro do bloco do mapa, por cima da imagem.
    expect(getMapa().closest('a')?.parentElement).toContainElement(botao)
  })

  it('legenda numa caixa branca abaixo do mapa (raio 12, padding 12×14, 16px de espaço) com os 3 itens', () => {
    renderRoute()

    const legenda = getLegenda()
    expect(legenda).toHaveClass(
      'bg-white',
      'rounded-xl',
      'px-3.5',
      'py-3',
      'gap-2.5'
    )
    // 16px entre o mapa e a legenda e, no mobile, 16px entre a frase da rota
    // e o mapa (12px do card mais 4px).
    expect(legenda.parentElement).toHaveClass(
      'flex-col',
      'gap-4',
      'mt-1',
      'md:mt-0'
    )
    expect(
      getMapa().compareDocumentPosition(legenda) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    const itens = within(legenda).getAllByRole('listitem')
    expect(itens.map(item => item.textContent)).toEqual([
      'Entrada e saída acessível',
      'Estação Central do Brasil, acesso A',
      'Rota preferencial · 1 km',
    ])

    const [acessivel, estacao, rota] = itens
    const menina = acessivel.querySelector('img')
    if (!menina) throw new Error('legenda sem a menina em cadeira de rodas')
    expect(arquivoDoIcone(menina)).toBe(
      '/sapucai-acessivel/mapa/menina-cadeira-de-rodas.png'
    )
    expect(menina).toHaveAttribute('alt', '')
    expect(menina.parentElement).toHaveClass(
      'size-7',
      'rounded-full',
      'border-sapucai-foco'
    )

    const selo = estacao.querySelector('img')
    if (!selo) throw new Error('legenda sem o selo do metrô')
    expect(arquivoDoIcone(selo)).toBe('/sapucai-acessivel/mapa/icone-metro.png')
    expect(selo).toHaveAttribute('alt', '')
    expect(selo).toHaveClass('size-7')

    const traco = rota.querySelector('.bg-sapucai-rota')
    expect(traco).toHaveClass('h-2', 'w-7')
    expect(traco?.parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('a partir de 768px, o card vira duas colunas: informações (mín. 260px) à esquerda e mapa à direita', () => {
    renderRoute()

    const card = getCardImpar()
    expect(card).toHaveClass(
      'md:grid',
      'md:grid-cols-[minmax(260px,2fr)_minmax(0,3fr)]',
      'md:gap-6',
      'md:items-start'
    )
    const [informacoes, colunaMapa] = Array.from(card.children)
    expect(informacoes).toContainElement(
      within(card).getByRole('heading', { level: 4, name: 'Setor ÍMPAR' })
    )
    expect(colunaMapa).toContainElement(getMapa())
    expect(colunaMapa).toContainElement(getLegenda())
  })

  it('sem texto de crédito do mapa', () => {
    renderRoute()

    expect(getCardImpar()).not.toHaveTextContent(/google|©|crédito|fonte/i)
  })

  it('pelo teclado, o Tab passa do mapa ao botão "Ampliar mapa"', async () => {
    const user = userEvent.setup()
    renderRoute()

    const mapa = within(getCardImpar()).getByRole('link', {
      name: 'Ampliar o mapa da rota do lado ímpar',
    })
    mapa.focus()
    await user.tab()
    expect(
      within(getCardImpar()).getByRole('link', { name: 'Ampliar mapa' })
    ).toHaveFocus()
  })
})

describe('Sapucaí Acessível — mapa da rota no card "Setor par" (DEV-968)', () => {
  const ALT_MAPA =
    'Mapa da rota preferencial de 287 m entre a saída A da Praça Onze e a entrada acessível do Setor 2'
  const HREF_AMPLIADO = '/sapucai-acessivel/mapa/metro-mapa-par-ampliado@2x.png'

  function getCardPar() {
    return getCard('Setor PAR')
  }

  function getMapa() {
    return within(getCardPar()).getByRole('img', { name: ALT_MAPA })
  }

  function getLegenda() {
    return within(getCardPar()).getByRole('list', { name: 'Legenda do mapa' })
  }

  it('mostra a frase da rota depois da acessibilidade e, logo depois dela, o mapa metro-mapa-par-card@2x.png', () => {
    renderRoute()

    const acessibilidade = within(getCardPar()).getByText(
      'Acessibilidade da estação:'
    )
    const frase = within(getCardPar()).getByText(
      'Da estação até o Setor 2: siga a rota preferencial de 287 m, saindo do acesso A.'
    )
    expect(frase).toHaveClass('text-[13px]', 'leading-4.5')
    expect(
      acessibilidade.compareDocumentPosition(frase) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    const mapa = getMapa()
    expect(arquivoDoIcone(mapa as HTMLImageElement)).toBe(
      '/sapucai-acessivel/mapa/metro-mapa-par-card@2x.png'
    )
    expect(
      frase.compareDocumentPosition(mapa) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('mapa na largura total do bloco, proporção fixa 1050:750 e fundo #f4f4f4 enquanto carrega', () => {
    renderRoute()

    const mapa = getMapa()
    expect(mapa).toHaveAttribute('width', '1050')
    expect(mapa).toHaveAttribute('height', '750')
    expect(mapa).toHaveClass('w-full', 'h-auto', 'block')
    const bloco = mapa.closest('a')?.parentElement
    expect(bloco).toHaveClass('relative', 'w-full', 'bg-sapucai-mapa')
  })

  it('o mapa inteiro é link para o mapa ampliado do par, com o nome "Ampliar o mapa da rota do lado par"', () => {
    renderRoute()

    const link = within(getCardPar()).getByRole('link', {
      name: 'Ampliar o mapa da rota do lado par',
    })
    expect(link).toContainElement(getMapa())
    expect(link).toHaveAttribute('href', HREF_AMPLIADO)
  })

  it('botão "Ampliar mapa" sobre o mapa, no mesmo padrão do ímpar', () => {
    renderRoute()

    const botao = within(getCardPar()).getByRole('link', {
      name: 'Ampliar mapa',
    })
    expect(botao).toHaveAttribute('href', HREF_AMPLIADO)
    const botaoImpar = within(getCard('Setor ÍMPAR')).getByRole('link', {
      name: 'Ampliar mapa',
    })
    expect(botao.className).toBe(botaoImpar.className)
    expect(botao).toHaveClass(
      'absolute',
      'right-2',
      'bottom-2',
      'h-11',
      'bg-sapucai-titulo',
      'text-sapucai-claro'
    )
    expect(botao.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(getMapa().closest('a')?.parentElement).toContainElement(botao)
  })

  it('legenda abaixo do mapa, com a estrutura do ímpar: entrada acessível, Praça Onze e rota de 287 m', () => {
    renderRoute()

    const legenda = getLegenda()
    const legendaImpar = within(getCard('Setor ÍMPAR')).getByRole('list', {
      name: 'Legenda do mapa',
    })
    expect(legenda.className).toBe(legendaImpar.className)
    expect(
      getMapa().compareDocumentPosition(legenda) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    const itens = within(legenda).getAllByRole('listitem')
    expect(itens.map(item => item.textContent)).toEqual([
      'Entrada e saída acessível',
      'Estação Praça Onze, acesso A',
      'Rota preferencial · 287 m',
    ])

    const [acessivel, estacao, rota] = itens
    const menina = acessivel.querySelector('img')
    if (!menina) throw new Error('legenda sem a menina em cadeira de rodas')
    expect(arquivoDoIcone(menina)).toBe(
      '/sapucai-acessivel/mapa/menina-cadeira-de-rodas.png'
    )
    expect(menina).toHaveAttribute('alt', '')

    const selo = estacao.querySelector('img')
    if (!selo) throw new Error('legenda sem o selo do metrô')
    expect(arquivoDoIcone(selo)).toBe('/sapucai-acessivel/mapa/icone-metro.png')
    expect(selo).toHaveAttribute('alt', '')

    expect(rota.querySelector('.bg-sapucai-rota')).toHaveClass('h-2', 'w-7')
  })

  it('a partir de 768px, o card vira duas colunas como o ímpar: informações (mín. 260px) à esquerda e mapa à direita', () => {
    renderRoute()

    const card = getCardPar()
    expect(card).toHaveClass(
      'md:grid',
      'md:grid-cols-[minmax(260px,2fr)_minmax(0,3fr)]',
      'md:gap-6',
      'md:items-start'
    )
    expect(
      card.className.replaceAll('bg-sapucai-rosa', 'bg-sapucai-lilas')
    ).toBe(getCard('Setor ÍMPAR').className)
    const [informacoes, colunaMapa] = Array.from(card.children)
    expect(informacoes).toContainElement(
      within(card).getByRole('heading', { level: 4, name: 'Setor PAR' })
    )
    expect(colunaMapa).toContainElement(getMapa())
    expect(colunaMapa).toContainElement(getLegenda())
  })

  it('sem texto de crédito do mapa', () => {
    renderRoute()

    expect(getCardPar()).not.toHaveTextContent(/google|©|crédito|fonte/i)
  })

  it('pelo teclado, o Tab passa do mapa ao botão "Ampliar mapa"', async () => {
    const user = userEvent.setup()
    renderRoute()

    const mapa = within(getCardPar()).getByRole('link', {
      name: 'Ampliar o mapa da rota do lado par',
    })
    mapa.focus()
    await user.tab()
    expect(
      within(getCardPar()).getByRole('link', { name: 'Ampliar mapa' })
    ).toHaveFocus()
  })
})

describe('Sapucaí Acessível — bloco "Barreiras identificadas no caminho" (DEV-969)', () => {
  const LADOS = [
    {
      lado: 'par',
      card: 'Setor PAR',
      apoio:
        'Levantamento da SMPD. Pontos que podem exigir atenção no trajeto de 287 m.',
      arquivo: '/sapucai-acessivel/mapa/metro-barreiras-par-card@2x.png',
      largura: '1250',
      altura: '800',
      alt: 'Mapa da rota preferencial de 287 m entre a saída A da Praça Onze e a entrada acessível do Setor 2, com 6 barreiras numeradas',
      rotuloLista: 'Barreiras do caminho, 6 no total',
      titulos: [
        'Ausência de sinalização informativa',
        'Piso irregular e obstruções',
        'Ausência de piso tátil',
        'Piso danificado e buracos',
        'Piso irregular',
        'Piso tátil inadequado',
      ],
      primeiroDetalhe:
        'Beco Pereira Pinto, nada indica a direção do Sambódromo.',
    },
    {
      lado: 'ímpar',
      card: 'Setor ÍMPAR',
      apoio:
        'Levantamento da SMPD. Pontos que podem exigir atenção no trajeto de 1 km.',
      arquivo: '/sapucai-acessivel/mapa/metro-barreiras-impar-card@2x.png',
      largura: '1290',
      altura: '1440',
      alt: 'Mapa da rota preferencial de 1 km entre a saída A da Central do Brasil e a entrada acessível do Setor 1, com 12 barreiras numeradas',
      rotuloLista: 'Barreiras do caminho, 12 no total',
      titulos: [
        'Obstrução e ausência de rota tátil',
        'Piso irregular',
        'Obstrução na rota tátil',
        'Rota tátil danificada',
        'Rota tátil danificada e obstrução',
        'Piso tátil interrompido',
        'Obstrução na rota tátil',
        'Sinalização insuficiente',
        'Piso danificado e buracos',
        'Inclinação excessiva',
        'Asfalto irregular',
        'Buracos na via',
      ],
      primeiroDetalhe:
        'Calçada da Praça Procópio Ferreira (ambulantes, piso irregular, sem piso tátil).',
    },
  ] as const

  function getBloco(card: string) {
    return within(getCard(card)).getByRole('region', {
      name: 'Barreiras identificadas no caminho',
    })
  }

  describe.each(LADOS)('card "Setor $lado"', ladoAtual => {
    const { card } = ladoAtual

    it('mostra o bloco abaixo da legenda do mapa, na coluna do mapa', () => {
      renderRoute()

      const cartao = getCard(card)
      const legenda = within(cartao).getByRole('list', {
        name: 'Legenda do mapa',
      })
      const bloco = getBloco(card)
      expect(
        legenda.compareDocumentPosition(bloco) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
      // No desktop, o card tem duas colunas: o bloco fica na do mapa, com a
      // legenda, 12px depois dela.
      const [informacoes, colunaMapa] = Array.from(cartao.children)
      expect(informacoes).not.toContainElement(bloco)
      expect(colunaMapa).toContainElement(legenda)
      expect(colunaMapa).toContainElement(bloco)
      expect(colunaMapa).toHaveClass('flex', 'flex-col', 'gap-3')
    })

    it('título 13/500 e apoio 13/400 #52525c com a distância do trajeto, 8px entre os itens', () => {
      renderRoute()

      const bloco = getBloco(card)
      expect(bloco).toHaveClass('flex', 'flex-col', 'gap-2')
      const titulo = within(bloco).getByRole('heading', {
        name: 'Barreiras identificadas no caminho',
      })
      expect(titulo).toHaveClass('font-medium', 'text-sapucai-texto')
      expect(titulo.parentElement).toHaveClass('text-[13px]', 'leading-4.5')
      const apoio = within(bloco).getByText(ladoAtual.apoio)
      expect(apoio).toHaveClass('text-sapucai-apoio')
      expect(apoio.parentElement).toBe(titulo.parentElement)
    })

    it('mapa com os pinos na proporção do arquivo, fundo #f4f4f4 enquanto carrega e alt com a quantidade', () => {
      renderRoute()

      const bloco = getBloco(card)
      const mapa = within(bloco).getByRole('img', { name: ladoAtual.alt })
      expect(arquivoDoIcone(mapa as HTMLImageElement)).toBe(ladoAtual.arquivo)
      expect(mapa).toHaveAttribute('width', ladoAtual.largura)
      expect(mapa).toHaveAttribute('height', ladoAtual.altura)
      expect(mapa).toHaveClass('block', 'w-full', 'h-auto')
      expect(mapa.parentElement).toHaveClass('w-full', 'bg-sapucai-mapa')
      // Depois do apoio e antes da lista.
      const apoio = within(bloco).getByText(ladoAtual.apoio)
      const lista = within(bloco).getByRole('list')
      expect(
        apoio.compareDocumentPosition(mapa) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
      expect(
        mapa.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    })

    it('o mapa de barreiras é informativo: sem link, sem botão e sem "Ampliar mapa"', () => {
      renderRoute()

      const bloco = getBloco(card)
      expect(within(bloco).queryAllByRole('link')).toHaveLength(0)
      expect(within(bloco).queryAllByRole('button')).toHaveLength(0)
      expect(bloco).not.toHaveTextContent('Ampliar')
      expect(bloco.querySelector('[tabindex]')).toBeNull()
    })

    it('lista semântica com o total no nome e uma linha por barreira, na ordem 1 a N', () => {
      renderRoute()

      const lista = within(getBloco(card)).getByRole('list', {
        name: ladoAtual.rotuloLista,
      })
      expect(lista).toHaveAttribute('role', 'list')
      expect(lista).toHaveClass('bg-white', 'rounded-xl', 'px-3.5', 'py-1')

      const itens = within(lista).getAllByRole('listitem')
      expect(itens).toHaveLength(ladoAtual.titulos.length)
      itens.forEach((item, indice) => {
        expect(item).toHaveAttribute('role', 'listitem')
        const selo = item.querySelector('[data-selo-barreira]')
        expect(selo).toHaveTextContent(String(indice + 1))
        expect(item).toHaveTextContent(ladoAtual.titulos[indice])
      })
      expect(itens[0]).toHaveTextContent(ladoAtual.primeiroDetalhe)
    })

    it('cada linha: selo de 24px #b3261e com número 13/700 branco, título 14/500, detalhe 13/400 e separador de 1px', () => {
      renderRoute()

      const lista = within(getBloco(card)).getByRole('list', {
        name: ladoAtual.rotuloLista,
      })
      const [primeiro, segundo] = within(lista).getAllByRole('listitem')
      for (const item of [primeiro, segundo]) {
        expect(item).toHaveClass(
          'flex',
          'gap-3',
          'py-3',
          'not-first:border-t',
          'border-sapucai-titulo/15'
        )
      }

      const selo = primeiro.querySelector('[data-selo-barreira]')
      expect(selo).toHaveClass(
        'size-6',
        'rounded-full',
        'bg-sapucai-barreira',
        'text-white',
        'text-[13px]',
        'font-bold'
      )
      const titulo = within(primeiro).getByText(ladoAtual.titulos[0])
      expect(titulo).toHaveClass(
        'text-sm',
        'leading-5',
        'font-medium',
        'text-sapucai-texto'
      )
      const detalhe = within(primeiro).getByText(ladoAtual.primeiroDetalhe)
      expect(detalhe).toHaveClass(
        'text-[13px]',
        'leading-4.5',
        'text-sapucai-apoio'
      )
    })

    it('sem fotos nem sugestões de melhoria do PDF: só o mapa de barreiras como imagem', () => {
      renderRoute()

      const bloco = getBloco(card)
      expect(within(bloco).getAllByRole('img')).toHaveLength(1)
      expect(bloco).not.toHaveTextContent(/sugest|melhoria|foto/i)
    })
  })

  it('o mesmo bloco nos dois cards, cada um com o seu lado', () => {
    renderRoute()

    expect(
      screen.getAllByRole('region', {
        name: 'Barreiras identificadas no caminho',
      })
    ).toHaveLength(2)
    expect(getBloco('Setor PAR')).not.toHaveTextContent('trajeto de 1 km')
    expect(getBloco('Setor ÍMPAR')).not.toHaveTextContent('trajeto de 287 m')
  })
})

describe('Sapucaí Acessível — navegação Anterior / Próxima de "Como chegar" (DEV-898)', () => {
  function getNavegacao() {
    return screen.getByRole('navigation', { name: 'Navegação entre etapas' })
  }

  it('fecha a página, logo depois da seção da etapa (Figma 167:1497)', () => {
    const { container } = renderRoute()

    const navegacao = getNavegacao()
    expect(getRegiaoEtapa().nextElementSibling).toBe(navegacao)
    expect(container.querySelector('main')?.lastElementChild).toBe(navegacao)
    // 16px acima (vão fixo da Homologação 3, DEV-942), 16px nas laterais até
    // 1199px e 64px abaixo.
    expect(navegacao).toHaveClass('pt-4', 'px-4', 'pb-16', 'min-[1200px]:px-0')
  })

  it('"Anterior" leva a Antes de ir', () => {
    renderRoute()

    const anterior = within(getNavegacao()).getByRole('link', {
      name: 'Anterior: Antes de ir',
    })
    expect(anterior.tagName).toBe('A')
    expect(anterior).toHaveAttribute('href', '/sapucai-acessivel/antes-de-ir')
    expect(anterior).not.toHaveAttribute('aria-disabled')
  })

  it('"Próxima" mostra Na Sapucaí, sem link enquanto a etapa não tem página', () => {
    renderRoute()

    const proxima = within(getNavegacao()).getByRole('link', {
      name: /^Próxima: Na Sapucaí/,
    })
    expect(within(proxima).getByText('Na Sapucaí')).toBeInTheDocument()
    expect(proxima.tagName).not.toBe('A')
    expect(proxima).not.toHaveAttribute('href')
    expect(proxima).not.toHaveAttribute('tabindex')
    expect(proxima).toHaveAttribute('aria-disabled', 'true')
  })

  it('pelo teclado, o Tab sai de "Anterior" sem parar na "Próxima" sem página', async () => {
    const user = userEvent.setup()
    renderRoute()

    const navegacao = getNavegacao()
    const anterior = within(navegacao).getByRole('link', {
      name: 'Anterior: Antes de ir',
    })
    anterior.focus()
    expect(anterior).toHaveFocus()
    await user.tab()
    expect(navegacao.contains(document.activeElement)).toBe(false)
  })
})
