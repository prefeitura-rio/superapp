import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SapucaiAcessivelLayout from '../../layout'
import SapucaiComoChegarPage from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

/**
 * QA de acessibilidade dos mapas e das barreiras do metrô, par e ímpar
 * (DEV-967, PREF-811): o que vale para todos os blocos das subtarefas
 * anteriores ao mesmo tempo (alvos, foco, contraste, crédito, rede e GA).
 */

const LADOS = [
  {
    lado: 'par',
    card: 'Setor PAR',
    rotuloLinkMapa: 'Ampliar o mapa da rota do lado par',
    totalBarreiras: 6,
  },
  {
    lado: 'ímpar',
    card: 'Setor ÍMPAR',
    rotuloLinkMapa: 'Ampliar o mapa da rota do lado ímpar',
    totalBarreiras: 12,
  },
] as const

function renderRoute() {
  return render(
    <SapucaiAcessivelLayout>
      <SapucaiComoChegarPage />
    </SapucaiAcessivelLayout>
  )
}

function getCard(nome: string) {
  return screen.getByRole('article', { name: nome })
}

/** Classes que garantem 44px ou mais de alvo (altura ou lado). */
const ALVO_44 = ['h-11', 'size-11', 'h-12', 'size-12']

function temAlvoDe44(elemento: HTMLElement) {
  return ALVO_44.some(classe => elemento.classList.contains(classe))
}

function temFocoVisivel(elemento: HTMLElement) {
  return (
    elemento.classList.contains('focus-visible:outline-2') &&
    elemento.classList.contains('focus-visible:outline-sapucai-foco')
  )
}

describe.each(LADOS)(
  'Sapucaí Acessível — acessibilidade do card "$card" (DEV-967)',
  ({ card, rotuloLinkMapa, totalBarreiras }) => {
    it('cada mapa tem texto alternativo; o de barreiras diz quantas são', () => {
      renderRoute()

      const imagens = within(getCard(card)).getAllByRole('img')
      for (const imagem of imagens) {
        expect(imagem.getAttribute('alt')?.trim()).toBeTruthy()
      }
      expect(
        within(getCard(card)).getByRole('img', {
          name: new RegExp(`com ${totalBarreiras} barreiras numeradas$`),
        })
      ).toBeInTheDocument()
    })

    it('mapa e "Ampliar mapa" com nome, foco visível e alvo de 44px; nada mais recebe o toque', () => {
      renderRoute()

      const links = within(getCard(card)).getAllByRole('link')
      expect(
        links.map(link => link.getAttribute('aria-label') ?? link.textContent)
      ).toEqual([rotuloLinkMapa, 'Ampliar mapa'])
      for (const link of links) {
        expect(temFocoVisivel(link)).toBe(true)
      }
      // O link do mapa é a imagem inteira; o botão "Ampliar mapa" tem 44px.
      expect(temAlvoDe44(links[1])).toBe(true)
      expect(within(getCard(card)).queryAllByRole('button')).toEqual([])
    })

    it('lista de barreiras com o total no nome e selo numerado de 1 a N, sem depender só da cor', () => {
      renderRoute()

      const lista = within(getCard(card)).getByRole('list', {
        name: `Barreiras do caminho, ${totalBarreiras} no total`,
      })
      expect(lista).toHaveAttribute('role', 'list')
      const itens = within(lista).getAllByRole('listitem')
      expect(itens).toHaveLength(totalBarreiras)
      expect(
        itens.map(item =>
          item.querySelector('[data-selo-barreira]')?.textContent?.trim()
        )
      ).toEqual(Array.from({ length: totalBarreiras }, (_, i) => `${i + 1}`))
      for (const item of itens) {
        expect(item).toHaveAttribute('role', 'listitem')
        // Além do selo vermelho, cada barreira tem título e detalhe escritos.
        expect(item.textContent?.length).toBeGreaterThan(5)
      }
    })

    it('no mapa ampliado, todos os controles têm nome, foco visível e alvo de 44px ou mais', async () => {
      const user = userEvent.setup()
      renderRoute()

      await user.click(
        within(getCard(card)).getByRole('link', { name: 'Ampliar mapa' })
      )
      const janela = screen.getByRole('dialog')
      await user.click(within(janela).getByRole('button', { name: 'Legenda' }))

      const botoes = within(janela).getAllByRole('button')
      expect(
        botoes.map(
          botao => botao.getAttribute('aria-label') ?? botao.textContent
        )
      ).toEqual([
        'Fechar mapa',
        'Aproximar',
        'Afastar',
        'Voltar ao enquadramento da rota',
        'Legenda',
        'Fechar legenda',
      ])
      for (const botao of botoes) {
        expect(temFocoVisivel(botao)).toBe(true)
        expect(temAlvoDe44(botao)).toBe(true)
      }
      const area = within(janela).getByRole('region', { name: 'Área do mapa' })
      expect(temFocoVisivel(area)).toBe(true)
    })
  }
)

describe('Sapucaí Acessível — mapas do metrô sem crédito, sem backend e sem GA (DEV-967)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('nenhuma tela mostra crédito do mapa, nem no card nem no ampliado', async () => {
    const user = userEvent.setup()
    renderRoute()

    for (const { card } of LADOS) {
      await user.click(
        within(getCard(card)).getByRole('link', { name: 'Ampliar mapa' })
      )
      await user.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Legenda',
        })
      )
      expect(document.body.textContent).not.toMatch(/google|©|mapa: dados/i)
      await user.keyboard('{Escape}')
    }
    expect(document.body.textContent).not.toMatch(/google|©|mapa: dados/i)
  })

  it('abrir, mover e fechar os mapas não chama a rede', async () => {
    const fetchEspiao = vi.fn()
    vi.stubGlobal('fetch', fetchEspiao)
    const user = userEvent.setup()
    renderRoute()

    for (const { card } of LADOS) {
      await user.click(
        within(getCard(card)).getByRole('link', { name: 'Ampliar mapa' })
      )
      const janela = screen.getByRole('dialog')
      await user.click(
        within(janela).getByRole('button', { name: 'Aproximar' })
      )
      within(janela).getByRole('region', { name: 'Área do mapa' }).focus()
      await user.keyboard('{ArrowRight}')
      await user.click(
        within(janela).getByRole('button', { name: 'Fechar mapa' })
      )
    }
    expect(fetchEspiao).not.toHaveBeenCalled()
  })

  it('o código dos mapas e das barreiras não usa cliente de API nem GA', () => {
    const raiz = process.cwd()
    const pasta = path.join(
      raiz,
      'src/app/(app)/(logged-in-out)/sapucai-acessivel/como-chegar/components'
    )
    const arquivos = [
      ...readdirSync(pasta)
        .map(nome => path.join(pasta, nome))
        .filter(arquivo => statSync(arquivo).isFile()),
      path.join(raiz, 'src/constants/sapucai-mapas-metro.ts'),
      path.join(raiz, 'src/constants/sapucai-barreiras-metro.ts'),
    ]
    expect(arquivos.length).toBeGreaterThan(5)
    for (const arquivo of arquivos) {
      const codigo = readFileSync(arquivo, 'utf8')
      expect(codigo, arquivo).not.toMatch(
        /\bfetch\(|@\/http|useQuery|sendGAEvent|gtag|dataLayer|@next\/third-parties/
      )
    }
  })
})

/** Cor `#rrggbb` de um token `--color-sapucai-*` do `globals.css`. */
function corDoToken(css: string, nome: string): string {
  const achado = new RegExp(
    `--color-sapucai-${nome}:\\s*(#[0-9a-f]{6})`,
    'i'
  ).exec(css)
  if (!achado) throw new Error(`token --color-sapucai-${nome} sem cor #rrggbb`)
  return achado[1]
}

function canais(hex: string): [number, number, number] {
  const valor = Number.parseInt(hex.slice(1), 16)
  return [(valor >> 16) & 255, (valor >> 8) & 255, valor & 255]
}

/** A cor a 50% sobre o branco, como `bg-sapucai-rosa/50` no card. */
function metadeSobreBranco(hex: string): string {
  return `#${canais(hex)
    .map(canal =>
      Math.round((canal + 255) / 2)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

/** Razão de contraste da WCAG 2.x entre duas cores `#rrggbb`. */
function contraste(a: string, b: string): number {
  const luminancia = (hex: string) => {
    const [r, g, bl] = canais(hex).map(canal => {
      const c = canal / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (claro + 0.05) / (escuro + 0.05)
}

describe('Sapucaí Acessível — contraste AA dos mapas e das barreiras (DEV-967)', () => {
  const css = readFileSync(
    path.join(process.cwd(), 'src/app/globals.css'),
    'utf8'
  )
  const cor = (nome: string) => corDoToken(css, nome)
  const BRANCO = '#ffffff'
  const fundosDoCard = [
    metadeSobreBranco(cor('rosa')),
    metadeSobreBranco(cor('lilas')),
    cor('rosa'),
    cor('lilas'),
  ]

  it('a conta segue a WCAG: preto no branco é 21:1 e a mesma cor é 1:1', () => {
    expect(contraste('#000000', BRANCO)).toBeCloseTo(21)
    expect(contraste(cor('titulo'), cor('titulo'))).toBe(1)
    expect(contraste('#777777', BRANCO)).toBeLessThan(4.5)
  })

  it.each([
    [
      'texto da legenda e das barreiras no branco',
      () => cor('texto'),
      () => BRANCO,
    ],
    [
      'detalhe da barreira (#52525c) no branco',
      () => cor('apoio'),
      () => BRANCO,
    ],
    ['número branco no selo da barreira', () => BRANCO, () => cor('barreira')],
    [
      '"Ampliar mapa" e "Legenda" (#f8fafc no #13335a)',
      () => cor('claro'),
      () => cor('titulo'),
    ],
    [
      'título e subtítulo do mapa ampliado no branco',
      () => cor('titulo'),
      () => BRANCO,
    ],
  ])('texto: %s tem 4,5:1 ou mais', (_nome, frente, fundo) => {
    expect(contraste(frente(), fundo())).toBeGreaterThanOrEqual(4.5)
  })

  it.each(fundosDoCard)(
    'texto do bloco de barreiras no fundo do card %s tem 4,5:1 ou mais',
    fundo => {
      for (const texto of [cor('texto'), cor('apoio'), cor('titulo')]) {
        expect(contraste(texto, fundo)).toBeGreaterThanOrEqual(4.5)
      }
    }
  )

  it.each([
    ['contorno do foco no branco', () => cor('foco'), () => BRANCO],
    [
      'contorno do foco no fundo cinza do mapa',
      () => cor('foco'),
      () => cor('mapa'),
    ],
    ['ícones dos controles no branco', () => cor('titulo'), () => BRANCO],
    [
      'X do mapa ampliado no fundo cinza',
      () => cor('titulo'),
      () => cor('mapa'),
    ],
    ['traço da rota na legenda', () => cor('rota'), () => BRANCO],
    ['selo da barreira no branco', () => cor('barreira'), () => BRANCO],
  ])('não texto: %s tem 3:1 ou mais', (_nome, frente, fundo) => {
    expect(contraste(frente(), fundo())).toBeGreaterThanOrEqual(3)
  })

  it.each(fundosDoCard)(
    'contorno do foco no fundo do card %s tem 3:1 ou mais',
    fundo => {
      expect(contraste(cor('foco'), fundo)).toBeGreaterThanOrEqual(3)
    }
  )
})
