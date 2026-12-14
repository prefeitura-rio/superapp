import { jwtDecode } from 'jwt-decode'

/**
 * Renova o access token quando falta este tanto, ou menos, para o `exp`.
 * O access de staging dura 5 minutos; 60 s deixa margem para o relógio e para
 * a request que ainda vai usar o token.
 */
export const ACCESS_REFRESH_LEEWAY_SECONDS = 60

/** Quando o refresh não é um JWT com `exp`, o cookie vive um dia. */
export const SESSION_COOKIE_MAX_AGE_FALLBACK = 24 * 60 * 60

const REFRESH_TIMEOUT_MS = 5_000

export type RefreshFailureKind = 'invalid' | 'transient'

export interface TokenRefreshResult {
  success: boolean
  accessToken?: string
  newRefreshToken?: string
  newIdToken?: string
  error?: string
  /** `invalid` encerra a sessão. `transient` (rede, 5xx) não. */
  failureKind?: RefreshFailureKind
}

interface JwtExp {
  exp?: number
}

const refreshFlights = new Map<string, Promise<TokenRefreshResult>>()

export function readJwtExp(token: string): number | null {
  try {
    const decoded = jwtDecode<JwtExp>(token)
    return typeof decoded.exp === 'number' ? decoded.exp : null
  } catch {
    return null
  }
}

/**
 * Access ausente, ilegível, vencido ou dentro da folga de 60 s.
 * Quem chama decide o que fazer quando não há refresh.
 */
export function accessNeedsRefresh(
  token: string | undefined,
  now = Math.floor(Date.now() / 1000)
): boolean {
  if (!token) return true
  const exp = readJwtExp(token)
  if (exp === null) return true
  return exp - now <= ACCESS_REFRESH_LEEWAY_SECONDS
}

/**
 * O refresh deste realm é um JWT. Sem `exp`, ou com `exp` no passado, não
 * dá para renovar — chamar o Keycloak só atrasaria a ida à sessão expirada.
 */
export function refreshStillValid(
  token: string | undefined,
  now = Math.floor(Date.now() / 1000)
): boolean {
  if (!token) return false
  const exp = readJwtExp(token)
  if (exp === null) return false
  return exp > now
}

/**
 * `maxAge` do cookie a partir do `exp` do refresh que vamos gravar.
 * Cada renovação rotaciona o refresh e empurra o `exp` mais um dia; o cookie
 * tem de acompanhar, senão o browser apaga um token que ainda vale.
 */
export function sessionCookieMaxAge(
  refreshToken: string | undefined,
  now = Math.floor(Date.now() / 1000)
): number {
  if (!refreshToken) return SESSION_COOKIE_MAX_AGE_FALLBACK
  const exp = readJwtExp(refreshToken)
  if (exp === null) return SESSION_COOKIE_MAX_AGE_FALLBACK
  return Math.max(exp - now, 0)
}

function failureKindForStatus(status: number): RefreshFailureKind {
  if (status === 400 || status === 401) return 'invalid'
  return 'transient'
}

async function readOAuthErrorCode(
  response: Response
): Promise<string | undefined> {
  try {
    const body: unknown = await response.json()
    if (
      body &&
      typeof body === 'object' &&
      'error' in body &&
      typeof body.error === 'string'
    ) {
      return body.error
    }
  } catch {
    return undefined
  }
  return undefined
}

async function refreshAccessTokenOnce(
  refreshToken: string
): Promise<TokenRefreshResult> {
  const baseUrl = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL
  const clientId = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID
  const clientSecret = process.env.IDENTIDADE_CARIOCA_CLIENT_SECRET

  if (!baseUrl || !clientId || !clientSecret) {
    return {
      success: false,
      error: 'Missing Keycloak client configuration',
      failureKind: 'transient',
    }
  }

  try {
    const response = await fetch(`${baseUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
      cache: 'no-store',
    })

    if (!response.ok) {
      const errorCode = await readOAuthErrorCode(response)
      console.error('[TOKEN_REFRESH] Keycloak rejected the refresh', {
        status: response.status,
        error: errorCode,
      })
      return {
        success: false,
        error: errorCode ?? 'Failed to refresh token',
        failureKind: failureKindForStatus(response.status),
      }
    }

    const data = await response.json()
    if (typeof data.access_token !== 'string' || !data.access_token) {
      return {
        success: false,
        error: 'Refresh response missing access token',
        failureKind: 'transient',
      }
    }

    return {
      success: true,
      accessToken: data.access_token,
      newRefreshToken:
        typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
      newIdToken: typeof data.id_token === 'string' ? data.id_token : undefined,
    }
  } catch {
    return {
      success: false,
      error: 'Network error during token refresh',
      failureKind: 'transient',
    }
  }
}

/**
 * Uma renovação em voo por refresh token, neste processo. Dois callers com o
 * mesmo refresh (middleware e `/api`, ou duas abas no mesmo isolate) não
 * rotacionam o token duas vezes.
 */
export function refreshAccessToken(
  refreshToken: string
): Promise<TokenRefreshResult> {
  const existing = refreshFlights.get(refreshToken)
  if (existing) return existing

  const flight = refreshAccessTokenOnce(refreshToken).finally(() => {
    refreshFlights.delete(refreshToken)
  })
  refreshFlights.set(refreshToken, flight)
  return flight
}
