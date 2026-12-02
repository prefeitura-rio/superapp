import type { NextRequest, NextResponse } from 'next/server'
import { AUTH_COOKIE_CONFIG } from './auth-cookie-config'

const KEYCLOAK_LOGOUT_TIMEOUT_MS = 5000

const AUTH_COOKIE_NAMES = ['access_token', 'refresh_token', 'id_token'] as const

/**
 * Resultado da revogação do refresh token no Keycloak, para telemetria.
 * Nenhum resultado impede o logout local.
 */
export type KeycloakRevokeResult =
  | 'revoked'
  | 'rejected'
  | 'error'
  | 'missing_credentials'

export async function logoutFromKeycloak(
  refreshToken: string
): Promise<KeycloakRevokeResult> {
  const logoutUrl = `${process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL}/logout`
  const clientId = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID
  const clientSecret = process.env.IDENTIDADE_CARIOCA_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    console.error('Missing Keycloak client ID or secret')
    return 'missing_credentials'
  }

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  })
  try {
    const response = await fetch(logoutUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
      signal: AbortSignal.timeout(KEYCLOAK_LOGOUT_TIMEOUT_MS),
    })
    if (!response.ok) {
      console.error(`Keycloak logout failed with status ${response.status}`)
      return 'rejected'
    }
    return 'revoked'
  } catch (e) {
    console.error('Error logging out from Keycloak:', e)
    return 'error'
  }
}

/**
 * Apaga os cookies de sessão com os mesmos atributos usados para criá-los
 * (`AUTH_COOKIE_CONFIG`). Se um dia o `domain` for ativado lá, a remoção
 * continua batendo com o cookie original; com atributos diferentes o
 * navegador manteria o cookie antigo.
 */
export function clearAuthCookies(
  response: NextResponse,
  options: { keepIdToken?: boolean } = {}
): NextResponse {
  for (const name of AUTH_COOKIE_NAMES) {
    if (name === 'id_token' && options.keepIdToken) continue
    response.cookies.set(name, '', { ...AUTH_COOKIE_CONFIG, maxAge: 0 })
  }
  return response
}

/**
 * `true` quando o navegador está só pré-carregando a URL (prefetch,
 * prerender, sugestões da barra de endereço), e não navegando de fato.
 * Endpoints de logout por GET não devem ter efeito nesses casos.
 */
export function isSpeculativeRequest(request: NextRequest): boolean {
  const secPurpose = request.headers.get('sec-purpose')?.toLowerCase() ?? ''
  const purpose = request.headers.get('purpose')?.toLowerCase() ?? ''
  const xMoz = request.headers.get('x-moz')?.toLowerCase() ?? ''
  return (
    secPurpose.includes('prefetch') ||
    secPurpose.includes('prerender') ||
    purpose === 'prefetch' ||
    xMoz === 'prefetch'
  )
}

const OIDC_PATH_SUFFIX = '/protocol/openid-connect'

function issuerFromBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, '')
  return trimmed.endsWith(OIDC_PATH_SUFFIX)
    ? trimmed.slice(0, -OIDC_PATH_SUFFIX.length)
    : trimmed
}

function readIssuer(idToken: string): string | null {
  const payload = idToken.split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const json = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    const { iss } = JSON.parse(json) as { iss?: unknown }
    return typeof iss === 'string' ? iss : null
  } catch {
    return null
  }
}

/**
 * `true` quando o `iss` do `id_token` é o emissor configurado em
 * `NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL`. Só lê o payload, não valida a
 * assinatura: quem valida é o Keycloak. Serve para não mandar um `id_token`
 * de outro emissor (por exemplo, um cookie da v1 depois da troca para a v2),
 * porque o Keycloak responde 400 a um `id_token_hint` que não reconhece.
 */
function isIdTokenFromIssuer(idToken: string, baseUrl: string): boolean {
  return readIssuer(idToken) === issuerFromBaseUrl(baseUrl)
}

/**
 * URL do logout do Keycloak por navegação de topo. Ao contrário do
 * `logoutFromKeycloak`, encerra a sessão SSO pelo cookie do Keycloak, então
 * funciona mesmo depois que o refresh token expirou.
 *
 * Depois do logout o Keycloak leva o navegador a `postLogoutRedirectUri`, que
 * por padrão é a home. O destino vem sempre do ambiente (home ou logout do
 * Gov.br), nunca da requisição. `null` quando o Keycloak ou o destino não
 * estão configurados no ambiente.
 *
 * Sem `id_token_hint`, o Keycloak 18+ (Identidade Carioca v2) mostra uma tela
 * de confirmação e só aceita URIs cadastradas em "Valid post logout redirect
 * URIs". Com o `id_token` da sessão como `idTokenHint` o logout é direto,
 * mesmo com o token já expirado (testado na v2 de staging em 02/12/2026). Um
 * `id_token_hint` que o Keycloak não reconhece derruba o logout com erro 400,
 * na v1 e na v2; por isso o hint só vai quando o `iss` do token é o emissor
 * configurado (um cookie da v1 não vai para a v2). Sem hint (sessões antigas
 * ou emissor diferente), a URL é a mesma de antes. O `id_token` só vai nesta
 * URL de logout (ver `docs/logout-sincronizado-1746.md`).
 */
/**
 * URL http(s) absoluta, ou `null`. `localhost:3000` (sem esquema) o parser
 * trata como esquema `localhost:`; o Keycloak devolve isso no `Location` e o
 * navegador não sai da página de logout.
 */
export function absoluteHttpUrl(value: string | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

export function buildKeycloakLogoutUrl(
  postLogoutRedirectUri?: string,
  idTokenHint?: string
): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL?.trim()
  const redirectUri = absoluteHttpUrl(
    postLogoutRedirectUri ?? process.env.NEXT_PUBLIC_HOME_URL
  )
  if (!baseUrl || !redirectUri) return null

  const params = new URLSearchParams()
  const clientId = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID
  if (clientId) params.set('client_id', clientId)
  if (idTokenHint && isIdTokenFromIssuer(idTokenHint, baseUrl)) {
    params.set('id_token_hint', idTokenHint)
  }
  params.set('post_logout_redirect_uri', redirectUri)

  return `${baseUrl}/logout?${params.toString()}`
}
