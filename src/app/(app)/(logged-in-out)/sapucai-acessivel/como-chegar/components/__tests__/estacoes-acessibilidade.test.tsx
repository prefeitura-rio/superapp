import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CARDS_RECURSOS_METRO,
  ESTACOES_METRO,
  ESTACOES_METRO_EM_ORDEM_ALFABETICA,
} from '@/constants/sapucai-como-chegar'
import { EstacoesAcessibilidade } from '../estacoes-acessibilidade'

interface InstanciaFalsa {
  isBeginning: boolean
  isEnd: boolean
  slideNext: () => void
  slidePrev: () => void
  slideTo: (indice: number, velocidade?: number) => void
}

type EventoDoSwiper = (swiper: InstanciaFalsa) => void

interface PropsDoSwiper {
  children?: ReactNode
  className?: string
  slidesPerView?: number | 'auto'
  spaceBetween?: number
  speed?: number
  onSwiper?: EventoDoSwiper
  onReachBeginning?: EventoDoSwiper
  onReachEnd?: EventoDoSwiper
  onFromEdge?: EventoDoSwiper
  onLock?: EventoDoSwiper
}

const swiper = vi.hoisted(() => ({
  props: null as PropsDoSwiper | null,
  instancia: null as InstanciaFalsa | null,
  irPara: vi.fn<(indice: number) => void>(),
}))

/**
 * jsdom não tem layout: o falso guarda as props que o `SwiperWrapper` passa e
 * anda pelos 3 cards (encaixes 0 a 2), emitindo as bordas como o Swiper.
 */
vi.mock('swiper/react', async () => {
  const { useEffect, useRef } = await import('react')
  function Swiper(props: PropsDoSwiper) {
    swiper.props = props
    const propsRef = useRef(props)
    propsRef.current = props
    const instanciaRef = useRef<InstanciaFalsa | null>(null)
    if (!instanciaRef.current) {
      const ultimo = 2
      let encaixe = 0
      const irPara = (proximo: number) => {
        swiper.irPara(proximo)
        const eventos = propsRef.current
        const eraInicio = instancia.isBeginning
        const eraFim = instancia.isEnd
        encaixe = Math.min(Math.max(proximo, 0), ultimo)
        instancia.isBeginning = encaixe === 0
        instancia.isEnd = encaixe === ultimo
        if (instancia.isBeginning && !eraInicio)
          eventos.onReachBeginning?.(instancia)
        if (instancia.isEnd && !eraFim) eventos.onReachEnd?.(instancia)
        if (
          (eraInicio && !instancia.isBeginning) ||
          (eraFim && !instancia.isEnd)
        )
          eventos.onFromEdge?.(instancia)
      }
      const instancia: InstanciaFalsa = {
        isBeginning: true,
        isEnd: false,
        slideNext: () => irPara(encaixe + 1),
        slidePrev: () => irPara(encaixe - 1),
        slideTo: indice => irPara(indice),
      }
      instanciaRef.current = instancia
      swiper.instancia = instancia
    }
    useEffect(() => {
      if (instanciaRef.current)
        propsRef.current.onSwiper?.(instanciaRef.current)
    }, [])
    return (
      <div className={`swiper ${props.className ?? ''}`} data-testid="swiper">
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

beforeEach(() => {
  swiper.irPara.mockClear()
})

function seletor() {
  return screen.getByRole('button', { name: /^Estação, / })
}

/** Abre o seletor e toca na estação (DEV-957). */
async function escolherEstacao(
  user: ReturnType<typeof userEvent.setup>,
  nome: string
) {
  await user.click(seletor())
  const folha = screen.getByRole('dialog', { name: 'Escolha a estação' })
  await user.click(within(folha).getByRole('button', { name: nome }))
}

function cards() {
  return Array.from(
    screen
      .getByRole('region', { name: 'Recursos de acessibilidade da estação' })
      .querySelectorAll<HTMLElement>('[aria-roledescription="card"]')
  )
}

function card(titulo: string) {
  const encontrado = cards().find(item =>
    item.getAttribute('aria-label')?.endsWith(`: ${titulo}`)
  )
  if (!encontrado) throw new Error(`card ausente: ${titulo}`)
  return encontrado
}

/** Nome do recurso e o que o leitor de tela ouve: "Rampa: tem". */
function recursosDo(titulo: string) {
  return within(card(titulo))
    .getAllByRole('listitem')
    .map(item => item.textContent)
}

function estacao(nome: string) {
  const item = ESTACOES_METRO.find(estacao => estacao.nome === nome)
  if (!item) throw new Error(`estação ausente: ${nome}`)
  return item
}

describe('EstacoesAcessibilidade (DEV-897)', () => {
  it('título e apoio da seção, como no Figma', () => {
    render(<EstacoesAcessibilidade />)

    const regiao = screen.getByRole('region', {
      name: 'Acessibilidade nas estações do metrô',
    })
    expect(
      within(regiao).getByRole('heading', {
        level: 3,
        name: 'Acessibilidade nas estações do metrô',
      })
    ).toHaveClass('text-base', 'leading-6', 'font-medium')
    expect(
      within(regiao).getByText('Escolha a estação para ver o que ela oferece.')
    ).toHaveClass('text-sm', 'leading-5', 'text-foreground-light')
  })

  it('seletor no padrão de campo do PrefRio (DEV-957): rótulo "Estação" acima e as 41 estações em ordem alfabética na folha, só com o nome', async () => {
    const user = userEvent.setup()
    render(<EstacoesAcessibilidade />)

    expect(
      screen.queryByRole('combobox', { name: 'Estação' })
    ).not.toBeInTheDocument()
    const campo = seletor()
    expect(campo.tagName).toBe('BUTTON')
    expect(campo).toHaveAttribute('aria-haspopup', 'dialog')
    expect(campo).toHaveClass('h-16', 'rounded-2xl', 'border-[1.5px]')
    const rotulo = screen.getByText('Estação', { selector: 'span' })
    expect(rotulo).not.toHaveClass('uppercase')
    expect(rotulo).toHaveClass('text-sm', 'font-medium', 'text-sapucai-titulo')

    await user.click(campo)
    const folha = screen.getByRole('dialog', { name: 'Escolha a estação' })
    const opcoes = within(folha)
      .getAllByRole('listitem')
      .map(item => within(item).getByRole('button'))
    expect(opcoes).toHaveLength(41)
    expect(opcoes.map(opcao => opcao.textContent)).toEqual(
      ESTACOES_METRO_EM_ORDEM_ALFABETICA.map(item => item.nome)
    )
    expect(new Set(opcoes.map(opcao => opcao.textContent)).size).toBe(41)
    for (const opcao of opcoes) {
      expect(opcao.textContent).not.toMatch(/Linha/)
    }
  })

  it('abre na Praça Onze, com o nome e "Linha 1" no cabeçalho', () => {
    render(<EstacoesAcessibilidade />)

    expect(seletor()).toHaveAccessibleName('Estação, Praça Onze')
    expect(screen.getByText('Praça Onze', { selector: 'p' })).toHaveClass(
      'text-sapucai-titulo',
      'font-medium'
    )
    expect(screen.getByText('Linha 1')).toBeInTheDocument()
  })

  it('3 cards na ordem do Figma, de 300px e com a altura do maior', () => {
    render(<EstacoesAcessibilidade />)

    expect(cards().map(item => item.getAttribute('aria-label'))).toEqual([
      '1 de 3: Subir e descer',
      '2 de 3: Para quem não enxerga',
      '3 de 3: Na plataforma',
    ])
    for (const item of cards()) {
      expect(item).toHaveClass('w-75', 'h-full', 'rounded-2xl', 'bg-card')
      expect(
        within(item).getByRole('heading', { level: 4 })
      ).toBeInTheDocument()
    }
    // Os slides esticam na faixa (flex) em vez de ficar com a altura própria.
    expect(swiper.props?.className).toContain('[&_.swiper-slide]:h-auto!')
    expect(swiper.props?.slidesPerView).toBe('auto')
    expect(swiper.props?.spaceBetween).toBe(8)
  })

  it('cada recurso mostra ✓ (tem) ou – (não tem) ao lado do nome, conforme a tabela da Praça Onze', () => {
    render(<EstacoesAcessibilidade />)

    expect(recursosDo('Subir e descer')).toEqual([
      '✓Rampa: tem',
      '✓Elevador: tem',
      '✓Plataforma vertical: tem',
      '–Plataforma inclinada: não tem',
    ])
    expect(recursosDo('Para quem não enxerga')).toEqual([
      '✓Piso tátil: tem',
      '✓Marcação em Braille: tem',
      '✓Mapas em Braille: tem',
    ])
    expect(recursosDo('Na plataforma')).toEqual([
      '✓Marcação para cadeira de rodas: tem',
      '✓Assentos prioritários: tem',
      '–Totem SOS: não tem',
    ])
  })

  it('a marca é decorativa e o estado não depende só da cor: o leitor de tela ouve "tem" ou "não tem"', () => {
    render(<EstacoesAcessibilidade />)

    const [tem, , , naoTem] = within(card('Subir e descer')).getAllByRole(
      'listitem'
    )
    const marcaTem = tem.querySelector('[aria-hidden="true"]')
    expect(marcaTem).toHaveTextContent('✓')
    expect(marcaTem).toHaveClass('bg-sapucai-tem', 'size-6', 'rounded-full')
    expect(within(tem).getByText(': tem')).toHaveClass('sr-only')

    const marcaNaoTem = naoTem.querySelector('[aria-hidden="true"]')
    expect(marcaNaoTem).toHaveTextContent('–')
    expect(marcaNaoTem).toHaveClass('bg-sapucai-nao-tem')
    expect(within(naoTem).getByText(': não tem')).toHaveClass('sr-only')
    expect(
      within(naoTem).getByText('Plataforma inclinada', { exact: false })
    ).toHaveClass('text-foreground-light')

    // Sem o texto "Tem" / "Não há" à vista (Figma e PREF-801).
    expect(screen.queryByText('Não há')).not.toBeInTheDocument()
  })

  it('trocar de estação pelo teclado (Enter abre, busca, ↓, Enter escolhe) atualiza o cabeçalho e os cards e volta ao primeiro card', async () => {
    const user = userEvent.setup()
    render(<EstacoesAcessibilidade />)

    await user.click(screen.getByRole('button', { name: 'Próximo card' }))
    expect(swiper.instancia?.isBeginning).toBe(false)

    seletor().focus()
    await user.keyboard('{Enter}')
    await user.keyboard('uruguai')
    await user.keyboard('{ArrowDown}')
    expect(
      screen.getByRole('button', { name: 'Uruguai / Tijuca' })
    ).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(seletor()).toHaveAccessibleName('Estação, Uruguai / Tijuca')
    expect(screen.getByText('Uruguai', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Tijuca · Linha 1')).toBeInTheDocument()
    expect(swiper.irPara).toHaveBeenLastCalledWith(0)
    expect(swiper.instancia?.isBeginning).toBe(true)

    const uruguai = estacao('Uruguai / Tijuca')
    const esperado = CARDS_RECURSOS_METRO.map(item =>
      item.recursos.map(
        ({ recurso, nome }) =>
          `${uruguai.recursos[recurso] ? '✓' : '–'}${nome}: ${
            uruguai.recursos[recurso] ? 'tem' : 'não tem'
          }`
      )
    )
    expect(CARDS_RECURSOS_METRO.map(item => recursosDo(item.titulo))).toEqual(
      esperado
    )
    expect(recursosDo('Subir e descer')).toEqual([
      '✓Rampa: tem',
      '–Elevador: não tem',
      '–Plataforma vertical: não tem',
      '–Plataforma inclinada: não tem',
    ])
  })

  it('estação sem barra mostra só as linhas no subtítulo', async () => {
    const user = userEvent.setup()
    render(<EstacoesAcessibilidade />)

    await escolherEstacao(user, 'Botafogo')

    expect(screen.getByText('Botafogo', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Linhas 1 e 2')).toBeInTheDocument()
  })

  it('setas rolam um card para cada lado, com alvo de 44px e desabilitadas nas pontas', async () => {
    const user = userEvent.setup()
    render(<EstacoesAcessibilidade />)

    const anterior = screen.getByRole('button', { name: 'Card anterior' })
    const proximo = screen.getByRole('button', { name: 'Próximo card' })
    const carrossel = screen.getByRole('region', {
      name: 'Recursos de acessibilidade da estação',
    })
    for (const seta of [anterior, proximo]) {
      expect(seta).toHaveAttribute('aria-controls', carrossel.id)
      expect(seta).toHaveClass('size-7', 'after:-inset-y-2')
    }
    expect(anterior).toHaveClass('after:-left-4', 'after:right-0')
    expect(proximo).toHaveClass('after:-right-4', 'after:left-0')

    expect(anterior).toHaveAttribute('aria-disabled', 'true')
    expect(proximo).toHaveAttribute('aria-disabled', 'false')

    await user.click(proximo)
    await user.click(proximo)
    expect(swiper.irPara.mock.calls).toEqual([[1], [2]])
    expect(proximo).toHaveAttribute('aria-disabled', 'true')
    expect(anterior).toHaveAttribute('aria-disabled', 'false')

    await user.click(proximo)
    expect(swiper.irPara).toHaveBeenCalledTimes(2)

    await user.click(anterior)
    expect(swiper.irPara).toHaveBeenLastCalledWith(1)
  })

  it('setas somem quando os 3 cards cabem na faixa', () => {
    render(<EstacoesAcessibilidade />)

    const instancia = swiper.instancia
    if (!instancia) throw new Error('sem Swiper')
    act(() => {
      instancia.isBeginning = true
      instancia.isEnd = true
      swiper.props?.onLock?.(instancia)
    })

    expect(
      screen.queryByRole('button', { name: 'Próximo card' })
    ).not.toBeInTheDocument()
  })

  it('nota de fonte com link externo para a página oficial do MetrôRio, em nova aba e com noopener', () => {
    render(<EstacoesAcessibilidade />)

    const link = screen.getByRole('link', { name: /Ver a página oficial/ })
    expect(link).toHaveAttribute(
      'href',
      'https://www.metrorio.com.br/Facilidade/Acessibilidade'
    )
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.getAttribute('rel')?.split(' ')).toContain('noopener')
    expect(link).toHaveAccessibleName('Ver a página oficial (abre em nova aba)')
    expect(link.parentElement).toHaveTextContent(
      'Informações da página de acessibilidade do MetrôRio. Ver a página oficial'
    )
    expect(link.parentElement).toHaveClass(
      'text-xs',
      'leading-4',
      'text-foreground-light'
    )
  })
})
