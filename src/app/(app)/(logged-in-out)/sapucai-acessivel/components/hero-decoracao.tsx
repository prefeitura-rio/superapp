import { Drama, Drum, Music, Sparkles, Star } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Círculos concêntricos atrás da ilustração, do maior para o menor, como no
 * banner da home (`home-banner-slide.tsx`): o centro acompanha o da ilustração
 * (83% no mobile, 75% a partir de 768px).
 */
const circulos = [
  { tamanho: 'size-60 md:size-105', fundo: 'bg-white/25' },
  { tamanho: 'size-42.5 md:size-75', fundo: 'bg-white/35' },
  { tamanho: 'size-25 md:size-45', fundo: 'bg-white/45' },
]

/**
 * Ícones de Carnaval espalhados pelo hero, longe do texto. Posições em
 * porcentagem para acompanhar a largura do hero nas três faixas do Figma.
 */
const icones = [
  { Icone: Music, posicao: 'top-3 left-[60%] size-4 md:size-5' },
  { Icone: Sparkles, posicao: 'bottom-3 left-[62%] size-4 md:size-5' },
  {
    Icone: Star,
    posicao: 'top-2 right-2 size-3 md:top-4 md:right-6 md:size-4',
  },
  { Icone: Drama, posicao: 'bottom-2 right-3 size-4 md:right-8 md:size-6' },
  { Icone: Drum, posicao: 'hidden md:block md:top-6 md:left-[52%] md:size-5' },
]

/**
 * Padrão decorativo do hero do Sapucaí Acessível ("Ícones de Carnaval +
 * círculos" no handoff do Figma). Fica num componente só para ser trocado pelo
 * SVG exportado do Figma sem mexer no layout. Todo ele é decorativo
 * (`aria-hidden`).
 */
export function HeroDecoracao() {
  return (
    <span
      aria-hidden="true"
      data-testid="sapucai-hero-decoracao"
      className="pointer-events-none absolute inset-0"
    >
      {circulos.map(circulo => (
        <span
          key={circulo.tamanho}
          className={cn(
            'absolute top-1/2 left-[83%] -translate-x-1/2 -translate-y-1/2 rounded-full md:left-[75%]',
            circulo.tamanho,
            circulo.fundo
          )}
        />
      ))}
      {icones.map(({ Icone, posicao }) => (
        <Icone
          key={posicao}
          focusable="false"
          strokeWidth={1.5}
          className={cn('absolute text-sapucai-titulo/25', posicao)}
        />
      ))}
    </span>
  )
}
