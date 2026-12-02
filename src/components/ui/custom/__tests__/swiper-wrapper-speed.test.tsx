import { render } from '@testing-library/react'
import type { Swiper as SwiperType } from 'swiper/types'
import { describe, expect, it } from 'vitest'
import { SwiperWrapper } from '../swiper-wrapper'

/**
 * Usa o Swiper real (sem mock de `swiper/react`): o que importa é a instância
 * montada receber a velocidade nova quando a prop `speed` muda depois da
 * montagem, como acontece com `prefers-reduced-motion`, que só é lido no
 * cliente, depois da hidratação (DEV-920).
 */
function montar(speed: number | undefined) {
  let instancia: SwiperType | null = null
  const slides = ['a', 'b', 'c'].map(id => <div key={id}>{id}</div>)
  const resultado = render(
    <SwiperWrapper
      speed={speed}
      onSwiper={swiper => {
        instancia = swiper
      }}
    >
      {slides}
    </SwiperWrapper>
  )
  const rerender = (novaSpeed: number | undefined) =>
    resultado.rerender(
      <SwiperWrapper
        speed={novaSpeed}
        onSwiper={swiper => {
          instancia = swiper
        }}
      >
        {slides}
      </SwiperWrapper>
    )
  return {
    rerender,
    speed: () => (instancia as SwiperType | null)?.params.speed,
  }
}

describe('SwiperWrapper: prop speed na instância real do Swiper', () => {
  it('sem speed, a instância usa a velocidade padrão do Swiper (300 ms)', () => {
    const { speed } = montar(undefined)
    expect(speed()).toBe(300)
  })

  it('speed 0 depois da montagem chega à instância já montada', () => {
    const { rerender, speed } = montar(undefined)
    expect(speed()).toBe(300)

    rerender(0)

    expect(speed()).toBe(0)
  })

  it('voltar de 0 para omitido restaura a velocidade padrão', () => {
    const { rerender, speed } = montar(0)
    expect(speed()).toBe(0)

    rerender(undefined)

    expect(speed()).toBe(300)
  })
})
