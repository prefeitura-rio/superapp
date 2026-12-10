import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  decodeOAuthStateCookie,
  getOAuthStateCookieName,
  isWellFormedOAuthState,
} from '@/lib/oauth-state'
import { GET } from '../route'

const COOKIE = getOAuthStateCookieName()

function loginRequest(query = '', headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost:3000/api/auth/login${query}`, {
    headers,
  })
}

beforeEach(() => {
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
    'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
  )
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
    'http://localhost:3000/api/auth/callback/keycloak'
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('GET /api/auth/login (DEV-1103)', () => {
  it('307 ao /auth do Keycloak com state aleatório e o mesmo valor no cookie httpOnly', async () => {
    const res = await GET(loginRequest('?returnUrl=%2Fmeu-perfil'))

    expect(res.status).toBe(307)
    const location = new URL(res.headers.get('location') ?? '')
    expect(location.host).toBe('auth.example.gov.br')
    expect(location.pathname).toBe('/realms/idrio/protocol/openid-connect/auth')
    expect(location.searchParams.get('response_type')).toBe('code')
    expect(location.searchParams.get('scope')).toBe('openid')

    const state = location.searchParams.get('state')
    expect(isWellFormedOAuthState(state)).toBe(true)
    const cookie = res.cookies.get(COOKIE)
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.maxAge).toBe(1800)
    expect(decodeOAuthStateCookie(cookie?.value)).toEqual({
      state,
      returnPath: '/meu-perfil',
    })
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
  })

  it('a página de volta não aparece na URL do Keycloak', async () => {
    const res = await GET(loginRequest('?returnUrl=%2Fmeu-perfil'))

    expect(res.headers.get('location')).not.toContain('meu-perfil')
  })

  it('cada chamada sem cookie gera um state diferente', async () => {
    const first = await GET(loginRequest())
    const second = await GET(loginRequest())

    const state = (res: Response) =>
      new URL(res.headers.get('location') ?? '').searchParams.get('state')
    expect(state(first)).not.toBe(state(second))
  })

  it.each([
    ['URL externa', '?returnUrl=https%3A%2F%2Fevil.example%2F'],
    ['//host', '?returnUrl=%2F%2Fevil.example'],
    ['barra invertida', '?returnUrl=%2F%5Cevil.example'],
    ['quebra de linha', '?returnUrl=%2Fok%0D%0ASet-Cookie%3Ax%3D1'],
    ['sem returnUrl', ''],
  ])(
    'página de volta inválida (%s) é descartada: o login termina na home',
    async (_, query) => {
      const res = await GET(loginRequest(query))

      expect(res.status).toBe(307)
      const cookie = decodeOAuthStateCookie(res.cookies.get(COOKIE)?.value)
      expect(cookie).not.toBeNull()
      expect(cookie?.returnPath).toBeNull()
      expect(res.headers.get('location')).not.toContain('evil')
    }
  )

  it('o returnUrl nunca vira destino do redirect (não é open redirect)', async () => {
    const res = await GET(
      loginRequest('?returnUrl=https%3A%2F%2Fevil.example%2F')
    )

    expect(new URL(res.headers.get('location') ?? '').host).toBe(
      'auth.example.gov.br'
    )
  })

  it.each([
    ['sec-purpose: prefetch', { 'sec-purpose': 'prefetch' }],
    ['purpose: prefetch', { purpose: 'prefetch' }],
    [
      'sec-purpose: prefetch;prerender',
      { 'sec-purpose': 'prefetch;prerender' },
    ],
  ])(
    'pré-carregamento do navegador (%s): 503 sem cookie nem redirect',
    async (_, headers) => {
      const res = await GET(loginRequest('?returnUrl=%2Fmeu-perfil', headers))

      expect(res.status).toBe(503)
      expect(res.headers.get('location')).toBeNull()
      expect(res.headers.get('set-cookie')).toBeNull()
      expect(res.headers.get('Cache-Control')).toBe('no-store')
    }
  )

  it.each([
    ['RSC', { rsc: '1' }],
    ['Next-Router-Prefetch', { 'next-router-prefetch': '1' }],
  ])(
    'requisição do roteador do Next.js (%s): 204 sem cookie, para o Next navegar de verdade',
    async (_, headers) => {
      const res = await GET(loginRequest('?returnUrl=%2Fmeu-perfil', headers))

      expect(res.status).toBe(204)
      expect(res.headers.get('location')).toBeNull()
      expect(res.headers.get('set-cookie')).toBeNull()
      expect(res.headers.get('Cache-Control')).toBe('no-store')
    }
  )

  it('um pré-carregamento não troca o state de um login em andamento', async () => {
    const started = await GET(loginRequest('?returnUrl=%2Fcarteira'))
    const cookieValue = started.cookies.get(COOKIE)?.value ?? ''

    const prefetch = await GET(
      loginRequest('?returnUrl=%2Fmeu-perfil', {
        'sec-purpose': 'prefetch',
        cookie: `${COOKIE}=${encodeURIComponent(cookieValue)}`,
      })
    )

    expect(prefetch.headers.get('set-cookie')).toBeNull()
  })

  it('em produção grava __Host-oauth_state com Secure', async () => {
    vi.stubEnv('NODE_ENV', 'production')

    const res = await GET(loginRequest('?returnUrl=%2Fmeu-perfil'))

    const setCookie = res.headers.get('set-cookie') ?? ''
    expect(setCookie).toMatch(/^__Host-oauth_state=/)
    expect(setCookie).toMatch(/Secure/i)
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).not.toMatch(/Domain=/i)
  })
})
