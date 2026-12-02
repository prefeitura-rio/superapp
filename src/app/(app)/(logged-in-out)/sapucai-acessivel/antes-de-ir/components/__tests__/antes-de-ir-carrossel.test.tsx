import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SAPUCAI_ANTES_DE_IR_CABECALHO } from '@/constants/sapucai-acessivel'
import { SAPUCAI_ANTES_DE_IR } from '@/constants/sapucai-antes-de-ir'
import { AntesDeIrCarrossel } from '../antes-de-ir-carrossel'

const TOTAL = SAPUCAI_ANTES_DE_IR.cards.length
/** Cards inteiros na vista no desktop (Figma 167:2, 1200px). */
const NA_VISTA = 3

interface InstanciaFalsa {
  activeIndex: number
  isBeginning: boolean
  isEnd: boolean
  slideNext: () => void
  slidePrev: () => void
  /** Contêiner `.swiper` e os slides, como na instância real. */
  el: HTMLElement | null
  slides: HTMLElement[]
  slideTo: (indice: number) => void
  /** Como o Swiper com `watchOverflow` quando todos os cards cabem. */
  travar: () => void
  destravar: () => void
}

type EventoDoSwiper = (swiper: InstanciaFalsa) => void

interface PropsDoSwiper {
  children?: ReactNode
  className?: string
  slidesPerView?: number | 'auto'
  spaceBetween?: number
  pagination?: unknown
  speed?: number
  onSwiper?: EventoDoSwiper
  onSlideChange?: EventoDoSwiper
  onReachBeginning?: EventoDoSwiper
  onReachEnd?: EventoDoSwiper
  onFromEdge?: EventoDoSwiper
  onLock?: EventoDoSwiper
  onUnlock?: EventoDoSwiper
}

const swiper = vi.hoisted(() => ({
  props: null as PropsDoSwiper | null,
  instancia: null as InstanciaFalsa | null,
}))

/**
 * jsdom não tem layout, e o Swiper real sem medidas trava a faixa. O falso
 * guarda as props que o `SwiperWrapper` passa e anda como o Swiper com
 * `slidesPerView="auto"` e 3 cards e um pedaço na vista (medido em 1280px):
 * o slide ativo vai de 0 a 3, mas há um encaixe a mais, o do fim da faixa, que
 * só encosta a faixa no fim, sem `slideChange`, e emite `reachEnd`.
 */
vi.mock('swiper/react', async () => {
  const { Children, useEffect, useRef } = await import('react')
  function Swiper(props: PropsDoSwiper) {
    swiper.props = props
    const propsRef = useRef(props)
    propsRef.current = props
    const total = Children.count(props.children)
    const instanciaRef = useRef<InstanciaFalsa | null>(null)
    if (!instanciaRef.current) {
      const ultimoAtivo = Math.max(0, total - NA_VISTA)
      const ultimoEncaixe = ultimoAtivo + 1
      let encaixe = 0
      const instancia: InstanciaFalsa = {
        activeIndex: 0,
        isBeginning: true,
        isEnd: false,
        slideNext() {
          irPara(encaixe + 1)
        },
        slidePrev() {
          irPara(encaixe - 1)
        },
        el: null,
        slides: [],
        slideTo(indice: number) {
          irPara(indice)
        },
        travar() {
          encaixe = 0
          instancia.isBeginning = true
          instancia.isEnd = true
          propsRef.current.onLock?.(instancia)
        },
        destravar() {
          instancia.isEnd = encaixe === ultimoEncaixe
          propsRef.current.onUnlock?.(instancia)
        },
      }
      const irPara = (proximo: number) => {
        const eventos = propsRef.current
        const eraInicio = instancia.isBeginning
        const eraFim = instancia.isEnd
        encaixe = Math.min(Math.max(proximo, 0), ultimoEncaixe)
        instancia.isBeginning = encaixe === 0
        instancia.isEnd = encaixe === ultimoEncaixe
        if (instancia.isBeginning && !eraInicio)
          eventos.onReachBeginning?.(instancia)
        if (instancia.isEnd && !eraFim) eventos.onReachEnd?.(instancia)
        if (
          (eraInicio && !instancia.isBeginning) ||
          (eraFim && !instancia.isEnd)
        )
          eventos.onFromEdge?.(instancia)
        const ativo = Math.min(encaixe, ultimoAtivo)
        if (ativo !== instancia.activeIndex) {
          instancia.activeIndex = ativo
          eventos.onSlideChange?.(instancia)
        }
      }
      instanciaRef.current = instancia
      swiper.instancia = instancia
    }
    const elRef = useRef<HTMLDivElement | null>(null)
    useEffect(() => {
      const instancia = instanciaRef.current
      if (!instancia) return
      instancia.el = elRef.current
      instancia.slides = Array.from(
        elRef.current?.querySelectorAll<HTMLElement>('.swiper-slide') ?? []
      )
      propsRef.current.onSwiper?.(instancia)
    }, [])
    return (
      <div
        ref={elRef}
        className={`swiper ${props.className ?? ''}`}
        data-testid="swiper"
      >
        <div className="swiper-wrapper">{props.children}</div>
      </div>
    )
  }
  function SwiperSlide({ children }: { children?: ReactNode }) {
    return <div className="swiper-slide">{children}</div>
  }
  return { Swiper, SwiperSlide }
})
vi.mock('swiper/modules', () => ({ Pagination: {} }))
vi.mock('swiper/css', () => ({}))
vi.mock('swiper/css/pagination', () => ({}))

function carrossel() {
  return screen.getByRole('region', { name: 'Informações antes de ir' })
}

function cards() {
  return Array.from(
    carrossel().querySelectorAll<HTMLElement>('[aria-roledescription="card"]')
  )
}

function card(posicao: number) {
  return cards()[posicao - 1]
}

/** Região invisível que anuncia o card ativo ao leitor de tela (DEV-908). */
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
  ).toEqual([card(posicao)])
}

function cabecalho() {
  return screen.getByRole('region', {
    name: SAPUCAI_ANTES_DE_IR_CABECALHO.titulo,
  })
}

function apoio() {
  return within(cabecalho()).getByText(SAPUCAI_ANTES_DE_IR_CABECALHO.apoio)
}

function anterior() {
  return screen.getByRole('button', { name: 'Card anterior' })
}

function proximo() {
  return screen.getByRole('button', { name: 'Próximo card' })
}

/** Botões fora da faixa: só as setas, quando aparecem. */
function setasDoCarrossel() {
  return screen
    .queryAllByRole('button')
    .filter(botao => !carrossel().contains(botao))
}

function setas() {
  const grupo = anterior().parentElement
  if (!grupo) throw new Error('setas sem contêiner')
  return grupo
}

function iconeDa(seta: HTMLElement) {
  const icone = seta.querySelector('svg')
  if (!icone) throw new Error('seta sem ícone')
  return icone
}

function esperaHabilitada(seta: HTMLElement) {
  expect(seta).toHaveAttribute('aria-disabled', 'false')
  expect(iconeDa(seta)).toHaveClass('text-foreground')
  expect(iconeDa(seta)).not.toHaveClass('text-muted-foreground')
}

/** Desabilitada só por `aria-disabled`: continua focável (DEV-922). */
function esperaDesabilitada(seta: HTMLElement) {
  expect(seta).toHaveAttribute('aria-disabled', 'true')
  expect(seta).not.toHaveAttribute('disabled')
  expect(iconeDa(seta)).toHaveClass('text-muted-foreground')
  expect(iconeDa(seta)).not.toHaveClass('text-foreground')
}

describe('AntesDeIrCarrossel (DEV-894, DEV-910, DEV-922)', () => {
  describe('renderização', () => {
    it('é um carrossel com o rótulo do Figma e os 6 cards na ordem', () => {
      render(<AntesDeIrCarrossel />)

      expect(carrossel()).toHaveAttribute('aria-roledescription', 'carrossel')
      expect(cards().map(item => item.getAttribute('aria-label'))).toEqual([
        '1 de 6: Horários',
        '2 de 6: O que levar para entrar',
        // Homologação 3 (Figma 267:2, DEV-942): o card de deficiência é o 3º.
        '3 de 6: Se você tem deficiência',
        '4 de 6: Pode levar',
        '5 de 6: Não pode levar',
        '6 de 6: Planeje sua visita',
      ])
      for (const item of cards()) {
        expect(item).toHaveAttribute('role', 'group')
        expect(item).toHaveClass('w-75', 'rounded-2xl', 'bg-card', 'p-4')
        expect(item).toHaveClass('flex', 'flex-col', 'gap-3')
      }
    })

    it('todos os cards têm a mesma altura, no mínimo 330px, com o conteúdo no topo (DEV-942)', () => {
      render(<AntesDeIrCarrossel />)

      // O slide perde a altura de 100% do CSS do Swiper: a faixa (flex)
      // estica todos até o mais alto, e o card ocupa o slide inteiro.
      expect(screen.getByTestId('swiper')).toHaveClass(
        '[&_.swiper-slide]:h-auto!'
      )
      for (const item of cards()) {
        expect(item).toHaveClass('h-full', 'min-h-82.5', 'justify-start')
        expect(item.className).not.toMatch(
          /(^|\s)(justify-(center|between|end)|h-\[)/
        )
      }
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

      const pode = within(card(4)).getByRole('list', { hidden: true })
      expect(pode.tagName).toBe('UL')
      expect(
        within(pode).getAllByRole('listitem', { hidden: true })
      ).toHaveLength(3)

      const naoPode = within(card(5)).getByRole('list', { hidden: true })
      expect(
        within(naoPode).getAllByRole('listitem', { hidden: true })
      ).toHaveLength(7)
      expect(
        within(card(5)).getByText(/Menores de 16 anos só entram/)
      ).toHaveClass('text-foreground-light')

      expect(
        within(card(4)).getByRole('heading', { hidden: true })
      ).toHaveTextContent('Pode levar')
      expect(
        within(card(5)).getByRole('heading', { hidden: true })
      ).toHaveTextContent('Não pode levar')
    })

    it('Se você tem deficiência: 3 grupos de etiquetas, cada um em lista, com os mesmos chips', () => {
      render(<AntesDeIrCarrossel />)

      expect(
        within(card(3)).getByText(/Leve só o que ajuda no seu conforto/)
      ).toBeInTheDocument()
      const grupos = within(card(3)).getAllByRole('heading', {
        level: 4,
        hidden: true,
      })
      expect(grupos.map(grupo => grupo.textContent)).toEqual([
        'Para se identificar3',
        'Para os sentidos4',
        'Para o conforto4',
      ])
      expect(grupos[0]).toHaveClass(
        'text-[13px]',
        'leading-[18px]',
        'font-medium',
        'text-sapucai-titulo'
      )
      // Recolhidos, os chips continuam no DOM: nada some (DEV-942).
      const listas = within(card(3)).getAllByRole('list', { hidden: true })
      expect(
        listas.map(lista =>
          within(lista)
            .getAllByRole('listitem', { hidden: true })
            .map(item => item.textContent)
        )
      ).toEqual([
        [
          'Colar de girassol',
          'Colar de quebra-cabeça (autismo)',
          'Documento de pessoa com deficiência, com contato de família',
        ],
        [
          'Objeto que acalma',
          'Abafador de ruído',
          'Óculos escuros',
          'Prancha de comunicação no celular',
        ],
        [
          'Roupa e sapato confortáveis',
          'Mochila leve',
          'Água e lanche',
          'Capa de chuva ou leque',
        ],
      ])
      expect(within(listas[0]).getByText('Colar de girassol')).toHaveClass(
        'rounded-2xl',
        'bg-sapucai-chip',
        'text-xs'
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
  })

  describe('padrão do ui kit (SwiperWrapper)', () => {
    it('cada card é um slide do Swiper, com 300px, 8px entre eles e sem paginação', () => {
      render(<AntesDeIrCarrossel />)

      expect(swiper.props?.slidesPerView).toBe('auto')
      expect(swiper.props?.spaceBetween).toBe(8)
      expect(swiper.props?.pagination).toBe(false)
      // O CSS do Swiper fixa o slide em 100%; o card de 300px dita a largura.
      expect(screen.getByTestId('swiper')).toHaveClass(
        '[&_.swiper-slide]:w-auto!'
      )
      for (const item of cards()) {
        expect(item.parentElement).toHaveClass('swiper-slide')
      }
    })

    it('fica na largura do hero: 16px de margem até 1199px e os 896px a partir de 1200px, sem sangrar', () => {
      const { container } = render(<AntesDeIrCarrossel />)

      expect(carrossel()).toHaveClass('px-4', 'min-[1200px]:px-0', 'pt-4')
      // Nada mais escapa do container até a borda da tela.
      expect(container.innerHTML).not.toContain('50vw')
      // O corte dos cards é o do `.swiper` (overflow hidden do Swiper).
      expect(carrossel()).toContainElement(screen.getByTestId('swiper'))
    })

    it('sem as setas laterais do SwiperWrapper sobre os cards (DEV-922)', () => {
      render(<AntesDeIrCarrossel />)

      expect(setasDoCarrossel()).toEqual([anterior(), proximo()])
      expect(
        screen.queryByRole('button', { name: /slide/i })
      ).not.toBeInTheDocument()
      // Dentro da faixa, só os botões do acordeão do card de deficiência.
      expect(
        Array.from(carrossel().querySelectorAll('button')).map(botao =>
          botao.getAttribute('aria-expanded')
        )
      ).toEqual(['false', 'false', 'false'])
      for (const seta of [anterior(), proximo()]) {
        expect(seta.className).not.toMatch(/(^|\s)(absolute|-left-7|-right-7)/)
        expect(seta.className).not.toMatch(/top-\[40%\]/)
      }
    })

    it('sem pontos nem contador "1 de 6" visível (DEV-908)', () => {
      render(<AntesDeIrCarrossel />)

      expect(
        screen.queryByRole('button', { name: /mostrar card/i, hidden: true })
      ).not.toBeInTheDocument()
      expect(
        carrossel().querySelector('.swiper-pagination')
      ).not.toBeInTheDocument()
      // O único "N de 6" fora dos cards é o anúncio invisível.
      const contadores = screen.queryAllByText(`de ${TOTAL}`, {
        exact: false,
        selector: 'p',
      })
      expect(contadores).toEqual([anuncio()])
      expect(anuncio()).toHaveClass('sr-only')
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
  })

  describe('card ativo', () => {
    it('anuncia o card ativo só ao leitor de tela, e o anúncio segue as setas (DEV-908)', async () => {
      const user = userEvent.setup()
      render(<AntesDeIrCarrossel />)

      expect(anuncio()).toHaveAttribute('aria-live', 'polite')
      expect(anuncio()).toHaveAttribute('aria-atomic', 'true')
      esperaAtivo(1)

      await user.click(proximo())
      esperaAtivo(2)

      await user.click(anterior())
      esperaAtivo(1)
    })
  })

  describe('navegação pelas setas', () => {
    it('no início a seta anterior fica cinza e desabilitada, e a próxima escura', () => {
      render(<AntesDeIrCarrossel />)

      esperaDesabilitada(anterior())
      esperaHabilitada(proximo())
    })

    it('no meio as duas ficam escuras; no fim da faixa a próxima fica cinza e desabilitada, e de volta ao início a anterior', async () => {
      const user = userEvent.setup()
      render(<AntesDeIrCarrossel />)

      await user.click(proximo())
      esperaHabilitada(anterior())
      esperaHabilitada(proximo())

      // Até o último card ativo: a próxima ainda leva ao fim da faixa.
      for (let passo = 1; passo < TOTAL - NA_VISTA; passo++) {
        await user.click(proximo())
      }
      esperaHabilitada(proximo())

      // O último passo só encosta a faixa no fim, sem trocar o card ativo.
      await user.click(proximo())
      esperaHabilitada(anterior())
      esperaDesabilitada(proximo())

      await user.click(anterior())
      esperaHabilitada(anterior())
      esperaHabilitada(proximo())

      for (let passo = 0; passo < TOTAL - NA_VISTA; passo++) {
        await user.click(anterior())
      }
      esperaDesabilitada(anterior())
      esperaHabilitada(proximo())
    })

    it('desabilitadas continuam focáveis, não rolam, e o teclado troca de card com Enter (DEV-922)', async () => {
      const user = userEvent.setup()
      render(<AntesDeIrCarrossel />)

      // A anterior começa desabilitada, mas o Tab ainda passa por ela.
      await user.tab()
      expect(anterior()).toHaveFocus()
      await user.keyboard('{Enter}')
      esperaAtivo(1)
      esperaDesabilitada(anterior())

      await user.tab()
      expect(proximo()).toHaveFocus()
      await user.keyboard('{Enter}')
      esperaAtivo(2)
      esperaHabilitada(anterior())
    })

    it('Tab num botão de um card fora da vista desfaz a rolagem do navegador e leva a faixa ao card (DEV-942)', async () => {
      const user = userEvent.setup()
      render(<AntesDeIrCarrossel />)
      const instancia = swiper.instancia
      if (!instancia?.el) throw new Error('Swiper não iniciou')
      const slideTo = vi.spyOn(instancia, 'slideTo')
      // jsdom não tem layout: o card 3 fica à direita da faixa.
      const slide = card(3).parentElement as HTMLElement
      vi.spyOn(slide, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(616, 0, 300, 400)
      )
      vi.spyOn(instancia.el, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 358, 400)
      )

      await user.tab()
      await user.tab()
      expect(proximo()).toHaveFocus()
      await user.tab()
      const gatilho = within(card(3)).getByRole('button', {
        name: /^Para se identificar/,
      })
      expect(gatilho).toHaveFocus()
      // jsdom não marca `:focus-visible`; no navegador, o foco por Tab marca.
      const matches = gatilho.matches.bind(gatilho)
      vi.spyOn(gatilho, 'matches').mockImplementation(
        seletor => seletor === ':focus-visible' || matches(seletor)
      )
      // O navegador rolou o `.swiper` para mostrar o botão.
      instancia.el.scrollLeft = 587
      await act(
        () => new Promise(resolve => requestAnimationFrame(() => resolve(null)))
      )

      expect(instancia.el.scrollLeft).toBe(0)
      expect(slideTo).toHaveBeenCalledWith(2)
      esperaAtivo(3)
    })

    it('clicar num botão de um card não move a faixa (DEV-942)', async () => {
      const user = userEvent.setup()
      render(<AntesDeIrCarrossel />)
      const instancia = swiper.instancia
      if (!instancia?.el) throw new Error('Swiper não iniciou')
      const slideTo = vi.spyOn(instancia, 'slideTo')
      const slide = card(3).parentElement as HTMLElement
      vi.spyOn(slide, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(616, 0, 300, 400)
      )

      await user.click(
        within(card(3)).getByRole('button', { name: /^Para se identificar/ })
      )
      instancia.el.scrollLeft = 20
      await act(
        () => new Promise(resolve => requestAnimationFrame(() => resolve(null)))
      )

      expect(instancia.el.scrollLeft).toBe(0)
      expect(slideTo).not.toHaveBeenCalled()
      esperaAtivo(1)
    })

    it('arrastar a faixa (eventos do Swiper) também atualiza as setas', () => {
      render(<AntesDeIrCarrossel />)

      act(() => swiper.instancia?.slideNext())
      esperaHabilitada(anterior())
      esperaAtivo(2)
    })

    it('se todos os cards cabem na tela, as duas setas somem, e voltam quando não cabem mais', () => {
      render(<AntesDeIrCarrossel />)

      act(() => swiper.instancia?.travar())
      expect(setasDoCarrossel()).toHaveLength(0)
      // Sem as setas, o apoio ocupa a largura toda.
      expect(apoio()).toHaveClass('col-span-2')
      expect(carrossel()).toBeInTheDocument()

      act(() => swiper.instancia?.destravar())
      esperaDesabilitada(anterior())
      esperaHabilitada(proximo())
      expect(apoio()).toHaveClass('col-start-1')
    })
  })

  describe('acessibilidade (PREF-782)', () => {
    afterEach(() => {
      preferenciaDeMovimento(false)
    })

    function preferenciaDeMovimento(reduzido: boolean) {
      vi.mocked(window.matchMedia).mockImplementation(
        (query: string) =>
          ({
            matches: query === '(prefers-reduced-motion: reduce)' && reduzido,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as unknown as MediaQueryList
      )
    }

    it('com movimento reduzido, a troca de card é instantânea (speed 0)', () => {
      preferenciaDeMovimento(true)
      render(<AntesDeIrCarrossel />)

      expect(swiper.props?.speed).toBe(0)
    })

    it('sem preferência, mantém a animação padrão do Swiper (300 ms)', () => {
      preferenciaDeMovimento(false)
      render(<AntesDeIrCarrossel />)

      expect(swiper.props?.speed).toBe(300)
    })

    it('preferência que muda depois da montagem chega ao Swiper (0 e volta a 300)', () => {
      let reduzido = false
      let avisar: (() => void) | null = null
      vi.mocked(window.matchMedia).mockImplementation(
        (query: string) =>
          ({
            get matches() {
              return query === '(prefers-reduced-motion: reduce)' && reduzido
            },
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn((_tipo: string, ouvinte: () => void) => {
              avisar = ouvinte
            }),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as unknown as MediaQueryList
      )
      render(<AntesDeIrCarrossel />)
      expect(swiper.props?.speed).toBe(300)

      reduzido = true
      act(() => avisar?.())
      expect(swiper.props?.speed).toBe(0)

      reduzido = false
      act(() => avisar?.())
      expect(swiper.props?.speed).toBe(300)
    })
  })

  describe('setas no padrão "Mais recentes" (DEV-922)', () => {
    it('título e apoio ficam antes do carrossel, e as setas controlam a faixa', () => {
      render(<AntesDeIrCarrossel />)

      const titulo = within(cabecalho()).getByRole('heading', { level: 2 })
      expect(titulo).toHaveTextContent(SAPUCAI_ANTES_DE_IR_CABECALHO.titulo)
      expect(cabecalho()).toContainElement(anterior())
      expect(cabecalho()).toContainElement(proximo())
      expect(
        cabecalho().compareDocumentPosition(carrossel()) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
      for (const seta of [anterior(), proximo()]) {
        expect(seta).toHaveAttribute('type', 'button')
        expect(seta).toHaveAttribute('aria-controls', carrossel().id)
      }
      expect(carrossel().id).not.toBe('')
    })

    it('desktop (md+): setas na linha do título, à direita; mobile: na linha do apoio, que cai para 12px', () => {
      render(<AntesDeIrCarrossel />)

      expect(cabecalho()).toHaveClass(
        'grid',
        'grid-cols-[1fr_auto]',
        'items-center',
        'gap-2',
        'px-4',
        'pt-6',
        'min-[1200px]:px-0'
      )
      const titulo = within(cabecalho()).getByRole('heading', { level: 2 })
      // O título tem a largura toda no mobile e divide a linha com as setas
      // a partir de 768px.
      expect(titulo).toHaveClass('col-span-2', 'md:col-span-1')
      expect(setas()).toHaveClass(
        'col-start-2',
        'row-start-2',
        'md:row-start-1',
        'flex'
      )
      expect(apoio()).toHaveClass(
        'col-start-1',
        'row-start-2',
        'text-xs',
        'leading-4',
        'md:col-span-2',
        'md:text-sm',
        'md:leading-5',
        'text-foreground-light'
      )
      // Alinhadas na borda direita: o traço do chevron encosta no conteúdo.
      expect(setas()).toHaveClass('-mr-2')
    })

    it('só o chevron do projeto, sem círculo, fundo, borda nem sombra; 24px entre as setas e toque de 44×44px', () => {
      render(<AntesDeIrCarrossel />)

      // Caixas de 24px lado a lado, sem gap: 24px de centro a centro.
      expect(setas().className).not.toMatch(/(^|\s)gap-/)
      for (const seta of [anterior(), proximo()]) {
        expect(seta).toHaveClass('relative', 'size-6', 'after:absolute')
        // 24px + 10px acima e abaixo = 44px de altura de toque.
        expect(seta).toHaveClass('after:-inset-y-2.5')
        expect(seta.className).not.toMatch(
          /(^|\s)(bg-|border|shadow|rounded-full)/
        )
        const icone = iconeDa(seta)
        expect(icone).toHaveClass('size-6')
        expect(icone).toHaveAttribute('aria-hidden', 'true')
        expect(icone.querySelector('path')).toHaveAttribute(
          'stroke-linecap',
          'round'
        )
      }
      // 44px de largura de toque em cada uma, lado a lado (a da anterior
      // termina 12px antes da caixa dela, onde a da próxima começa 12px
      // antes da sua), e a da próxima só 8px além da caixa: com o `-mr-2`,
      // 16px além do conteúdo, dentro da margem da página.
      expect(anterior()).toHaveClass('after:-left-8', 'after:right-3')
      expect(proximo()).toHaveClass('after:-left-3', 'after:-right-2')
      expect(iconeDa(anterior()).querySelector('path')?.getAttribute('d')).toBe(
        'M15 18L9 12L15 6'
      )
      expect(iconeDa(proximo()).querySelector('path')?.getAttribute('d')).toBe(
        'M9 18L15 12L9 6'
      )
    })

    it('cada clique rola um card, pelo Swiper (transição suave dele)', async () => {
      const user = userEvent.setup()
      render(<AntesDeIrCarrossel />)
      const instancia = swiper.instancia
      if (!instancia) throw new Error('Swiper não iniciou')
      const proximoSlide = vi.spyOn(instancia, 'slideNext')
      const slideAnterior = vi.spyOn(instancia, 'slidePrev')

      await user.click(proximo())
      expect(proximoSlide).toHaveBeenCalledTimes(1)
      esperaAtivo(2)
      await user.click(anterior())
      expect(slideAnterior).toHaveBeenCalledTimes(1)
      esperaAtivo(1)

      // Desabilitada, o clique não chama o Swiper.
      await user.click(anterior())
      expect(slideAnterior).toHaveBeenCalledTimes(1)
    })
  })

  it('sem cards, mostra só o título e o apoio, sem setas nem carrossel', () => {
    render(
      <AntesDeIrCarrossel conteudo={{ ...SAPUCAI_ANTES_DE_IR, cards: [] }} />
    )

    expect(cabecalho()).toBeInTheDocument()
    expect(apoio()).toHaveClass('col-span-2')
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(
      screen.queryByRole('region', { name: 'Informações antes de ir' })
    ).not.toBeInTheDocument()
  })
})
