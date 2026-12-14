import { cookies } from 'next/headers'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { getCitizenAccessToken } from '../citizen-access-token'

function jwtWithExp(exp: number): string {
  return ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify({ exp })), 'sig'].join(
    '.'
  )
}

const now = () => Math.floor(Date.now() / 1000)

function mockJar(options: {
  access?: string
  refresh?: string
  sealed?: boolean
}) {
  const set = vi.fn()
  if (options.sealed) {
    Object.defineProperty(set, 'name', { value: 'callable' })
  }
  vi.mocked(cookies).mockImplementation((async () => ({
    get: (name: string) => {
      if (name === 'access_token' && options.access) {
        return { name, value: options.access }
      }
      if (name === 'refresh_token' && options.refresh) {
        return { name, value: options.refresh }
      }
      return undefined
    },
    set,
    delete: vi.fn(),
  })) as never)
  return set
}

describe('getCitizenAccessToken', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.mocked(cookies).mockImplementation((() => ({
      get: vi.fn((name: string) => {
        if (name === 'access_token') return { value: 'mock-access-token' }
        return undefined
      }),
      set: vi.fn(),
      delete: vi.fn(),
    })) as never)
  })

  test('access com folga volta direto, sem Keycloak', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const fresh = jwtWithExp(now() + 300)
    mockJar({ access: fresh })

    await expect(getCitizenAccessToken()).resolves.toBe(fresh)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('access vencido sem refresh devolve o cookie atual', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    mockJar({ access: 'access-velho' })

    await expect(getCitizenAccessToken()).resolves.toBe('access-velho')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('no render (cookies selados) não rotaciona o refresh', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const expired = jwtWithExp(now() - 10)
    mockJar({
      access: expired,
      refresh: jwtWithExp(now() + 86_400),
      sealed: true,
    })

    await expect(getCitizenAccessToken()).resolves.toBe(expired)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('em route handler renova e grava os cookies', async () => {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/rio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
    vi.stubEnv('IDENTIDADE_CARIOCA_CLIENT_SECRET', 'segredo')
    const access = jwtWithExp(now() + 300)
    const refresh = jwtWithExp(now() + 86_400)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          access_token: access,
          refresh_token: refresh,
          id_token: 'id-novo',
        })
      )
    )
    const set = mockJar({
      access: jwtWithExp(now() - 10),
      refresh: jwtWithExp(now() + 3_600),
    })

    await expect(getCitizenAccessToken()).resolves.toBe(access)
    expect(set).toHaveBeenCalledWith(
      'access_token',
      access,
      expect.objectContaining({ httpOnly: true })
    )
    expect(set).toHaveBeenCalledWith(
      'refresh_token',
      refresh,
      expect.objectContaining({ httpOnly: true })
    )
    expect(set).toHaveBeenCalledWith(
      'id_token',
      'id-novo',
      expect.objectContaining({ httpOnly: true })
    )
  })
})
