import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PrefLogo } from '../pref-logo'

/**
 * O logo virou uma máscara CSS (`public/pref-logo-mask.png`) pintada pela cor
 * de `fill`. Antes era um SVG com PNG em base64 (~45 KB no JS de toda página).
 */
describe('PrefLogo', () => {
  it('pinta a máscara do logo com a cor de `fill`', () => {
    const { container } = render(<PrefLogo fill="var(--primary)" />)

    const logo = container.firstElementChild as HTMLElement
    expect(logo).toHaveClass('pref-logo-mask')
    expect(logo.style.backgroundColor).toBe('var(--primary)')
  })

  it('é decorativo por padrão (quem precisa de nome é o link em volta)', () => {
    const { container } = render(<PrefLogo fill="white" />)

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })

  it('mantém o tamanho do SVG antigo (48×19) quando ninguém define outro', () => {
    const { container } = render(<PrefLogo />)

    expect(container.firstElementChild).toHaveClass('h-[19px]', 'w-12')
  })

  it('o tamanho passado em `className` substitui o padrão', () => {
    const { container } = render(<PrefLogo className="h-8 w-20" />)

    const logo = container.firstElementChild
    expect(logo).toHaveClass('h-8', 'w-20')
    expect(logo).not.toHaveClass('h-[19px]', 'w-12')
  })

  it('não carrega mais imagem embutida no componente', () => {
    const { container } = render(<PrefLogo fill="white" />)

    expect(container.innerHTML).not.toContain('base64')
    expect(container.querySelector('svg')).toBeNull()
  })
})
