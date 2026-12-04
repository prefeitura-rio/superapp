import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type RotaSetorMetro,
  SETORES_SAPUCAI_METRO,
} from '@/constants/sapucai-como-chegar'
import { MapaRotaSetor } from '../mapa-rota-setor'

/** O `src` do next/image traz o arquivo de `public/` codificado em `url=`. */
function arquivoDaImagem(imagem: HTMLElement) {
  const src = imagem.getAttribute('src') ?? ''
  return new URL(src, 'http://localhost').searchParams.get('url') ?? src
}

function rotaDoLado(id: 'par' | 'impar'): RotaSetorMetro {
  const rota = SETORES_SAPUCAI_METRO.find(setor => setor.id === id)?.rota
  if (!rota) throw new Error(`setor ${id} sem rota`)
  return rota
}

const LADOS = [
  {
    lado: 'ímpar',
    rota: rotaDoLado('impar'),
    titulo: 'Mapa da rota do lado ímpar',
    subtitulo: 'Saída A da Central do Brasil até o Setor 1 · 1 km',
    imagemMobile: '/sapucai-acessivel/mapa/metro-mapa-ampliado-mobile@2x.png',
    imagemDesktop: '/sapucai-acessivel/mapa/metro-mapa-ampliado-desktop@2x.png',
    legenda: [
      'Entrada e saída acessível',
      'Estação Central do Brasil, acesso A',
      'Rota preferencial · 1 km',
    ],
  },
  {
    lado: 'par',
    rota: rotaDoLado('par'),
    titulo: 'Mapa da rota do lado par',
    subtitulo: 'Saída A da Praça Onze até o Setor 2 · 287 m',
    imagemMobile: '/sapucai-acessivel/mapa/metro-mapa-par-ampliado@2x.png',
    imagemDesktop: '/sapucai-acessivel/mapa/metro-mapa-par-ampliado@2x.png',
    legenda: [
      'Entrada e saída acessível',
      'Estação Praça Onze, acesso A',
      'Rota preferencial · 287 m',
    ],
  },
] as const

// jsdom não faz layout: a área do mapa mede o que o teste disser.
let areaMapa = { largura: 390, altura: 788 }
const descritores = {
  clientWidth: Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'clientWidth'
  ),
  clientHeight: Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'clientHeight'
  ),
}

function simularDesktop(desktop: boolean) {
  vi.mocked(window.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: desktop && query === '(min-width: 768px)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }) as MediaQueryList
  )
}

beforeEach(() => {
  areaMapa = { largura: 390, altura: 788 }
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-area-mapa') ? areaMapa.largura : 0
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-area-mapa') ? areaMapa.altura : 0
    },
  })
  simularDesktop(false)
})

afterEach(() => {
  for (const [nome, descritor] of Object.entries(descritores)) {
    if (descritor) Object.defineProperty(HTMLElement.prototype, nome, descritor)
  }
})

function getJanela() {
  return screen.getByRole('dialog')
}

function getMapaAmpliado(alt: string) {
  return within(getJanela()).getByRole('img', { name: alt })
}

function escala(imagem: HTMLElement) {
  return Number(imagem.getAttribute('data-escala'))
}

function transformacao(imagem: HTMLElement) {
  return imagem.style.transform
}

function posicao(imagem: HTMLElement) {
  const [, x, y] =
    /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(imagem.style.transform) ?? []
  return { x: Number(x), y: Number(y) }
}

describe.each(LADOS)(
  'Sapucaí Acessível — mapa ampliado do lado $lado (DEV-966)',
  ({ rota, titulo, subtitulo, imagemMobile, imagemDesktop, legenda }) => {
    async function abrirPeloBotao() {
      const user = userEvent.setup()
      render(<MapaRotaSetor rota={rota} />)
      await user.click(screen.getByRole('link', { name: 'Ampliar mapa' }))
      return user
    }

    it('fechado, não há janela; o botão "Ampliar mapa" abre o mapa ampliado', async () => {
      const user = userEvent.setup()
      render(<MapaRotaSetor rota={rota} />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      const botao = screen.getByRole('link', { name: 'Ampliar mapa' })
      expect(botao).toHaveAttribute('aria-haspopup', 'dialog')
      // Sem JavaScript, o link continua levando à imagem ampliada.
      expect(botao).toHaveAttribute('href', imagemMobile)
      await user.click(botao)

      expect(screen.getByRole('dialog', { name: titulo })).toBeInTheDocument()
    })

    it('o toque no mapa do card também abre o mapa ampliado', async () => {
      const user = userEvent.setup()
      render(<MapaRotaSetor rota={rota} />)

      await user.click(screen.getByRole('link', { name: rota.rotuloLinkMapa }))

      expect(screen.getByRole('dialog', { name: titulo })).toBeInTheDocument()
    })

    it('cabeçalho com título e subtítulo do lado e o X "Fechar mapa" de 44px', async () => {
      await abrirPeloBotao()

      const janela = getJanela()
      const tituloEl = within(janela).getByRole('heading', { name: titulo })
      expect(tituloEl).toHaveClass(
        'text-base',
        'font-bold',
        'text-sapucai-titulo'
      )
      expect(within(janela).getByText(subtitulo)).toBeInTheDocument()
      expect(janela).toHaveAccessibleDescription(subtitulo)

      const cabecalho = tituloEl.closest('header')
      expect(cabecalho).toHaveClass('h-14', 'md:h-18')
      const fechar = within(janela).getByRole('button', { name: 'Fechar mapa' })
      expect(cabecalho).toContainElement(fechar)
      expect(fechar).toHaveClass('size-11')
    })

    it('no celular: tela cheia, a imagem ampliada do mobile na largura da tela (390)', async () => {
      await abrirPeloBotao()

      const janela = getJanela()
      expect(janela).toHaveClass('fixed', 'inset-0')
      const mapa = getMapaAmpliado(rota.alt)
      expect(arquivoDaImagem(mapa)).toBe(imagemMobile)
      expect(mapa.style.width).toBe('390px')
      expect(escala(mapa)).toBe(1)
    })

    it('no desktop: janela 1136×740 sobre #0c1a2c, mapa de 840×644 com cantos de 20 e painel de 224 com a legenda', async () => {
      simularDesktop(true)
      areaMapa = { largura: 840, altura: 644 }
      await abrirPeloBotao()

      const janela = getJanela()
      expect(janela).toHaveClass('md:w-284', 'md:h-185', 'md:rounded-3xl')
      const fundo = janela.previousElementSibling
      expect(fundo).toHaveClass('bg-sapucai-janela')

      const mapa = getMapaAmpliado(rota.alt)
      expect(arquivoDaImagem(mapa)).toBe(imagemDesktop)
      expect(mapa.style.width).toBe('840px')
      const areaVisivel = mapa.closest('[data-area-mapa]')?.parentElement
      expect(areaVisivel).toHaveClass('md:rounded-[20px]', 'flex-1')

      const painel = within(janela).getByRole('complementary', {
        name: 'Legenda',
      })
      expect(painel).toHaveClass('w-56', 'hidden', 'md:flex')
      const lista = within(painel).getByRole('list', {
        name: 'Legenda do mapa',
      })
      expect(
        within(lista)
          .getAllByRole('listitem')
          .map(item => item.textContent)
      ).toEqual(legenda)
    })

    it('janela e fundo ficam acima do aviso de cookies (z-51), que cobriria os controles (DEV-967)', async () => {
      await abrirPeloBotao()

      const janela = getJanela()
      expect(janela).toHaveClass('z-60')
      expect(janela).not.toHaveClass('z-50')
      const fundo = janela.previousElementSibling
      expect(fundo).toHaveClass('bg-sapucai-janela', 'z-60')
      expect(fundo).not.toHaveClass('z-50')
    })

    it('o botão "Legenda" abre a folha inferior com os 3 itens e a fecha', async () => {
      const user = await abrirPeloBotao()

      const botao = within(getJanela()).getByRole('button', { name: 'Legenda' })
      expect(botao).toHaveClass('md:hidden')
      expect(botao).toHaveAttribute('aria-expanded', 'false')
      expect(botao).not.toHaveAttribute('aria-controls')
      await user.click(botao)
      expect(botao).toHaveAttribute('aria-expanded', 'true')

      const folha = within(getJanela()).getByRole('region', { name: 'Legenda' })
      expect(folha).toHaveClass(
        'absolute',
        'bottom-0',
        'rounded-t-2xl',
        'md:hidden'
      )
      expect(botao).toHaveAttribute('aria-controls', folha.id)
      const itens = within(folha).getAllByRole('listitem')
      expect(itens.map(item => item.textContent)).toEqual(legenda)
      expect(
        arquivoDaImagem(
          within(itens[1]).getByRole('presentation', { hidden: true })
        )
      ).toBe('/sapucai-acessivel/mapa/icone-metro.png')

      await user.click(
        within(folha).getByRole('button', { name: 'Fechar legenda' })
      )
      expect(
        within(getJanela()).queryByRole('region', { name: 'Legenda' })
      ).not.toBeInTheDocument()
      expect(botao).toHaveFocus()
    })

    it('+ aproxima 1,6× até 5× e − afasta até 1×, com os botões de 48px', async () => {
      const user = await abrirPeloBotao()

      const janela = getJanela()
      const controles = within(janela).getByRole('group', {
        name: 'Controles do mapa',
      })
      const aproximar = within(controles).getByRole('button', {
        name: 'Aproximar',
      })
      const afastar = within(controles).getByRole('button', { name: 'Afastar' })
      const centralizar = within(controles).getByRole('button', {
        name: 'Voltar ao enquadramento da rota',
      })
      for (const botao of [aproximar, afastar, centralizar]) {
        expect(botao).toHaveClass('size-12')
      }
      const mapa = () => getMapaAmpliado(rota.alt)

      expect(afastar).toBeDisabled()
      await user.click(aproximar)
      expect(escala(mapa())).toBe(1.6)
      await user.click(aproximar)
      await user.click(aproximar)
      await user.click(aproximar)
      expect(escala(mapa())).toBe(5)
      expect(aproximar).toBeDisabled()

      await user.click(afastar)
      expect(escala(mapa())).toBe(3.125)
      for (let i = 0; i < 4; i++) {
        if (!afastar.hasAttribute('disabled')) await user.click(afastar)
      }
      expect(escala(mapa())).toBe(1)
      expect(afastar).toBeDisabled()
    })

    it('arrastar move o mapa; centralizar volta ao enquadramento', async () => {
      const user = await abrirPeloBotao()

      const mapa = () => getMapaAmpliado(rota.alt)
      const enquadramento = transformacao(mapa())
      await user.click(
        within(getJanela()).getByRole('button', { name: 'Aproximar' })
      )
      const aproximado = transformacao(mapa())

      const area = mapa().closest('[data-area-mapa]')
      if (!area) throw new Error('mapa fora da área arrastável')
      expect(area).toHaveClass('touch-none', 'cursor-grab')
      fireEvent.pointerDown(area, {
        pointerId: 1,
        button: 0,
        clientX: 200,
        clientY: 300,
      })
      fireEvent.pointerMove(area, { pointerId: 1, clientX: 160, clientY: 340 })
      fireEvent.pointerUp(area, { pointerId: 1, clientX: 160, clientY: 340 })
      expect(transformacao(mapa())).not.toBe(aproximado)
      expect(escala(mapa())).toBe(1.6)

      // Depois de soltar, mexer o ponteiro não arrasta mais.
      const solto = transformacao(mapa())
      fireEvent.pointerMove(area, { pointerId: 1, clientX: 0, clientY: 0 })
      expect(transformacao(mapa())).toBe(solto)

      await user.click(
        within(getJanela()).getByRole('button', {
          name: 'Voltar ao enquadramento da rota',
        })
      )
      expect(transformacao(mapa())).toBe(enquadramento)
      expect(escala(mapa())).toBe(1)
    })

    it('pelo teclado (DEV-967): a área do mapa recebe foco visível, as setas movem e + e − aproximam e afastam', async () => {
      const user = await abrirPeloBotao()

      const janela = getJanela()
      const area = within(janela).getByRole('region', { name: 'Área do mapa' })
      expect(area).toHaveAttribute('tabindex', '0')
      expect(area).toHaveAccessibleDescription(
        'Use as setas do teclado para mover o mapa e as teclas + e − para aproximar e afastar.'
      )
      expect(area).toHaveClass(
        'focus-visible:outline-2',
        'focus-visible:outline-sapucai-foco'
      )
      expect(area).toContainElement(getMapaAmpliado(rota.alt))

      // A partir do X "Fechar mapa", o primeiro Tab chega à área do mapa.
      expect(
        within(janela).getByRole('button', { name: 'Fechar mapa' })
      ).toHaveFocus()
      await user.tab()
      expect(area).toHaveFocus()

      const mapa = () => getMapaAmpliado(rota.alt)
      const enquadramento = posicao(mapa())
      await user.keyboard('+')
      expect(escala(mapa())).toBe(1.6)
      const aproximado = posicao(mapa())

      // As setas mostram o que está naquela direção: o mapa anda ao contrário.
      await user.keyboard('{ArrowRight}')
      expect(posicao(mapa()).x).toBeCloseTo(aproximado.x - 48)
      await user.keyboard('{ArrowLeft}')
      expect(posicao(mapa()).x).toBeCloseTo(aproximado.x)
      await user.keyboard('{ArrowDown}')
      expect(posicao(mapa()).y).toBeCloseTo(aproximado.y - 48)
      await user.keyboard('{ArrowUp}')
      expect(posicao(mapa()).y).toBeCloseTo(aproximado.y)

      await user.keyboard('-')
      expect(escala(mapa())).toBe(1)
      expect(posicao(mapa()).x).toBeCloseTo(enquadramento.x)
      expect(posicao(mapa()).y).toBeCloseTo(enquadramento.y)
      // Outras teclas não mexem no mapa nem fecham a janela.
      const antes = transformacao(mapa())
      await user.keyboard('a')
      expect(transformacao(mapa())).toBe(antes)
      expect(getJanela()).toBeInTheDocument()
    })

    it('X fecha, devolve o foco a quem abriu e, ao reabrir, o mapa volta ao enquadramento', async () => {
      const user = userEvent.setup()
      render(<MapaRotaSetor rota={rota} />)
      const botaoAmpliar = screen.getByRole('link', { name: 'Ampliar mapa' })
      const linkMapa = screen.getByRole('link', { name: rota.rotuloLinkMapa })
      await user.click(botaoAmpliar)

      const enquadramento = transformacao(getMapaAmpliado(rota.alt))
      await user.click(
        within(getJanela()).getByRole('button', { name: 'Aproximar' })
      )
      await user.click(
        within(getJanela()).getByRole('button', { name: 'Fechar mapa' })
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(botaoAmpliar).toHaveFocus()

      await user.click(linkMapa)
      const mapa = getMapaAmpliado(rota.alt)
      expect(escala(mapa)).toBe(1)
      expect(transformacao(mapa)).toBe(enquadramento)
    })

    it('Esc também fecha o mapa ampliado', async () => {
      const user = await abrirPeloBotao()

      await user.keyboard('{Escape}')

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  }
)
