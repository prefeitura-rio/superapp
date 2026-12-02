import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { restoreBrowser, stubBrowser } from '@/test/browser-brands'
import { LogoutOverlay } from '../logout-overlay'

const GOVBR_LOGOUT_PREFIX =
  'https://sso.example.gov.br/logout?post_logout_redirect_uri='
const SF_LOGOUT_URL =
  'https://1746.example.rio/solicitacaovforcesite/secur/logout.jsp'

describe('LogoutOverlay', () => {
  const assign = vi.fn()
  const fetchMock = vi.fn()
  const originalLocation = window.location

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_GOVBR_BASE_URL', 'https://sso.example.gov.br/')
    vi.stubEnv('NEXT_PUBLIC_HOME_URL', 'https://app.example.rio/')
    vi.stubEnv('NEXT_PUBLIC_1746_LOGOUT_URL', SF_LOGOUT_URL)
    stubBrowser('chrome')
    assign.mockReset()
    fetchMock.mockReset()
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign },
    })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    restoreBrowser()
    Reflect.deleteProperty(document, 'prerendering')
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
    document.body.innerHTML = ''
  })

  function govbrIframe() {
    return document.querySelector<HTMLIFrameElement>(
      `iframe[src^="${GOVBR_LOGOUT_PREFIX}"]`
    )
  }

  function setPrerendering(value: boolean) {
    Object.defineProperty(document, 'prerendering', {
      configurable: true,
      get: () => value,
    })
  }

  it('no mount, no Chrome, encerra 1746 e Gov.br e vai para o sso-logout uma vez', async () => {
    render(<LogoutOverlay />)
    expect(
      screen.getByRole('heading', { name: 'Encerrando sessão' })
    ).toBeInTheDocument()

    await waitFor(() => expect(govbrIframe()).not.toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout')
    expect(fetchMock).toHaveBeenCalledWith(SF_LOGOUT_URL, {
      mode: 'no-cors',
      credentials: 'include',
      cache: 'no-store',
      signal: expect.any(AbortSignal),
    })
    expect(assign).not.toHaveBeenCalled()

    fireEvent.load(govbrIframe() as HTMLIFrameElement)

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/api/auth/sso-logout')
    )
    expect(assign).toHaveBeenCalledTimes(1)
    expect(
      fetchMock.mock.calls.filter(([url]) => url === '/api/auth/logout')
    ).toHaveLength(1)
  })

  it('fora do Chrome vai para o sso-logout/govbr, sem iframe', async () => {
    restoreBrowser()
    render(<LogoutOverlay />)

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/api/auth/sso-logout/govbr')
    )
    expect(assign).toHaveBeenCalledTimes(1)
    expect(document.querySelector('iframe')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(SF_LOGOUT_URL, expect.any(Object))
  })

  it('se a API de logout falhar, segue para o 1746 e o sso-logout', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockImplementation((url: string) =>
      url === '/api/auth/logout'
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(new Response(null, { status: 204 }))
    )
    render(<LogoutOverlay />)

    await waitFor(() => expect(govbrIframe()).not.toBeNull())
    expect(fetchMock).toHaveBeenCalledWith(SF_LOGOUT_URL, expect.any(Object))

    fireEvent.load(govbrIframe() as HTMLIFrameElement)

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/api/auth/sso-logout')
    )
  })

  it('não inicia o logout enquanto a página está em prerender', async () => {
    setPrerendering(true)
    render(<LogoutOverlay />)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()

    setPrerendering(false)
    document.dispatchEvent(new Event('prerenderingchange'))

    await waitFor(() => expect(govbrIframe()).not.toBeNull())
    expect(
      fetchMock.mock.calls.filter(([url]) => url === '/api/auth/logout')
    ).toHaveLength(1)

    document.dispatchEvent(new Event('prerenderingchange'))
    fireEvent.load(govbrIframe() as HTMLIFrameElement)

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/api/auth/sso-logout')
    )
    expect(assign).toHaveBeenCalledTimes(1)
  })
})
