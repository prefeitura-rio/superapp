import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOGIN_MARKER_COOKIE } from '@/lib/analytics/login-marker'
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_VERSION,
  serializeCookieConsent,
} from '@/lib/cookie-consent/consent'
import { LOGIN_LOOP_COOKIE } from '@/lib/login-loop-guard'
import { GET } from '../route'

// JWT com nome, CPF e e-mail no payload: nada disso pode sair no marcador.
const ACCESS_TOKEN = [
  'eyJhbGciOiJIUzI1NiJ9',
  btoa(
    JSON.stringify({
      name: 'Maria da Silva',
      preferred_username: '12345678901',
      email: 'maria@example.com',
    })
  ),
  'assinatura',
].join('.')

function callbackRequest(consent?: { analytics: boolean }) {
  const headers = new Headers()
  if (consent) {
    headers.set(
      'cookie',
      `${COOKIE_CONSENT_COOKIE}=${serializeCookieConsent({
        version: COOKIE_CONSENT_VERSION,
        updatedAt: '2026-11-26T12:00:00.000Z',
        ...consent,
      })}`
    )
  }
  return new NextRequest(
    'http://localhost:3000/api/auth/callback/keycloak?code=abc&state=%2Fcarteira',
    { headers }
  )
}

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
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({ access_token: ACCESS_TOKEN, refresh_token: 'refresh' })
    )
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('callback do Keycloak — marcador de login para o GA', () => {
  it('sem consentimento de análise não cria o marcador', async () => {
    const res = await GET(callbackRequest())

    expect(res.headers.get('location')).toBe('http://localhost:3000/carteira')
    expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
    expect(res.cookies.get(LOGIN_MARKER_COOKIE)).toBeUndefined()
  })

  it('com recusa de análise não cria o marcador', async () => {
    const res = await GET(callbackRequest({ analytics: false }))

    expect(res.cookies.get(LOGIN_MARKER_COOKIE)).toBeUndefined()
  })

  it('com consentimento cria o marcador sem nenhum dado pessoal', async () => {
    const res = await GET(callbackRequest({ analytics: true }))

    const marker = res.cookies.get(LOGIN_MARKER_COOKIE)
    expect(marker?.value).toBe('1')
    const setCookie = res.headers.get('set-cookie') ?? ''
    for (const pii of ['Maria', '12345678901', '123.456.789-01', 'maria@']) {
      expect(setCookie).not.toContain(pii)
    }
  })
})

describe('callback do Keycloak — id_token do logout (PREF-755)', () => {
  it('guarda o id_token em cookie httpOnly com a vida do access_token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          access_token: ACCESS_TOKEN,
          refresh_token: 'refresh',
          id_token: 'id.token.sintetico',
        })
      )
    )

    const res = await GET(callbackRequest())

    const cookie = res.cookies.get('id_token')
    expect(cookie?.value).toBe('id.token.sintetico')
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.maxAge).toBe(10 * 60 * 60)
    expect(cookie?.path).toBe('/')
  })

  it('sem id_token na resposta do Keycloak, não cria o cookie', async () => {
    const res = await GET(callbackRequest())

    expect(res.cookies.get('id_token')).toBeUndefined()
  })
})

describe('callback do Keycloak — trava de loop de login (PREF-768)', () => {
  function callbackWithLoopCount(count?: string) {
    const headers = new Headers()
    if (count !== undefined) {
      headers.set('cookie', `${LOGIN_LOOP_COOKIE}=${count}`)
    }
    return new NextRequest(
      'http://localhost:3000/api/auth/callback/keycloak?code=abc&state=%2Fservicos%2Fcursos%2Fmeus-cursos',
      { headers }
    )
  }

  it('o primeiro retorno segue para a página de volta e começa a contagem', async () => {
    const res = await GET(callbackWithLoopCount())

    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/servicos/cursos/meus-cursos'
    )
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.value).toBe('1')
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.maxAge).toBe(60)
  })

  it('o segundo retorno na janela ainda segue para a página de volta', async () => {
    const res = await GET(callbackWithLoopCount('1'))

    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/servicos/cursos/meus-cursos'
    )
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.value).toBe('2')
  })

  it('o terceiro retorno na janela vai para a home, logado, e zera a contagem', async () => {
    const res = await GET(callbackWithLoopCount('2'))

    expect(res.headers.get('location')).toBe('http://localhost:3000/')
    expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.maxAge).toBe(0)
  })

  it('valor inválido no cookie conta como primeiro retorno', async () => {
    const res = await GET(callbackWithLoopCount('abc'))

    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/servicos/cursos/meus-cursos'
    )
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.value).toBe('1')
  })
})
