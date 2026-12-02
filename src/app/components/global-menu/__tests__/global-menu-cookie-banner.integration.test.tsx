import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CookieConsent } from '@/components/cookie-consent'
import { setGlobalMenuOpen } from '@/hooks/use-global-menu-open'
import { server } from '@/test/mocks/server'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}))

import MenuPage from '@/app/(app)/menu/page'
import { GlobalMenuTrigger } from '../global-menu-trigger'

/**
 * O menu global (a página /menu) cobre a tela e o banner de cookies fica por
 * cima dele: visível, esconderia itens do menu. Por isso o banner some
 * enquanto o menu está na tela e volta quando a pessoa sai dele. O banner é
 * do layout: continua montado enquanto a rota troca da tela para o menu e de
 * volta.
 */
type Rota = 'tela' | 'menu'

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const page = (rota: Rota) => (
    <QueryClientProvider client={client}>
      {rota === 'tela' ? (
        <GlobalMenuTrigger />
      ) : (
        <MenuPage searchParams={Promise.resolve({ from: '/' })} />
      )}
      <CookieConsent />
    </QueryClientProvider>
  )
  const { rerender } = render(page('tela'))
  return {
    user: userEvent.setup(),
    goTo: (rota: Rota) => rerender(page(rota)),
  }
}

const banner = () =>
  screen.getByRole('region', { name: 'Consentimento de cookies', hidden: true })

function clearCookies() {
  for (const row of document.cookie.split(';')) {
    const name = row.split('=')[0]?.trim()
    if (name) document.cookie = `${name}=; Path=/; Max-Age=0`
  }
}

beforeEach(() => {
  // Visitante que ainda não escolheu: o banner aparece.
  clearCookies()
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
    'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
  )
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
    'http://localhost:3000/auth/callback'
  )
  server.use(
    http.get('/api/user/header', () =>
      HttpResponse.json({
        isLoggedIn: false,
        userName: '',
        userCpf: '',
        userAvatarUrl: null,
        userAvatarName: null,
      })
    )
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
  act(() => setGlobalMenuOpen(false))
})

describe('Menu global × banner de cookies', () => {
  it('o banner aparece com o menu fechado', async () => {
    renderPage()

    expect(
      await screen.findByRole('region', { name: 'Consentimento de cookies' })
    ).not.toHaveClass('hidden')
    expect(screen.getByRole('link', { name: 'Menu' })).toHaveAttribute(
      'href',
      '/menu?from=%2F'
    )
  })

  it('o banner some enquanto o menu está na tela e volta ao sair dele', async () => {
    const { goTo } = renderPage()
    await screen.findByRole('region', { name: 'Consentimento de cookies' })

    goTo('menu')
    await screen.findByRole('button', { name: 'Fechar menu' })
    expect(banner()).toHaveClass('hidden')

    goTo('tela')
    expect(banner()).not.toHaveClass('hidden')
    expect(
      within(banner()).getAllByRole('button', { name: 'Apenas essenciais' })
        .length
    ).toBeGreaterThan(0)
  })

  it('se o menu sai da tela por outra navegação, o banner volta (não fica oculto até recarregar)', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const page = (comMenu: boolean) => (
      <QueryClientProvider client={client}>
        {comMenu && <MenuPage searchParams={Promise.resolve({ from: '/' })} />}
        <CookieConsent />
      </QueryClientProvider>
    )
    const { rerender } = render(page(true))
    await screen.findByRole('button', { name: 'Fechar menu' })
    expect(banner()).toHaveClass('hidden')

    // Ex.: um item do menu leva a uma tela sem o Header Global.
    rerender(page(false))

    expect(
      screen.queryByRole('button', { name: 'Fechar menu' })
    ).not.toBeInTheDocument()
    expect(banner()).not.toHaveClass('hidden')
  })

  it('o banner mantém o estado: recusado com o menu fechado, não volta ao abrir e fechar o menu', async () => {
    const { user, goTo } = renderPage()
    const region = await screen.findByRole('region', {
      name: 'Consentimento de cookies',
    })

    await user.click(
      within(region).getAllByRole('button', { name: 'Apenas essenciais' })[0]
    )
    goTo('menu')
    await screen.findByRole('button', { name: 'Fechar menu' })
    goTo('tela')

    // Recusado, o banner é desmontado; abrir e fechar o menu não o traz de
    // volta.
    expect(
      screen.queryByRole('region', {
        name: 'Consentimento de cookies',
        hidden: true,
      })
    ).not.toBeInTheDocument()
  })
})
