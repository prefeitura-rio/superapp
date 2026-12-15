'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from '@/assets/icons'
import { cn } from '@/lib/utils'
import type { VagaCardData } from './vaga-card'
import { VagaCard } from './vaga-card'

interface VagasCarrosselProps {
  /** Título da seção (H2); também nomeia os botões de rolagem. */
  titulo: string
  vagas: VagaCardData[]
  /**
   * `recentes`: cards escuros soltos na página ("Mais recentes").
   * `perfil`: cards claros dentro de uma faixa cinza ("Vagas com o seu perfil"),
   * de ponta a ponta no celular e com cantos arredondados a partir de 577px.
   */
  variante?: 'recentes' | 'perfil'
}

const CARD_WIDTH = 262
const CARD_GAP = 8
const SCROLL_STEP = CARD_WIDTH + CARD_GAP

/**
 * Faixa horizontal de cards de vaga com título e setas de rolagem, usada pelas
 * seções da home de Trabalho ("Mais recentes" e "Vagas com o seu perfil"). Sem vagas,
 * não renderiza nada.
 */
export function VagasCarrossel({
  titulo,
  vagas,
  variante = 'recentes',
}: VagasCarrosselProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 0)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateScrollState()
    el.addEventListener('scroll', updateScrollState, { passive: true })
    const ro = new ResizeObserver(updateScrollState)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', updateScrollState)
      ro.disconnect()
    }
  }, [updateScrollState])

  const scrollLeft = () => {
    scrollRef.current?.scrollBy({ left: -SCROLL_STEP, behavior: 'smooth' })
  }

  const scrollRight = () => {
    scrollRef.current?.scrollBy({ left: SCROLL_STEP, behavior: 'smooth' })
  }

  if (vagas.length === 0) return null

  const showControls = vagas.length > 1
  const isPerfil = variante === 'perfil'

  return (
    <div
      className={cn(
        isPerfil &&
          'mb-6 flex flex-col gap-4 border border-border bg-slate-200 py-4 min-[577px]:mx-4 min-[577px]:rounded-2xl'
      )}
    >
      <div
        className={cn(
          'flex items-center justify-between px-4',
          !isPerfil && 'pb-2'
        )}
      >
        <h2 className="text-base font-medium text-foreground leading-5">
          {titulo}
        </h2>
        {showControls && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={scrollLeft}
              disabled={!canScrollLeft}
              aria-label={`${titulo}: anterior`}
              className="flex items-center justify-center"
            >
              <ChevronLeftIcon
                width={20}
                height={20}
                className={canScrollLeft ? 'text-foreground' : 'text-[#A1A1A1]'}
              />
            </button>
            <button
              type="button"
              onClick={scrollRight}
              disabled={!canScrollRight}
              aria-label={`${titulo}: próximo`}
              className="flex items-center justify-center"
            >
              <ChevronRightIcon
                width={20}
                height={20}
                className={
                  canScrollRight ? 'text-foreground' : 'text-[#A1A1A1]'
                }
              />
            </button>
          </div>
        )}
      </div>
      <div
        ref={scrollRef}
        className={cn(
          'overflow-x-auto no-scrollbar',
          isPerfil
            ? 'max-[576px]:pl-4 min-[577px]:px-4'
            : 'max-[576px]:w-full max-[576px]:pl-4 min-[577px]:mx-4 pb-6'
        )}
      >
        <div className="flex gap-2 min-w-max">
          {vagas.map(vaga => (
            <VagaCard
              key={vaga.id}
              vaga={vaga}
              variant={isPerfil ? 'perfil' : 'recent'}
              className={
                isPerfil ? 'w-[262px] h-[200px]' : 'w-[262px] h-[188px]'
              }
            />
          ))}
        </div>
      </div>
    </div>
  )
}
