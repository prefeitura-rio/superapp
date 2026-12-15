import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  ACCESS_REFRESH_LEEWAY_SECONDS,
  accessNeedsRefresh,
  refreshAccessToken,
  refreshStillValid,
  SESSION_COOKIE_MAX_AGE_FALLBACK,
  sessionCookieMaxAge,
} from '../token-refresh'

function jwtWithExp(exp: number): string {
  return ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify({ exp })), 'sig'].join(
    '.'
  )
}

describe('accessNeedsRefresh', () => {
  const t = 1_800_000_000

  test('sem token, ilegível, vencido ou dentro da folga', () => {
    expect(accessNeedsRefresh(undefined, t)).toBe(true)
    expect(accessNeedsRefresh('nao-e-jwt', t)).toBe(true)
    expect(accessNeedsRefresh(jwtWithExp(t - 1), t)).toBe(true)
    expect(
      accessNeedsRefresh(jwtWithExp(t + ACCESS_REFRESH_LEEWAY_SECONDS), t)
    ).toBe(true)
  })

  test('com mais de 60 s de vida, não renova', () => {
    expect(
      accessNeedsRefresh(jwtWithExp(t + ACCESS_REFRESH_LEEWAY_SECONDS + 1), t)
    ).toBe(false)
  })
})

describe('refreshStillValid', () => {
  const t = 1_800_000_000

  test('só um JWT com exp no futuro', () => {
    expect(refreshStillValid(undefined, t)).toBe(false)
    expect(refreshStillValid('opaco', t)).toBe(false)
    expect(refreshStillValid(jwtWithExp(t), t)).toBe(false)
    expect(refreshStillValid(jwtWithExp(t + 86_400), t)).toBe(true)
  })
})

describe('sessionCookieMaxAge', () => {
  test('usa o que resta no exp e cai em 1 dia sem exp', () => {
    const t = 1_800_000_000
    expect(sessionCookieMaxAge(undefined, t)).toBe(
      SESSION_COOKIE_MAX_AGE_FALLBACK
    )
    expect(sessionCookieMaxAge('opaco', t)).toBe(
      SESSION_COOKIE_MAX_AGE_FALLBACK
    )
    expect(sessionCookieMaxAge(jwtWithExp(t + 100), t)).toBe(100)
    expect(sessionCookieMaxAge(jwtWithExp(t - 5), t)).toBe(0)
  })
})

describe('refreshAccessToken', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  function stubKeycloak() {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/rio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
    vi.stubEnv('IDENTIDADE_CARIOCA_CLIENT_SECRET', 'segredo')
  }

  test('sem configuração do client, não chama o Keycloak e não mata a sessão', async () => {
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL', '')
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', '')
    vi.stubEnv('IDENTIDADE_CARIOCA_CLIENT_SECRET', '')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const result = await refreshAccessToken('refresh')

    expect(result).toMatchObject({ success: false, failureKind: 'transient' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('200 devolve os tokens novos', async () => {
    stubKeycloak()
    const fetchMock = vi.fn(
      async (_url: string, _init: { body: URLSearchParams }) =>
        Response.json({
          access_token: 'access-novo',
          refresh_token: 'refresh-novo',
          id_token: 'id-novo',
        })
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await refreshAccessToken('refresh-atual')

    expect(result).toEqual({
      success: true,
      accessToken: 'access-novo',
      newRefreshToken: 'refresh-novo',
      newIdToken: 'id-novo',
    })
    const call = fetchMock.mock.calls[0]
    if (!call) throw new Error('expected a token request')
    expect(call[1].body.get('grant_type')).toBe('refresh_token')
    expect(call[1].body.get('refresh_token')).toBe('refresh-atual')
    expect(call[0]).toBe(
      'https://auth.example.gov.br/realms/rio/protocol/openid-connect/token'
    )
  })

  test('400 invalid_grant encerra a sessão; 500 e rede não', async () => {
    stubKeycloak()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ error: 'invalid_grant' }, { status: 400 })
      )
      .mockResolvedValueOnce(Response.json({ error: 'down' }, { status: 503 }))
      .mockRejectedValueOnce(new Error('network'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(refreshAccessToken('a')).resolves.toMatchObject({
      success: false,
      failureKind: 'invalid',
      error: 'invalid_grant',
    })
    await expect(refreshAccessToken('b')).resolves.toMatchObject({
      success: false,
      failureKind: 'transient',
    })
    await expect(refreshAccessToken('c')).resolves.toMatchObject({
      success: false,
      failureKind: 'transient',
      error: 'Network error during token refresh',
    })
  })

  test('duas chamadas com o mesmo refresh compartilham um único POST', async () => {
    stubKeycloak()
    let release: (response: Response) => void = () => {}
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>(resolve => {
          release = resolve
        })
    )
    vi.stubGlobal('fetch', fetchMock)

    const first = refreshAccessToken('refresh-compartilhado')
    const second = refreshAccessToken('refresh-compartilhado')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    release(
      Response.json({
        access_token: 'access-unico',
        refresh_token: 'refresh-unico',
      })
    )
    const [a, b] = await Promise.all([first, second])

    expect(a).toEqual(b)
    expect(a.accessToken).toBe('access-unico')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
