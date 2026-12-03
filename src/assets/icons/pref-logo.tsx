import type { CSSProperties, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface PrefLogoProps
  extends Pick<HTMLAttributes<HTMLSpanElement>, 'aria-hidden'> {
  className?: string
  /** Cor do logo (ex.: `var(--primary)`, `white`). */
  fill?: string
  style?: CSSProperties
}

/**
 * Logo "Pref RIO" pintado na cor de `fill`.
 *
 * A forma vem da máscara `public/pref-logo-mask.png` (classe `pref-logo-mask`
 * em `globals.css`). Antes era um SVG com um PNG de 867×336 em base64 dentro
 * do componente: ~45 KB comprimidos no JS de todas as páginas, baixados antes
 * da primeira pintura e contados no LCP do celular.
 *
 * Decorativo: quem precisa de nome (o link do cabeçalho) põe o `aria-label`.
 */
export const PrefLogo = ({
  className,
  fill = 'currentColor',
  style,
  'aria-hidden': ariaHidden = true,
}: PrefLogoProps) => {
  return (
    <span
      aria-hidden={ariaHidden}
      className={cn('pref-logo-mask inline-block h-[19px] w-12', className)}
      // A cor é dinâmica (prop `fill`): só ela fica inline.
      style={{ backgroundColor: fill, ...style }}
    />
  )
}
