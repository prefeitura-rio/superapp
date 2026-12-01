'use client'

import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  SAPUCAI_ANTES_DE_IR,
  type SapucaiAntesDeIrConteudo,
} from '@/constants/sapucai-antes-de-ir'
import { cn } from '@/lib/utils'
import { AntesDeIrCard } from './antes-de-ir-card'

/** Quanto o mouse precisa arrastar para passar de card sozinho. */
const ARRASTE_MINIMO_PX = 40
/** Espera depois do último evento de rolagem para dar a rolagem por terminada. */
const FIM_DA_ROLAGEM_MS = 100
/** Fração mínima visível para o card contar como "na vista". */
const FRACAO_NA_VISTA = 0.5
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

interface AntesDeIrCarrosselProps {
  conteudo?: SapucaiAntesDeIrConteudo
}

/**
 * Carrossel dos 6 cards da etapa "Antes de ir" (PREF-781, Figma 167:2), com
 * os cuidados do carrossel da home (`home-banner-carousel.tsx`).
 *
 * - A faixa rola na horizontal com encaixe no início de cada card
 *   (scroll-padding de 16px), sem barra de rolagem e sem setas, e sangra até a
 *   borda da tela: 1 card e meio em 360px, 2 e meio em 768px e 3 a partir de
 *   1200px, alinhados aos 896px do layout.
 * - Navega por toque e rolagem (nativos), arrastando com o mouse, pelas setas,
 *   Home e End do teclado (com o foco na faixa ou num ponto) e pelos pontos.
 * - Pontos clicáveis (ativo 24px #13335a, inativo 6px #e4e4e7, alvo de 44px,
 *   "Mostrar card N de 6") e o contador "N de 6", que anuncia o card ativo.
 * - A altura da faixa acompanha o card ativo (e os outros que estão inteiros
 *   na vista, para nenhum ser cortado no desktop); cards fora da vista ficam
 *   `inert` e `aria-hidden`.
 * - Com `prefers-reduced-motion`, as trocas não animam.
 */
export function AntesDeIrCarrossel({
  conteudo = SAPUCAI_ANTES_DE_IR,
}: AntesDeIrCarrosselProps) {
  const { cards, rotuloCarrossel } = conteudo
  const total = cards.length
  const reducedMotion = usePrefersReducedMotion()

  const [ativo, setAtivo] = useState(0)
  // Cards na vista além do ativo. Sem medida (antes de montar, ou sem layout),
  // só o ativo conta.
  const [naVista, setNaVista] = useState<readonly number[]>([0])
  const [altura, setAltura] = useState<number | null>(null)
  const [arrastando, setArrastando] = useState(false)

  const faixaRef = useRef<HTMLDivElement>(null)
  const cardsRef = useRef<(HTMLDivElement | null)[]>([])
  const pontosRef = useRef<(HTMLButtonElement | null)[]>([])
  const ativoRef = useRef(0)
  // Troca pedida por ponto, tecla ou arraste: a rolagem que ela provoca não
  // muda o ativo no caminho.
  const alvoRef = useRef<number | null>(null)
  const fimDaRolagemRef = useRef<number | null>(null)
  const arrasteRef = useRef<{
    x: number
    scrollLeft: number
    ativo: number
  } | null>(null)

  ativoRef.current = ativo

  const medir = useCallback((indiceAtivo: number) => {
    const faixa = faixaRef.current
    const elementos = cardsRef.current
    if (!faixa || faixa.clientWidth === 0) {
      setNaVista([indiceAtivo])
      return
    }
    const inicio = faixa.scrollLeft
    const fim = inicio + faixa.clientWidth
    const visiveis = elementos.flatMap((card, index) => {
      if (!card || card.offsetWidth === 0) return []
      const esquerda = card.offsetLeft
      const direita = esquerda + card.offsetWidth
      const visivel = Math.min(fim, direita) - Math.max(inicio, esquerda)
      return index === indiceAtivo ||
        visivel / card.offsetWidth >= FRACAO_NA_VISTA
        ? [index]
        : []
    })
    setNaVista(visiveis)
    const maior = Math.max(
      0,
      ...visiveis.map(index => elementos[index]?.offsetHeight ?? 0)
    )
    setAltura(maior > 0 ? maior : null)
  }, [])

  /** Posição de rolagem em que o card começa no encaixe. */
  const posicaoDoCard = useCallback((index: number) => {
    const primeiro = cardsRef.current[0]
    const card = cardsRef.current[index]
    if (!primeiro || !card) return 0
    return card.offsetLeft - primeiro.offsetLeft
  }, [])

  const irPara = useCallback(
    (index: number, { focarPonto = false } = {}) => {
      const proximo = Math.min(Math.max(index, 0), total - 1)
      setAtivo(proximo)
      const faixa = faixaRef.current
      if (faixa) {
        const left = Math.min(
          posicaoDoCard(proximo),
          Math.max(0, faixa.scrollWidth - faixa.clientWidth)
        )
        // Só espera a rolagem terminar quando ela vai mesmo acontecer.
        if (Math.abs(faixa.scrollLeft - left) > 1) alvoRef.current = proximo
        faixa.scrollTo?.({
          left,
          behavior: reducedMotion ? 'auto' : 'smooth',
        })
      }
      if (focarPonto) pontosRef.current[proximo]?.focus()
      medir(proximo)
    },
    [medir, posicaoDoCard, reducedMotion, total]
  )

  /** Card cujo encaixe está mais perto da rolagem atual. */
  const cardDaRolagem = useCallback(() => {
    const faixa = faixaRef.current
    if (!faixa) return ativoRef.current
    const rolagem = faixa.scrollLeft
    let maisPerto = 0
    for (let index = 1; index < total; index++) {
      if (
        Math.abs(posicaoDoCard(index) - rolagem) <
        Math.abs(posicaoDoCard(maisPerto) - rolagem)
      ) {
        maisPerto = index
      }
    }
    // No fim da faixa os últimos cards não chegam ao encaixe: o ativo pedido
    // por ponto ou tecla continua ativo enquanto estiver na vista.
    const noFim = rolagem >= faixa.scrollWidth - faixa.clientWidth - 1
    if (noFim && ativoRef.current > maisPerto) return ativoRef.current
    return maisPerto
  }, [posicaoDoCard, total])

  const aoTerminarRolagem = useCallback(() => {
    fimDaRolagemRef.current = null
    if (arrasteRef.current) return
    if (alvoRef.current !== null) {
      const alvo = alvoRef.current
      alvoRef.current = null
      medir(alvo)
      return
    }
    const proximo = cardDaRolagem()
    setAtivo(proximo)
    medir(proximo)
  }, [cardDaRolagem, medir])

  const aoRolar = () => {
    if (fimDaRolagemRef.current !== null) {
      window.clearTimeout(fimDaRolagemRef.current)
    }
    fimDaRolagemRef.current = window.setTimeout(
      aoTerminarRolagem,
      FIM_DA_ROLAGEM_MS
    )
  }

  useEffect(
    () => () => {
      if (fimDaRolagemRef.current !== null) {
        window.clearTimeout(fimDaRolagemRef.current)
      }
    },
    []
  )

  // Mede ao montar e de novo quando a largura da tela ou a altura de um card
  // muda (fonte carregada, rotação do celular).
  useLayoutEffect(() => {
    medir(ativoRef.current)
    if (typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(() => medir(ativoRef.current))
    if (faixaRef.current) observador.observe(faixaRef.current)
    for (const card of cardsRef.current) {
      if (card) observador.observe(card)
    }
    return () => observador.disconnect()
  }, [medir])

  const aoTeclar = (event: KeyboardEvent<HTMLElement>) => {
    const focoNoPonto = pontosRef.current.some(
      ponto => ponto !== null && ponto === event.target
    )
    const destinos: Record<string, number> = {
      ArrowLeft: ativo - 1,
      ArrowRight: ativo + 1,
      Home: 0,
      End: total - 1,
    }
    const destino = destinos[event.key]
    if (destino === undefined) return
    event.preventDefault()
    irPara(destino, { focarPonto: focoNoPonto })
  }

  // Toque e trackpad rolam a faixa sozinhos; o mouse precisa arrastar.
  const aoApertar = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    const faixa = faixaRef.current
    if (!faixa) return
    arrasteRef.current = {
      x: event.clientX,
      scrollLeft: faixa.scrollLeft,
      ativo: ativoRef.current,
    }
  }

  const aoMover = (event: PointerEvent<HTMLDivElement>) => {
    const arraste = arrasteRef.current
    const faixa = faixaRef.current
    if (!arraste || !faixa) return
    const deslocamento = event.clientX - arraste.x
    if (!arrastando && Math.abs(deslocamento) < 4) return
    if (!arrastando) {
      setArrastando(true)
      faixa.setPointerCapture?.(event.pointerId)
    }
    faixa.scrollLeft = arraste.scrollLeft - deslocamento
  }

  const aoSoltar = (event: PointerEvent<HTMLDivElement>) => {
    const arraste = arrasteRef.current
    arrasteRef.current = null
    if (!arraste) return
    const deslocamento = event.clientX - arraste.x
    // Clique sem arrastar não troca de card.
    if (!arrastando) return
    setArrastando(false)
    faixaRef.current?.releasePointerCapture?.(event.pointerId)
    let destino = cardDaRolagem()
    if (
      destino === arraste.ativo &&
      Math.abs(deslocamento) >= ARRASTE_MINIMO_PX
    ) {
      destino = arraste.ativo + (deslocamento < 0 ? 1 : -1)
    }
    irPara(destino)
  }

  if (total === 0) return null

  const cardAtivo = cards[ativo]

  return (
    <section
      aria-roledescription="carrossel"
      aria-label={rotuloCarrossel}
      className="flex flex-col gap-2 pt-4"
      onKeyDown={aoTeclar}
    >
      {/* Sangra até a borda da tela em qualquer largura; o recuo (e o
          scroll-padding) alinha o primeiro card ao conteúdo: 16px até 1199px
          e os 896px do layout a partir de 1200px. */}
      <div
        ref={faixaRef}
        role="group"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: região rolável precisa de foco de teclado (Figma: tabindex 0); as setas trocam de card
        tabIndex={0}
        aria-label="Cards. Use as setas para trocar de card"
        onScroll={aoRolar}
        onPointerDown={aoApertar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        style={altura === null ? undefined : { height: altura }}
        className={cn(
          'scrollbar-hide mx-[calc(50%_-_50vw)] flex items-start gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain',
          'px-[calc(max(0px,50vw_-_448px)_+_16px)] scroll-px-[calc(max(0px,50vw_-_448px)_+_16px)]',
          'min-[1200px]:px-[calc(50vw_-_448px)] min-[1200px]:scroll-px-[calc(50vw_-_448px)]',
          'rounded-2xl transition-[height] duration-300 ease-out motion-reduce:transition-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          arrastando
            ? 'cursor-grabbing snap-none select-none'
            : 'snap-x snap-mandatory'
        )}
      >
        {cards.map((card, index) => {
          const estaNaVista = naVista.includes(index)
          return (
            <div
              key={card.id}
              ref={elemento => {
                cardsRef.current[index] = elemento
              }}
              role="group"
              aria-roledescription="card"
              aria-label={`${index + 1} de ${total}: ${card.titulo}`}
              aria-hidden={!estaNaVista}
              inert={!estaNaVista}
              data-card={card.id}
              data-ativo={index === ativo ? 'true' : undefined}
              className="flex w-75 shrink-0 snap-start flex-col gap-3 rounded-2xl bg-card p-4"
            >
              <AntesDeIrCard card={card} />
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-between gap-2 px-4 min-[1200px]:px-0">
        {/* Recuo negativo: o ponto ativo começa alinhado ao conteúdo. */}
        <div className="-ml-2.5 flex">
          {cards.map((card, index) => {
            const estaAtivo = index === ativo
            return (
              <button
                key={card.id}
                ref={elemento => {
                  pontosRef.current[index] = elemento
                }}
                type="button"
                aria-label={`Mostrar card ${index + 1} de ${total}`}
                aria-current={estaAtivo ? 'true' : undefined}
                onClick={() => irPara(index)}
                className="group flex size-11 cursor-pointer items-center justify-center rounded-full outline-none"
              >
                <span
                  className={cn(
                    'h-1.5 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none',
                    'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring',
                    estaAtivo
                      ? 'w-6 bg-sapucai-titulo'
                      : 'w-1.5 bg-sapucai-chip'
                  )}
                />
              </button>
            )
          })}
        </div>
        <p
          aria-live="polite"
          aria-atomic="true"
          className="text-sm leading-5 text-foreground-light"
        >
          {ativo + 1} de {total}
          <span className="sr-only">: {cardAtivo.titulo}</span>
        </p>
      </div>
    </section>
  )
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false,
    () => false
  )
}
