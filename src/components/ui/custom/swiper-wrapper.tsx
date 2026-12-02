'use client'

import { useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from '@/assets/icons'
import 'swiper/css'
import 'swiper/css/pagination'
import { Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import type { Swiper as SwiperType } from 'swiper/types'
import { Button } from '../button'

/**
 * Duração padrão da troca de slide no Swiper, em ms. Vai sempre explícita:
 * o `swiper/react` só reaplica à instância montada um parâmetro que já foi
 * passado na montagem, então uma `speed` que chega depois (por exemplo, 0 com
 * `prefers-reduced-motion`, lido só no cliente) seria ignorada (DEV-920).
 */
const VELOCIDADE_PADRAO = 300

interface SwiperWrapperProps {
  children: React.ReactNode[] | React.ReactNode
  showArrows?: boolean
  showPagination?: boolean
  className?: string
  slidesPerView?: number | 'auto'
  slidesPerGroup?: number
  spaceBetween?: number
  breakpoints?: {
    [key: number]: {
      slidesPerView?: number | 'auto'
      slidesPerGroup?: number
      spaceBetween?: number
    }
  }
  arrowsVerticalPosition?: string
  /** Duração da troca de slide em ms; omitido, vale a do Swiper (300). */
  speed?: number
  onSlideChange?: (swiper: SwiperType) => void
  /** Recebe a instância do Swiper, para setas fora do wrapper. */
  onSwiper?: (swiper: SwiperType) => void
  /** Avisa quando a faixa chega ou sai do início ou do fim, ou trava porque tudo cabe. */
  onEdgesChange?: (swiper: SwiperType) => void
}

export function SwiperWrapper({
  children,
  showArrows = true,
  showPagination = true,
  className = '',
  slidesPerView = 1,
  slidesPerGroup = 1,
  spaceBetween = 8,
  breakpoints,
  arrowsVerticalPosition,
  speed,
  onSlideChange,
  onSwiper,
  onEdgesChange,
}: SwiperWrapperProps) {
  const swiperRef = useRef<SwiperType | null>(null)
  const [isBeginning, setIsBeginning] = useState(true)
  const [isEnd, setIsEnd] = useState(false)

  const syncEdges = (swiper: SwiperType) => {
    setIsBeginning(swiper.isBeginning)
    setIsEnd(swiper.isEnd)
    onEdgesChange?.(swiper)
  }

  const handleSlideChange = (swiper: SwiperType) => {
    syncEdges(swiper)
    onSlideChange?.(swiper)
  }

  const handlePrevious = () => {
    swiperRef.current?.slidePrev()
  }

  const handleNext = () => {
    swiperRef.current?.slideNext()
  }

  const getArrowClasses = () =>
    `absolute top-[40%] ${arrowsVerticalPosition} -translate-y-1/2 z-10 flex items-center justify-center transition-all duration-200 cursor-pointer w-10 h-10 bg-card border border-border/50 rounded-full shadow-sm hover:shadow-md hover:border-border text-foreground hover:text-foreground/70 bg-transparent shadow-none border-0 hover:bg-transparent hover:border-0 hover:shadow-none`

  const getArrowPositioning = () => {
    return {
      left: '-left-7',
      right: '-right-7',
    }
  }

  const positioning = getArrowPositioning()

  return (
    <div className="relative">
      <Swiper
        onSwiper={swiper => {
          swiperRef.current = swiper
          onSwiper?.(swiper)
          syncEdges(swiper)
        }}
        onSlideChange={handleSlideChange}
        // Com `slidesPerView="auto"`, o último passo só encosta a faixa no fim
        // sem trocar o slide ativo (não há `slideChange`): as bordas também
        // atualizam o estado das setas.
        onReachBeginning={syncEdges}
        onReachEnd={syncEdges}
        onFromEdge={syncEdges}
        // Com `watchOverflow` (padrão do Swiper), a faixa trava quando tudo
        // cabe na tela: início e fim ao mesmo tempo.
        onLock={syncEdges}
        onUnlock={syncEdges}
        slidesPerView={slidesPerView}
        slidesPerGroup={slidesPerGroup}
        spaceBetween={spaceBetween}
        speed={speed ?? VELOCIDADE_PADRAO}
        breakpoints={breakpoints}
        pagination={showPagination ? { clickable: true } : false}
        modules={[Pagination]}
        className={className}
      >
        {Array.isArray(children) ? (
          children.map((child, index) => (
            <SwiperSlide key={index}>{child}</SwiperSlide>
          ))
        ) : (
          <SwiperSlide>{children}</SwiperSlide>
        )}
      </Swiper>

      {showArrows && (
        <>
          <Button
            type="button"
            onClick={handlePrevious}
            className={`${getArrowClasses()} ${positioning.left}`}
            disabled={isBeginning}
            aria-label="Slide anterior"
          >
            <ChevronLeftIcon
              className={`h-7 w-7 ${isBeginning ? 'text-muted-foreground cursor-not-allowed' : 'text-foreground '}`}
            />
          </Button>

          <Button
            type="button"
            onClick={handleNext}
            className={`${getArrowClasses()} ${positioning.right}`}
            disabled={isEnd}
            aria-label="Próximo slide"
          >
            <ChevronRightIcon
              className={`h-7 w-7 ${isEnd ? 'text-muted-foreground cursor-not-allowed' : 'text-foreground '}`}
            />
          </Button>
        </>
      )}

      <style jsx global>{`
        .swiper-pagination {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 4px;
          height: 10px;
        }
        .swiper-pagination {
          position: relative !important;
          bottom: auto !important;
          margin-top: 1rem !important;
        }
        .swiper-pagination-bullet { 
          background: var(--terciary);
          height: 6px;
          width: 6px;
          opacity: 1;
          margin: 0 !important;
        }
        .swiper-pagination-bullet-active {
          background: var(--foreground);
        }
      `}</style>
    </div>
  )
}
