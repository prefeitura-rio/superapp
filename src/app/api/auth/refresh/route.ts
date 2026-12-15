import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  getAccessTokenCookieConfig,
  getIdTokenCookieConfig,
  getRefreshTokenCookieConfig,
} from '@/lib/auth-cookie-config'
import {
  accessNeedsRefresh,
  refreshAccessToken,
  refreshStillValid,
} from '@/lib/token-refresh'

/**
 * Renova o access token se ele está vencido ou a menos de 60 s do `exp`.
 * Com folga, responde sucesso sem chamar o Keycloak — não rotaciona o refresh.
 *
 * POST /api/auth/refresh
 * Response: { success: true, refreshed: boolean } | { error: string }
 */

export const dynamic = 'force-dynamic'
export const revalidate = 0

function noStore(response: NextResponse) {
  response.headers.set(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate'
  )
  response.headers.set('Pragma', 'no-cache')
  response.headers.set('Expires', '0')
  return response
}

export async function POST() {
  try {
    const cookieStore = await cookies()
    const accessToken = cookieStore.get('access_token')?.value
    const refreshToken = cookieStore.get('refresh_token')?.value

    if (!refreshToken || !refreshStillValid(refreshToken)) {
      console.warn('[REFRESH_ENDPOINT] Refresh token missing or expired')
      return noStore(
        NextResponse.json({ error: 'No refresh token found' }, { status: 401 })
      )
    }

    if (accessToken && !accessNeedsRefresh(accessToken)) {
      return noStore(
        NextResponse.json({
          success: true,
          refreshed: false,
          message: 'Access token still valid',
        })
      )
    }

    const refreshResult = await refreshAccessToken(refreshToken)

    if (!refreshResult.success || !refreshResult.accessToken) {
      if (refreshResult.failureKind === 'transient') {
        console.error('[REFRESH_ENDPOINT] Token refresh unavailable', {
          error: refreshResult.error,
        })
        return noStore(
          NextResponse.json(
            { error: 'Token refresh unavailable' },
            { status: 503 }
          )
        )
      }

      console.error('[REFRESH_ENDPOINT] Token refresh rejected', {
        error: refreshResult.error,
      })
      return noStore(
        NextResponse.json({ error: 'Token refresh failed' }, { status: 401 })
      )
    }

    const refreshToStore = refreshResult.newRefreshToken ?? refreshToken
    const response = noStore(
      NextResponse.json({
        success: true,
        refreshed: true,
        message: 'Token refreshed successfully',
      })
    )

    response.cookies.set(
      'access_token',
      refreshResult.accessToken,
      getAccessTokenCookieConfig(refreshToStore)
    )
    response.cookies.set(
      'refresh_token',
      refreshToStore,
      getRefreshTokenCookieConfig(refreshToStore)
    )
    if (refreshResult.newIdToken) {
      response.cookies.set(
        'id_token',
        refreshResult.newIdToken,
        getIdTokenCookieConfig(refreshToStore)
      )
    }

    console.log('[REFRESH_ENDPOINT] Token refreshed successfully')
    return response
  } catch (error) {
    console.error('[REFRESH_ENDPOINT] Unexpected error', {
      error: error instanceof Error ? error.message : 'Unknown',
    })
    return noStore(
      NextResponse.json(
        { error: 'Internal server error during token refresh' },
        { status: 500 }
      )
    )
  }
}
