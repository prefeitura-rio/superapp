import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SAPUCAI_ANTES_DE_IR } from '@/constants/sapucai-antes-de-ir'
import { AntesDeIrCarrossel } from '../antes-de-ir-carrossel'

const TOTAL = SAPUCAI_ANTES_DE_IR.cards.length
const reducedMotion = { current: false }
const scrollTo = vi.fn()

function carrossel() {
  return screen.getByRole('region', { name: 'Informações antes de ir' })
}

function faixa() {
  return screen.getByRole('group', {
    name: 'Cards. Use as setas para trocar de card',
  })
}

/** Os 6 cards, inclusive os escondidos do leitor de tela. */
function cards() {
  return Array.from(
    carrossel().querySelectorAll<HTMLElement>('[aria-roledescription="card"]')
  )
}

function card(posicao: number) {
  return cards()[posicao - 1]
}

/** Região invisível que anuncia o card ativo ao leitor de tela. */
function anuncio() {
  const regiao = carrossel().querySelector<HTMLElement>('[aria-live]')
  if (!regiao) throw new Error('carrossel sem região aria-live')
  return regiao
}

function esperaAtivo(posicao: number) {
  expect(anuncio()).toHaveTextContent(
    `${posicao} de ${TOTAL}: ${SAPUCAI_ANTES_DE_IR.cards[posicao - 1].titulo}`
  )
  expect(
    cards().filter(item => item.getAttribute('data-ativo') === 'true')
  ).toHaveLength(1)
  expect(card(posicao)).not.toHaveAttribute('inert')
  expect(card(posicao)).toHaveAttribute('aria-hidden', 'false')
  expect(card(posicao)).toHaveAttribute('data-ativo', 'true')
}

function definir(elemento: Element, valores: Record<string, number>) {
  for (const [nome, valor] of Object.entries(valores)) {
    Object.defineProperty(elemento, nome, {
      configurable: true,
      writable: true,
      value: valor,
    })
  }
}

/**
 * jsdom não tem layout: simula a faixa numa tela de `largura`px, com o recuo
 * do primeiro card, cards de 300px, 8px entre eles e as alturas dadas.
 */
function simularLayout(largura: number, recuo: number, alturas: number[]) {
  const elemento = faixa()
  definir(elemento, {
    clientWidth: largura,
    scrollWidth: recuo * 2 + TOTAL * 300 + (TOTAL - 1) * 8,
    scrollLeft: 0,
  })
  cards().forEach((item, index) => {
    definir(item, {
      offsetLeft: recuo + index * 308,
      offsetWidth: 300,
      offsetHeight: alturas[index],
    })
  })
}

function rolarAte(scrollLeft: number) {
  faixa().scrollLeft = scrollLeft
  fireEvent.scroll(faixa())
  act(() => vi.advanceTimersByTime(100))
}

function setupUser() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}

const ALTURAS = [300, 220, 200, 360, 520, 240]

describe('AntesDeIrCarrossel (DEV-894)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    reducedMotion.current = false
    scrollTo.mockReset()
    HTMLElement.prototype.scrollTo =
      scrollTo as typeof HTMLElement.prototype.scrollTo
    vi.mocked(window.matchMedia).mockImplementation(
      (query: string) =>
        ({
          matches:
            query === '(prefers-reduced-motion: reduce)' &&
            reducedMotion.current,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList
    )
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('renderização', () => {
    it('é um carrossel com o rótulo do Figma e os 6 cards na ordem', () => {
      render(<AntesDeIrCarrossel />)

      expect(carrossel()).toHaveAttribute('aria-roledescription', 'carrossel')
      expect(cards().map(item => item.getAttribute('aria-label'))).toEqual([
        '1 de 6: Horários',
        '2 de 6: O que levar para entrar',
        '3 de 6: Pode levar',
        '4 de 6: Não pode levar',
        '5 de 6: Se você tem deficiência',
        '6 de 6: Planeje sua visita',
      ])
      for (const item of cards()) {
        expect(item).toHaveAttribute('role', 'group')
        expect(item).toHaveClass('w-75', 'shrink-0', 'snap-start')
        expect(item).toHaveClass('rounded-2xl', 'bg-card', 'p-4', 'gap-3')
      }
    })

    it('a faixa rola na horizontal, encaixa por card, esconde a barra e não tem setas', () => {
      render(<AntesDeIrCarrossel />)

      expect(faixa()).toHaveAttribute('tabindex', '0')
      expect(faixa()).toHaveClass(
        'overflow-x-auto',
        'snap-x',
        'snap-mandatory',
        'scrollbar-hide',
        'gap-2',
        'items-start'
      )
      // Nenhum botão: sem setas de anterior/próximo e sem pontos.
      expect(screen.queryAllByRole('button', { hidden: true })).toHaveLength(0)
    })

    it('cada card tem ícone decorativo e título em h3', () => {
      render(<AntesDeIrCarrossel />)

      cards().forEach((item, index) => {
        const titulo = within(item).getByRole('heading', {
          level: 3,
          hidden: true,
        })
        expect(titulo).toHaveTextContent(
          SAPUCAI_ANTES_DE_IR.cards[index].titulo
        )
        expect(titulo).toHaveClass('text-lg', 'leading-6', 'font-medium')
        const icone = item.querySelector('svg')
        expect(icone).toHaveAttribute('aria-hidden', 'true')
        expect(icone?.parentElement).toHaveClass(
          'size-10',
          'rounded-full',
          'bg-sapucai-chip'
        )
      })
    })

    it('Horários: os dois horários e as dicas em listas', () => {
      render(<AntesDeIrCarrossel />)

      const [horarios, dicas] = within(card(1)).getAllByRole('list', {
        hidden: true,
      })
      const boxes = within(horarios).getAllByRole('listitem', { hidden: true })
      expect(boxes.map(box => box.textContent)).toEqual([
        '19hOs portões abrem',
        '22hOs desfiles começam',
      ])
      expect(boxes[0]).toHaveClass('rounded-xl', 'border-terciary', 'p-3')
      expect(within(boxes[0]).getByText('19h')).toHaveClass(
        'text-[28px]',
        'leading-8',
        'text-sapucai-titulo'
      )
      expect(dicas.tagName).toBe('UL')
      expect(
        within(dicas).getAllByRole('listitem', { hidden: true })
      ).toHaveLength(3)
    })

    it('O que levar para entrar: lista numerada com "rótulo: texto"', () => {
      render(<AntesDeIrCarrossel />)

      expect(
        within(card(2)).getByText('Sem esses dois itens, você não entra.')
      ).toBeInTheDocument()
      const lista = within(card(2)).getByRole('list', { hidden: true })
      expect(lista.tagName).toBe('OL')
      const itens = within(lista).getAllByRole('listitem', { hidden: true })
      expect(itens).toHaveLength(2)
      expect(itens[0]).toHaveTextContent('1Documento oficial com foto')
      expect(itens[1]).toHaveTextContent(
        '2Seu ingresso: impresso, no app da Ticketmaster ou o PDF que chegou no e-mail do seu cadastro'
      )
      expect(within(itens[1]).getByText('Seu ingresso:')).toHaveClass(
        'font-medium'
      )
      // O número em círculo é visual; a ordem vem do <ol>.
      expect(within(itens[0]).getByText('1')).toHaveAttribute(
        'aria-hidden',
        'true'
      )
    })

    it('Pode levar e Não pode levar: listas e o aviso; o estado está no texto, não na cor', () => {
      render(<AntesDeIrCarrossel />)

      const pode = within(card(3)).getByRole('list', { hidden: true })
      expect(pode.tagName).toBe('UL')
      expect(
        within(pode).getAllByRole('listitem', { hidden: true })
      ).toHaveLength(3)

      const naoPode = within(card(4)).getByRole('list', { hidden: true })
      expect(
        within(naoPode).getAllByRole('listitem', { hidden: true })
      ).toHaveLength(7)
      expect(
        within(card(4)).getByText(/Menores de 16 anos só entram/)
      ).toHaveClass('text-foreground-light')

      expect(
        within(card(3)).getByRole('heading', { hidden: true })
      ).toHaveTextContent('Pode levar')
      expect(
        within(card(4)).getByRole('heading', { hidden: true })
      ).toHaveTextContent('Não pode levar')
    })

    it('Se você tem deficiência: 3 grupos de etiquetas, cada um em lista', () => {
      render(<AntesDeIrCarrossel />)

      const grupos = within(card(5)).getAllByRole('heading', {
        level: 4,
        hidden: true,
      })
      expect(grupos.map(grupo => grupo.textContent)).toEqual([
        'Para se identificar',
        'Para os sentidos',
        'Para o conforto',
      ])
      expect(grupos[0]).toHaveClass('uppercase')
      const listas = within(card(5)).getAllByRole('list', { hidden: true })
      expect(
        listas.map(
          lista =>
            within(lista).getAllByRole('listitem', { hidden: true }).length
        )
      ).toEqual([3, 4, 4])
      expect(within(listas[0]).getByText('Colar de girassol')).toHaveClass(
        'rounded-full',
        'bg-sapucai-chip'
      )
    })

    it('Planeje sua visita: itens "rótulo: texto", sem marcadores [DEFINIR]', () => {
      render(<AntesDeIrCarrossel />)

      const itens = within(
        within(card(6)).getByRole('list', { hidden: true })
      ).getAllByRole('listitem', { hidden: true })
      expect(itens.map(item => item.textContent)).toEqual([
        'Quanto tempo: de 6 a 7 horas por noite.',
        'Tempo: a Sapucaí é aberta. Veja a previsão e leve capa de chuva.',
        'Em volta: a região fica bem cheia. Siga as placas oficiais da Prefeitura e da LIESA.',
      ])
      expect(carrossel()).not.toHaveTextContent('DEFINIR')
    })

    it('sem indicador de progresso: nem pontos nem contador "1 de 6" visível (DEV-908)', () => {
      render(<AntesDeIrCarrossel />)

      expect(
        screen.queryByRole('button', { name: /mostrar card/i, hidden: true })
      ).not.toBeInTheDocument()
      expect(carrossel().querySelectorAll('button')).toHaveLength(0)
      // A faixa dos cards é o único elemento visível do carrossel; o card
      // ativo é anunciado só ao leitor de tela.
      const visiveis = Array.from(carrossel().children).filter(
        filho => !filho.classList.contains('sr-only')
      )
      expect(visiveis).toEqual([faixa()])
      expect(anuncio()).toHaveClass('sr-only')
      expect(anuncio()).toHaveAttribute('aria-live', 'polite')
      esperaAtivo(1)
    })

    it('nada do carrossel fica fixo ou flutuando na tela (DEV-908)', () => {
      render(<AntesDeIrCarrossel />)

      for (const elemento of [
        carrossel(),
        ...carrossel().querySelectorAll('*'),
      ]) {
        expect(elemento.getAttribute('class') ?? '').not.toMatch(
          /(^|\s|:)(fixed|sticky)(\s|$)/
        )
      }
    })

    it('só o card ativo fica acessível; os fora da vista ficam inert e aria-hidden', () => {
      render(<AntesDeIrCarrossel />)

      for (const item of cards().slice(1)) {
        expect(item).toHaveAttribute('inert')
        expect(item).toHaveAttribute('aria-hidden', 'true')
      }
      expect(
        screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)
      ).toEqual(['Horários'])
    })
  })

  describe('navegação', () => {
    it('com o foco na faixa (Tab), as setas, Home e End trocam de card', async () => {
      const user = setupUser()
      render(<AntesDeIrCarrossel />)

      await user.tab()
      expect(faixa()).toHaveFocus()

      await user.keyboard('{ArrowRight}')
      esperaAtivo(2)
      expect(card(1)).toHaveAttribute('inert')

      await user.keyboard('{ArrowRight}{ArrowRight}')
      esperaAtivo(4)

      await user.keyboard('{ArrowLeft}')
      esperaAtivo(3)

      await user.keyboard('{End}')
      esperaAtivo(6)
      await user.keyboard('{ArrowRight}')
      esperaAtivo(6)

      await user.keyboard('{Home}')
      esperaAtivo(1)
      await user.keyboard('{ArrowLeft}')
      esperaAtivo(1)
      expect(faixa()).toHaveFocus()
    })

    it('a faixa é a única parada de Tab do carrossel: sem pontos para focar', async () => {
      const user = setupUser()
      render(<AntesDeIrCarrossel />)

      await user.tab()
      expect(faixa()).toHaveFocus()
      await user.tab()
      expect(carrossel()).not.toContainElement(
        document.activeElement as HTMLElement
      )
    })

    it('trocar de card pelas setas rola até ele, com animação suave', () => {
      render(<AntesDeIrCarrossel />)
      simularLayout(360, 16, ALTURAS)

      fireEvent.keyDown(faixa(), { key: 'ArrowRight' })
      fireEvent.keyDown(faixa(), { key: 'ArrowRight' })
      esperaAtivo(3)
      expect(scrollTo).toHaveBeenLastCalledWith({
        left: 616,
        behavior: 'smooth',
      })
    })

    it('com movimento reduzido, a troca não anima', () => {
      reducedMotion.current = true
      render(<AntesDeIrCarrossel />)
      simularLayout(360, 16, ALTURAS)

      fireEvent.keyDown(faixa(), { key: 'ArrowRight' })
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 308, behavior: 'auto' })
      expect(faixa()).toHaveClass('motion-reduce:transition-none')
    })

    it('rolar a faixa (toque) atualiza o card ativo e o anúncio', () => {
      render(<AntesDeIrCarrossel />)
      simularLayout(360, 16, ALTURAS)

      rolarAte(300)
      esperaAtivo(2)
      expect(card(1)).toHaveAttribute('inert')

      rolarAte(1540)
      esperaAtivo(6)
    })

    it('arrastar com o mouse passa de card; toque fica com a rolagem nativa', () => {
      render(<AntesDeIrCarrossel />)

      fireEvent.pointerDown(faixa(), {
        pointerType: 'mouse',
        button: 0,
        clientX: 300,
      })
      fireEvent.pointerMove(faixa(), { pointerType: 'mouse', clientX: 250 })
      fireEvent.pointerMove(faixa(), { pointerType: 'mouse', clientX: 200 })
      expect(faixa()).toHaveClass('snap-none', 'cursor-grabbing')
      fireEvent.pointerUp(faixa(), { pointerType: 'mouse', clientX: 200 })
      esperaAtivo(2)
      expect(faixa()).toHaveClass('snap-x', 'snap-mandatory')

      fireEvent.pointerDown(faixa(), {
        pointerType: 'mouse',
        button: 0,
        clientX: 100,
      })
      fireEvent.pointerMove(faixa(), { pointerType: 'mouse', clientX: 200 })
      fireEvent.pointerUp(faixa(), { pointerType: 'mouse', clientX: 200 })
      esperaAtivo(1)

      fireEvent.pointerDown(faixa(), { pointerType: 'touch', clientX: 300 })
      fireEvent.pointerMove(faixa(), { pointerType: 'touch', clientX: 100 })
      fireEvent.pointerUp(faixa(), { pointerType: 'touch', clientX: 100 })
      esperaAtivo(1)
    })

    it('um clique no card, sem arrastar, não troca de card', () => {
      render(<AntesDeIrCarrossel />)

      fireEvent.pointerDown(faixa(), {
        pointerType: 'mouse',
        button: 0,
        clientX: 300,
      })
      fireEvent.pointerUp(faixa(), { pointerType: 'mouse', clientX: 301 })
      esperaAtivo(1)
      expect(scrollTo).not.toHaveBeenCalled()
    })
  })

  describe('altura e cards na vista', () => {
    it('em 360px a altura da faixa é a do card ativo e só ele fica na vista', () => {
      render(<AntesDeIrCarrossel />)
      simularLayout(360, 16, ALTURAS)

      rolarAte(0)
      expect(faixa()).toHaveStyle({ height: '300px' })
      expect(card(2)).toHaveAttribute('inert')

      rolarAte(308)
      esperaAtivo(2)
      expect(faixa()).toHaveStyle({ height: '220px' })

      rolarAte(1232)
      esperaAtivo(5)
      expect(faixa()).toHaveStyle({ height: '520px' })
    })

    it('em 1200px os 3 cards inteiros na vista ficam acessíveis e a faixa cabe o maior deles', () => {
      render(<AntesDeIrCarrossel />)
      simularLayout(1200, 152, ALTURAS)

      rolarAte(0)
      esperaAtivo(1)
      for (const posicao of [1, 2, 3]) {
        expect(card(posicao)).not.toHaveAttribute('inert')
      }
      for (const posicao of [4, 5, 6]) {
        expect(card(posicao)).toHaveAttribute('inert')
      }
      expect(faixa()).toHaveStyle({ height: '300px' })
    })

    it('em 1200px, no fim da faixa, o card escolhido pelo teclado continua ativo', () => {
      render(<AntesDeIrCarrossel />)
      simularLayout(1200, 152, ALTURAS)
      scrollTo.mockImplementation(({ left }: { left: number }) => {
        faixa().scrollLeft = left
        fireEvent.scroll(faixa())
      })

      fireEvent.keyDown(faixa(), { key: 'End' })
      // O fim da faixa (944px) fica logo depois do encaixe do card 4: 5 e 6 nunca chegam
      // ao início, mas ficam ativos quando escolhidos.
      expect(scrollTo).toHaveBeenLastCalledWith({
        left: 944,
        behavior: 'smooth',
      })
      act(() => vi.advanceTimersByTime(100))
      esperaAtivo(6)

      fireEvent.keyDown(faixa(), { key: 'ArrowLeft' })
      act(() => vi.advanceTimersByTime(100))
      esperaAtivo(5)
      expect(faixa()).toHaveStyle({ height: '520px' })

      rolarAte(944)
      esperaAtivo(5)
    })
  })
})
