import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { middleware } from '../middleware'

function requestFor(path: string): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'))
}

function redirectTarget(response: Response | undefined): string | null {
  return response?.headers.get('location') ?? null
}

function jwtWithExp(exp: number): string {
  return ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify({ exp })), 'sig'].join(
    '.'
  )
}

const now = () => Math.floor(Date.now() / 1000)

function stubKeycloak(fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
    'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
  )
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
  vi.stubEnv('IDENTIDADE_CARIOCA_CLIENT_SECRET', 'segredo')
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
    'http://localhost:3000/api/auth/callback/keycloak'
  )
  vi.stubGlobal('fetch', fetchMock)
}

describe('middleware — renovação do access token', () => {
  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
    vi.stubEnv('IDENTIDADE_CARIOCA_CLIENT_SECRET', 'segredo')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/api/auth/callback/keycloak'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  function sessionOn(
    path: string,
    access: string | undefined,
    refresh: string
  ) {
    const request = requestFor(path)
    if (access) request.cookies.set('access_token', access)
    request.cookies.set('refresh_token', refresh)
    return request
  }

  test('access vencido e refresh válido na página pública vira 307 com cookies novos', async () => {
    const access = jwtWithExp(now() + 300)
    const refresh = jwtWithExp(now() + 86_400)
    const fetchMock = vi.fn(
      async (_url: string, _init: { body: URLSearchParams }) =>
        Response.json({
          access_token: access,
          refresh_token: refresh,
          id_token: 'id-novo',
        })
    )
    stubKeycloak(fetchMock)

    const response = await middleware(
      sessionOn(
        '/servicos/trabalho?utm=1',
        jwtWithExp(now() - 5),
        jwtWithExp(now() + 3_600)
      )
    )

    expect(response?.status).toBe(307)
    const location = new URL(redirectTarget(response) ?? '')
    expect(location.pathname).toBe('/servicos/trabalho')
    expect(location.searchParams.get('utm')).toBe('1')
    expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
    expect(response?.cookies.get('access_token')?.value).toBe(access)
    expect(response?.cookies.get('refresh_token')?.value).toBe(refresh)
    expect(response?.cookies.get('id_token')?.value).toBe('id-novo')
    const maxAge = response?.cookies.get('refresh_token')?.maxAge ?? 0
    expect(maxAge).toBeGreaterThan(86_000)
    expect(maxAge).toBeLessThanOrEqual(86_400)
    const call = fetchMock.mock.calls[0]
    if (!call) throw new Error('expected a token request')
    expect(call[1].body.get('grant_type')).toBe('refresh_token')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('sem access cookie, refresh válido numa rota protegida renova em vez de ir ao login', async () => {
    const access = jwtWithExp(now() + 300)
    const fetchMock = vi.fn(async () =>
      Response.json({
        access_token: access,
        refresh_token: jwtWithExp(now() + 86_400),
      })
    )
    stubKeycloak(fetchMock)

    const response = await middleware(
      sessionOn('/meu-perfil', undefined, jwtWithExp(now() + 86_400))
    )

    expect(response?.status).toBe(307)
    expect(new URL(redirectTarget(response) ?? '').pathname).toBe('/meu-perfil')
    expect(redirectTarget(response)).not.toContain('auth.example.gov.br')
    expect(response?.cookies.get('access_token')?.value).toBe(access)
  })

  test('access com folga não chama o Keycloak', async () => {
    const fetchMock = vi.fn()
    stubKeycloak(fetchMock)
    const request = requestFor('/meu-perfil')
    request.cookies.set('access_token', jwtWithExp(now() + 300))

    const response = await middleware(request)

    expect(redirectTarget(response)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('refresh vencido na home vai para sessão expirada sem chamar o Keycloak', async () => {
    const fetchMock = vi.fn()
    stubKeycloak(fetchMock)

    const response = await middleware(
      sessionOn('/', jwtWithExp(now() - 5), jwtWithExp(now() - 5))
    )

    expect(redirectTarget(response)).toContain('/sessao-expirada')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('invalid_grant encerra a sessão; erro de rede não', async () => {
    const refresh = jwtWithExp(now() + 86_400)
    const rejected = vi.fn(async () =>
      Response.json({ error: 'invalid_grant' }, { status: 400 })
    )
    stubKeycloak(rejected)

    const dead = await middleware(
      sessionOn('/meu-perfil', jwtWithExp(now() - 5), refresh)
    )
    expect(redirectTarget(dead)).toContain('/sessao-expirada')

    const down = vi.fn(async () => {
      throw new Error('network')
    })
    vi.stubGlobal('fetch', down)
    const kept = await middleware(
      sessionOn('/meu-perfil', jwtWithExp(now() - 5), refresh)
    )
    expect(redirectTarget(kept)).toBeNull()
    expect(down).toHaveBeenCalledTimes(1)
  })

  test('página pública que não exige sessão continua no ar com refresh morto', async () => {
    const fetchMock = vi.fn()
    stubKeycloak(fetchMock)

    const response = await middleware(
      sessionOn(
        '/servicos/trabalho',
        jwtWithExp(now() - 5),
        jwtWithExp(now() - 5)
      )
    )

    expect(redirectTarget(response)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('/encerrar-sessao não renova nem manda para sessão expirada', async () => {
    const fetchMock = vi.fn()
    stubKeycloak(fetchMock)

    const response = await middleware(
      sessionOn(
        '/encerrar-sessao',
        jwtWithExp(now() - 5),
        jwtWithExp(now() + 86_400)
      )
    )

    expect(redirectTarget(response)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('access novo ainda curto demais vai para sessão expirada, sem loop', async () => {
    const refresh = jwtWithExp(now() + 86_400)
    const fetchMock = vi.fn(async () =>
      Response.json({
        access_token: jwtWithExp(now() + 30),
        refresh_token: refresh,
      })
    )
    stubKeycloak(fetchMock)

    const response = await middleware(
      sessionOn('/meu-perfil', jwtWithExp(now() - 5), jwtWithExp(now() + 3_600))
    )

    expect(redirectTarget(response)).toContain('/sessao-expirada')
    expect(new URL(redirectTarget(response) ?? '').pathname).not.toBe(
      '/meu-perfil'
    )
    expect(response?.cookies.get('refresh_token')?.value).toBe(refresh)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('access dentro da folga de 60 s renova antes de vencer', async () => {
    const access = jwtWithExp(now() + 300)
    const fetchMock = vi.fn(async () =>
      Response.json({
        access_token: access,
        refresh_token: jwtWithExp(now() + 86_400),
      })
    )
    stubKeycloak(fetchMock)

    const response = await middleware(
      sessionOn('/', jwtWithExp(now() + 30), jwtWithExp(now() + 86_400))
    )

    expect(response?.status).toBe(307)
    expect(new URL(redirectTarget(response) ?? '').pathname).toBe('/')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
