import { cookies } from 'next/headers'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { POST } from '../route'

function jwtWithExp(exp: number): string {
  return ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify({ exp })), 'sig'].join(
    '.'
  )
}

const now = () => Math.floor(Date.now() / 1000)

function mockJar(access?: string, refresh?: string) {
  const set = vi.fn()
  vi.mocked(cookies).mockImplementation((async () => ({
    get: (name: string) => {
      if (name === 'access_token' && access) return { name, value: access }
      if (name === 'refresh_token' && refresh) return { name, value: refresh }
      return undefined
    },
    set,
    delete: vi.fn(),
  })) as never)
  return set
}

describe('POST /api/auth/refresh', () => {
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

  test('sem refresh válido responde 401 sem chamar o Keycloak', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    mockJar(jwtWithExp(now() - 5), jwtWithExp(now() - 5))

    const response = await POST()

    expect(response.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('access com folga não rotaciona o refresh', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const set = mockJar(jwtWithExp(now() + 300), jwtWithExp(now() + 86_400))

    const response = await POST()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      refreshed: false,
    })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(set).not.toHaveBeenCalled()
  })

  test('access vencido e refresh válido grava os cookies novos', async () => {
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
        Response.json({ access_token: access, refresh_token: refresh })
      )
    )
    mockJar(jwtWithExp(now() - 5), jwtWithExp(now() + 3_600))

    const response = await POST()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      refreshed: true,
    })
    expect(response.cookies.get('access_token')).toMatchObject({
      value: access,
      httpOnly: true,
      path: '/',
    })
    expect(response.cookies.get('refresh_token')?.value).toBe(refresh)
    const maxAge = response.cookies.get('refresh_token')?.maxAge ?? 0
    expect(maxAge).toBeGreaterThan(86_000)
    expect(maxAge).toBeLessThanOrEqual(86_400)
  })

  test('falha de rede responde 503 e não trata como sessão morta', async () => {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/rio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
    vi.stubEnv('IDENTIDADE_CARIOCA_CLIENT_SECRET', 'segredo')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network')
      })
    )
    mockJar(jwtWithExp(now() - 5), jwtWithExp(now() + 86_400))

    const response = await POST()

    expect(response.status).toBe(503)
  })
})
