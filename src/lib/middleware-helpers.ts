import { type NextRequest, NextResponse } from 'next/server'
import { REDIRECT_WHEN_SESSION_EXPIRED_ROUTE } from '../constants/url'
import {
  getAccessTokenCookieConfig,
  getIdTokenCookieConfig,
  getRefreshTokenCookieConfig,
} from './auth-cookie-config'
import {
  accessNeedsRefresh,
  refreshAccessToken,
  refreshStillValid,
} from './token-refresh'

export const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(), payment=(), usb=()'

export const CROSS_ORIGIN_RESOURCE_POLICY = 'same-site'

export function applySecurityHeaders(
  response: NextResponse,
  contentSecurityPolicy: string
): NextResponse {
  response.headers.set('Content-Security-Policy', contentSecurityPolicy)
  response.headers.set('Permissions-Policy', PERMISSIONS_POLICY)
  response.headers.set(
    'Cross-Origin-Resource-Policy',
    CROSS_ORIGIN_RESOURCE_POLICY
  )
  return response
}

export type SessionRenewal =
  | { action: 'none' }
  | { action: 'redirect'; response: NextResponse }
  | { action: 'dead' }

const RENEW_SKIP_PATHS = new Set(['/sessao-expirada', '/encerrar-sessao'])

function writeSessionCookies(
  response: NextResponse,
  tokens: { accessToken: string; refreshToken: string; idToken?: string }
) {
  response.cookies.set(
    'access_token',
    tokens.accessToken,
    getAccessTokenCookieConfig(tokens.refreshToken)
  )
  response.cookies.set(
    'refresh_token',
    tokens.refreshToken,
    getRefreshTokenCookieConfig(tokens.refreshToken)
  )
  if (tokens.idToken) {
    response.cookies.set(
      'id_token',
      tokens.idToken,
      getIdTokenCookieConfig(tokens.refreshToken)
    )
  }
}

/**
 * Access vencido (ou a menos de 60 s) com refresh ainda válido vira um 307
 * para a mesma URL, com os cookies novos. O render seguinte lê o access
 * novo; `NextResponse.next()` deixaria o Server Component no JWT velho.
 *
 * `dead` é sessão que não dá mais para renovar. Quem chama manda as rotas
 * protegidas (e a home / cursos, que já tratavam assim) para
 * `/sessao-expirada`. Página pública segue anônima: um cookie velho não
 * tira o cidadão do Sapucaí ou da busca.
 *
 * Falha de rede não é `dead`: `/sessao-expirada` revoga o refresh.
 */
export async function evaluateSessionRenewal(
  request: NextRequest,
  contentSecurityPolicyHeaderValue: string
): Promise<SessionRenewal> {
  const path = request.nextUrl.pathname
  if (RENEW_SKIP_PATHS.has(path)) return { action: 'none' }

  const accessToken = request.cookies.get('access_token')?.value
  const refreshToken = request.cookies.get('refresh_token')?.value

  if (!accessToken && !refreshToken) return { action: 'none' }
  if (accessToken && !accessNeedsRefresh(accessToken)) return { action: 'none' }
  if (!refreshToken || !refreshStillValid(refreshToken)) {
    return { action: 'dead' }
  }

  const refreshed = await refreshAccessToken(refreshToken)
  if (!refreshed.success || !refreshed.accessToken) {
    if (refreshed.failureKind === 'transient') return { action: 'none' }
    console.error('[AUTH_MIDDLEWARE] Token refresh rejected', {
      path,
      error: refreshed.error,
    })
    return { action: 'dead' }
  }

  const refreshToStore = refreshed.newRefreshToken ?? refreshToken
  const session = {
    accessToken: refreshed.accessToken,
    refreshToken: refreshToStore,
    idToken: refreshed.newIdToken,
  }

  // Token novo ainda dentro da folga: um 307 voltaria a renovar para sempre.
  // Grava os cookies na ida à sessão expirada para o logout revogar o refresh
  // que o Keycloak acabou de emitir.
  if (accessNeedsRefresh(refreshed.accessToken)) {
    console.error(
      '[AUTH_MIDDLEWARE] Refreshed access token is still too short',
      { path }
    )
    const response = redirectToSessionExpired(
      request,
      contentSecurityPolicyHeaderValue
    )
    writeSessionCookies(response, session)
    return { action: 'redirect', response }
  }

  const response = NextResponse.redirect(request.nextUrl.clone(), 307)
  writeSessionCookies(response, session)
  applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
  response.headers.set('Cache-Control', 'private, no-store')

  console.log('[AUTH_MIDDLEWARE] Token refreshed successfully', {
    path,
    hasNewRefreshToken: !!refreshed.newRefreshToken,
  })

  return { action: 'redirect', response }
}

export function redirectToSessionExpired(
  request: NextRequest,
  contentSecurityPolicyHeaderValue: string
): NextResponse {
  const redirectUrl = request.nextUrl.clone()
  redirectUrl.pathname = REDIRECT_WHEN_SESSION_EXPIRED_ROUTE
  const response = NextResponse.redirect(redirectUrl)
  applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}
