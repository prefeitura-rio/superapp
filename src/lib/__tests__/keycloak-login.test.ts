import { NextRequest, NextResponse } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildKeycloakAuthorizationUrl,
  clearOAuthStateCookie,
  redirectToKeycloakLogin,
} from '../keycloak-login'
import {
  decodeOAuthStateCookie,
  generateOAuthState,
  getOAuthStateCookieName,
  isWellFormedOAuthState,
} from '../oauth-state'

const COOKIE = getOAuthStateCookieName()

function requestWithCookie(value?: string) {
  const headers = new Headers()
  if (value !== undefined) {
    headers.set('cookie', `${COOKIE}=${encodeURIComponent(value)}`)
  }
  return new NextRequest('http://localhost:3000/qualquer', { headers })
}

function stateOf(response: NextResponse) {
  const location = new URL(response.headers.get('location') ?? '')
  return {
    location,
    queryState: location.searchParams.get('state'),
    cookie: decodeOAuthStateCookie(response.cookies.get(COOKIE)?.value),
  }
}

beforeEach(() => {
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
    'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
  )
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
    'https://app.example.rio/api/auth/callback/keycloak'
  )
  vi.stubEnv('NEXT_PUBLIC_USE_GOVBR_HINT', undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('buildKeycloakAuthorizationUrl', () => {
  it('pede code com scope openid (id_token do logout) e leva o state', () => {
    const state = generateOAuthState()

    const url = new URL(buildKeycloakAuthorizationUrl(state))

    expect(url.origin + url.pathname).toBe(
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect/auth'
    )
    expect(url.searchParams.get('client_id')).toBe('superapp')
    expect(url.searchParams.get('redirect_uri')).toBe(
      'https://app.example.rio/api/auth/callback/keycloak'
    )
    expect(url.searchParams.get('response_type')).toBe('code')
    expect(url.searchParams.get('scope')).toBe('openid')
    expect(url.searchParams.get('state')).toBe(state)
    expect(url.searchParams.has('kc_idp_hint')).toBe(false)
  })

  it('manda direto ao gov.br só com NEXT_PUBLIC_USE_GOVBR_HINT=true (produção)', () => {
    vi.stubEnv('NEXT_PUBLIC_USE_GOVBR_HINT', 'true')

    const url = new URL(buildKeycloakAuthorizationUrl(generateOAuthState()))

    expect(url.searchParams.get('kc_idp_hint')).toBe('govbr')
  })
})

describe('redirectToKeycloakLogin', () => {
  it('307 ao /auth com state aleatório, guardado no cookie junto da página de volta', () => {
    const response = redirectToKeycloakLogin(
      requestWithCookie(),
      '/meu-perfil?aba=2'
    )

    expect(response.status).toBe(307)
    const { location, queryState, cookie } = stateOf(response)
    expect(location.host).toBe('auth.example.gov.br')
    expect(isWellFormedOAuthState(queryState)).toBe(true)
    expect(cookie).toEqual({
      state: queryState,
      returnPath: '/meu-perfil?aba=2',
    })
  })

  it('o cookie é httpOnly, Lax, Path=/ e vive 30 minutos', () => {
    const response = redirectToKeycloakLogin(requestWithCookie(), '/')

    expect(response.cookies.get(COOKIE)).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 1800,
    })
  })

  it('a resposta com Set-Cookie nunca vai para o cache', () => {
    const response = redirectToKeycloakLogin(requestWithCookie(), '/')

    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  })

  it('o state da URL não revela a página de volta', () => {
    const { queryState } = stateOf(
      redirectToKeycloakLogin(requestWithCookie(), '/meu-perfil')
    )

    expect(queryState).not.toContain('meu-perfil')
  })

  it('cada ida ao login sem cookie gera um state novo', () => {
    const states = new Set(
      Array.from(
        { length: 50 },
        () =>
          stateOf(redirectToKeycloakLogin(requestWithCookie(), '/')).queryState
      )
    )

    expect(states.size).toBe(50)
  })

  it('reaproveita o state íntegro de um login em andamento e troca a página de volta', () => {
    const state = generateOAuthState()

    const { queryState, cookie } = stateOf(
      redirectToKeycloakLogin(requestWithCookie(`${state}./antiga`), '/nova')
    )

    expect(queryState).toBe(state)
    expect(cookie).toEqual({ state, returnPath: '/nova' })
  })

  it.each(['lixo', '/meu-perfil', `${'x'.repeat(10)}./meu-perfil`])(
    'cookie malformado (%s) não é reaproveitado',
    value => {
      const { queryState, cookie } = stateOf(
        redirectToKeycloakLogin(requestWithCookie(value), '/')
      )

      expect(isWellFormedOAuthState(queryState)).toBe(true)
      expect(cookie?.state).toBe(queryState)
    }
  )

  it('página de volta fora do app não entra no cookie', () => {
    for (const returnPath of [
      'https://evil.example/',
      '//evil.example',
      '/\\evil',
      undefined,
      null,
    ]) {
      const { cookie } = stateOf(
        redirectToKeycloakLogin(requestWithCookie(), returnPath)
      )

      expect(cookie?.returnPath).toBeNull()
    }
  })
})

describe('clearOAuthStateCookie', () => {
  it('apaga o cookie com os mesmos atributos, para o navegador aceitar a remoção', () => {
    const response = clearOAuthStateCookie(
      NextResponse.redirect('http://localhost:3000/')
    )

    expect(response.cookies.get(COOKIE)).toMatchObject({
      value: '',
      maxAge: 0,
      httpOnly: true,
      path: '/',
    })
  })
})
