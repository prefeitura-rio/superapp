import { type NextRequest, NextResponse } from 'next/server'
import {
  decodeOAuthStateCookie,
  encodeOAuthStateCookie,
  generateOAuthState,
  getOAuthStateCookieConfig,
  getOAuthStateCookieName,
} from './oauth-state'

/**
 * URL do endpoint de autorização do Keycloak da Identidade Carioca com o
 * `state` do login (ver `oauth-state.ts`). `scope=openid` faz o Keycloak
 * devolver o id_token, que o logout usa como `id_token_hint`; sem ele, a v2 só
 * devolve o access_token. O gov.br só vira o destino direto em produção
 * (`NEXT_PUBLIC_USE_GOVBR_HINT`).
 */
export function buildKeycloakAuthorizationUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID!,
    redirect_uri: process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI!,
    response_type: 'code',
    scope: 'openid',
    state,
  })

  if (process.env.NEXT_PUBLIC_USE_GOVBR_HINT === 'true') {
    params.set('kc_idp_hint', 'govbr')
  }

  return `${process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL}/auth?${params.toString()}`
}

/**
 * Redireciona (307) ao login do Keycloak gravando o cookie do `state` e da
 * página de volta. É o único ponto que monta a URL de login: o middleware e
 * `GET /api/auth/login` passam por aqui, e as páginas e os botões de entrar
 * apontam para essa rota (`buildAuthUrl`).
 *
 * Um `state` íntegro que já está no cookie (outro login começado há pouco, em
 * outra aba ou numa requisição paralela) é reaproveitado e renovado, para que
 * o último redirect não invalide o login em andamento. Ele continua secreto
 * (httpOnly, `__Host-`) e o callback o apaga depois do uso. A resposta leva
 * `Set-Cookie`, então nunca pode ir para o cache.
 */
export function redirectToKeycloakLogin(
  request: NextRequest,
  returnPath?: string | null
): NextResponse {
  const current = decodeOAuthStateCookie(
    request.cookies.get(getOAuthStateCookieName())?.value
  )
  const state = current?.state ?? generateOAuthState()

  const response = NextResponse.redirect(buildKeycloakAuthorizationUrl(state))
  response.headers.set('Cache-Control', 'private, no-store')
  response.cookies.set(
    getOAuthStateCookieName(),
    encodeOAuthStateCookie(state, returnPath),
    getOAuthStateCookieConfig()
  )
  return response
}

/** Apaga o cookie do `state` (uso único: o callback o consome quando bate). */
export function clearOAuthStateCookie(response: NextResponse): NextResponse {
  response.cookies.set(getOAuthStateCookieName(), '', {
    ...getOAuthStateCookieConfig(),
    maxAge: 0,
  })
  return response
}
