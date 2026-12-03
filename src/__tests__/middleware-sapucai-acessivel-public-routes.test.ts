import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { middleware } from '../middleware'

function requestFor(path: string): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'))
}

function redirectTarget(response: Response | undefined): string | null {
  return response?.headers.get('location') ?? null
}

function rewriteTarget(response: Response | undefined): string | null {
  return response?.headers.get('x-middleware-rewrite') ?? null
}

const validToken = [
  'eyJhbGciOiJIUzI1NiJ9',
  btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })),
  'assinatura',
].join('.')

const sapucaiPaths = [
  '/sapucai-acessivel',
  '/sapucai-acessivel/antes-de-ir',
  '/sapucai-acessivel/como-chegar',
  '/sapucai-acessivel/como-chegar/trem',
  '/sapucai-acessivel/na-sapucai',
  '/sapucai-acessivel/como-voltar',
]

// DEV-866 — o Sapucaí Acessível é público: logado e deslogado abrem a rota
// direto, sem passar pelo login do Keycloak.
describe('middleware — rotas públicas do Sapucaí Acessível (DEV-866)', () => {
  beforeEach(() => {
    // A flag da feature (quando existir) fica ligada: aqui só importa a regra de login.
    vi.stubEnv('FEATURE_SAPUCAI_ACESSIVEL', 'true')
    // Se a rota caísse no login, o `buildAuthUrl` montaria o redirect com estas variáveis.
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/auth/callback'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test.each(sapucaiPaths)(
    '%s sem login segue para a página, com cache público',
    async path => {
      const response = await middleware(requestFor(path))

      expect(redirectTarget(response)).toBeNull()
      expect(rewriteTarget(response)).toBeNull()
      expect(response?.headers.get('Cache-Control')).toBe(
        'public, max-age=120, stale-while-revalidate=300'
      )
    }
  )

  test.each(sapucaiPaths)('%s com login segue para a página', async path => {
    const request = requestFor(path)
    request.cookies.set('access_token', validToken)

    const response = await middleware(request)

    expect(redirectTarget(response)).toBeNull()
    expect(rewriteTarget(response)).toBeNull()
  })

  test('com login e token expirado não manda para o login nem para a sessão expirada', async () => {
    const request = requestFor('/sapucai-acessivel')
    request.cookies.set('access_token', 'nao-e-jwt')

    const response = await middleware(request)

    expect(redirectTarget(response)).toBeNull()
  })

  test.each(['/sapucai-acessivel-outra', '/sapucai'])(
    '%s não é coberta pela regra e continua exigindo login',
    async path => {
      const response = await middleware(requestFor(path))

      expect(response?.status).toBe(307)
      expect(redirectTarget(response)).toContain('auth.example.gov.br')
    }
  )
})
