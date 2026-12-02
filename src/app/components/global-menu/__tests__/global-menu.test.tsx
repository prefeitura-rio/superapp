import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const pathname = vi.fn<() => string | null>()

vi.mock('next/navigation', () => ({
  usePathname: () => pathname(),
}))

import { GlobalMenuTrigger } from '../global-menu-trigger'

/**
 * O Menu do Header Global é um link para a página /menu (o conteúdo do menu
 * é testado em src/app/(app)/menu/__tests__/page.test.tsx). Ele leva a rota
 * atual em `from`, para o convite de login do menu voltar a ela.
 */
beforeEach(() => {
  pathname.mockReturnValue('/termos-de-uso/empregos')
})

describe('GlobalMenuTrigger', () => {
  it('o Menu é um link para /menu com a página atual em from', () => {
    render(<GlobalMenuTrigger />)

    const menu = screen.getByRole('link', { name: 'Menu' })
    const href = new URL(menu.getAttribute('href') ?? '', 'http://localhost')
    expect(href.pathname).toBe('/menu')
    expect(href.searchParams.get('from')).toBe('/termos-de-uso/empregos')
    // Não é mais o botão que abria o diálogo.
    expect(
      screen.queryByRole('button', { name: 'Menu' })
    ).not.toBeInTheDocument()
  })

  it('rota com caracteres especiais vai codificada em from', () => {
    pathname.mockReturnValue('/servicos/categoria/saúde&lazer')
    render(<GlobalMenuTrigger />)

    const href = screen.getByRole('link', { name: 'Menu' }).getAttribute('href')
    expect(href).toBe(
      `/menu?from=${encodeURIComponent('/servicos/categoria/saúde&lazer')}`
    )
    expect(
      new URL(href ?? '', 'http://localhost').searchParams.get('from')
    ).toBe('/servicos/categoria/saúde&lazer')
  })

  it('sem rota conhecida, from é a home', () => {
    pathname.mockReturnValue(null)
    render(<GlobalMenuTrigger />)

    expect(screen.getByRole('link', { name: 'Menu' })).toHaveAttribute(
      'href',
      '/menu?from=%2F'
    )
  })

  it('mantém o estado focused do handoff e aceita classes de quem o usa', () => {
    render(<GlobalMenuTrigger className="ml-2" />)

    expect(screen.getByRole('link', { name: 'Menu' })).toHaveClass(
      'bg-card',
      'hover:bg-secondary',
      'active:bg-secondary',
      'ml-2'
    )
  })
})
