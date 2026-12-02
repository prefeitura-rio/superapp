import { Drama, Drum, Music, Sparkles, Star } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Ícones de Carnaval do banner do Sapucaí Acessível, nas cores do handoff do
 * Figma. Posições como as do hero da página (`HeroDecoracao`), longe do texto,
 * do botão e dos indicadores.
 */
const icons = [
  {
    Icon: Music,
    className: 'top-3 left-[60%] size-4 text-sapucai-icone-rosa md:size-5',
  },
  {
    Icon: Sparkles,
    className:
      'bottom-3 left-[62%] size-4 text-sapucai-icone-amarelo md:size-5',
  },
  {
    Icon: Star,
    className:
      'top-2 right-2 size-3 text-sapucai-icone-lilas md:top-4 md:right-6 md:size-4',
  },
  {
    Icon: Drama,
    className:
      'right-3 bottom-2 size-4 text-sapucai-icone-verde md:right-8 md:size-6',
  },
  {
    Icon: Drum,
    className:
      'hidden text-sapucai-titulo md:top-6 md:left-[52%] md:block md:size-5',
  },
]

export function HomeBannerCarnaval() {
  return (
    <span
      aria-hidden="true"
      data-testid="home-banner-carnaval"
      className="pointer-events-none absolute inset-0"
    >
      {icons.map(({ Icon, className }) => (
        <Icon
          key={className}
          focusable="false"
          strokeWidth={1.5}
          className={cn('absolute', className)}
        />
      ))}
    </span>
  )
}
