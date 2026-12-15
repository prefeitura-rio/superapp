import { cookies } from 'next/headers'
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

type CookieWriter = {
  get: (name: string) => { value: string } | undefined
  set: (name: string, value: string, options?: unknown) => unknown
}

/**
 * No render, `cookies().set` é a função `callable` do proxy selado: lança
 * antes de gravar. Renovar nesse ponto rotacionaria o refresh no Keycloak
 * sem persistir o novo, e o próximo request reutilizaria o antigo.
 */
function canPersistAuthCookies(store: CookieWriter): boolean {
  return store.set.name !== 'callable'
}

/**
 * Access token do cidadão para encaminhar a uma API.
 *
 * Se o access está perto de vencer e o refresh ainda vale, renova — mas só
 * quando dá para gravar o cookie (Route Handler ou Server Action). No
 * Server Component o middleware já respondeu 307 com o token novo; aqui a
 * renovação é o caminho das rotas `/api`, que o matcher não cobre.
 */
export async function getCitizenAccessToken(): Promise<string | undefined> {
  const cookieStore = (await cookies()) as CookieWriter
  const accessToken = cookieStore.get('access_token')?.value
  const refreshToken = cookieStore.get('refresh_token')?.value

  if (accessToken && !accessNeedsRefresh(accessToken)) return accessToken
  if (!refreshToken || !refreshStillValid(refreshToken)) return accessToken
  if (!canPersistAuthCookies(cookieStore)) return accessToken

  const refreshed = await refreshAccessToken(refreshToken)
  if (!refreshed.success || !refreshed.accessToken) return accessToken

  const refreshToStore = refreshed.newRefreshToken ?? refreshToken
  try {
    cookieStore.set(
      'access_token',
      refreshed.accessToken,
      getAccessTokenCookieConfig(refreshToStore)
    )
    cookieStore.set(
      'refresh_token',
      refreshToStore,
      getRefreshTokenCookieConfig(refreshToStore)
    )
    if (refreshed.newIdToken) {
      cookieStore.set(
        'id_token',
        refreshed.newIdToken,
        getIdTokenCookieConfig(refreshToStore)
      )
    }
  } catch (error) {
    console.error('[AUTH] Could not persist refreshed session cookies', {
      error: error instanceof Error ? error.message : 'unknown',
    })
  }

  return refreshed.accessToken
}
