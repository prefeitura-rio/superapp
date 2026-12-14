import { cookies } from 'next/headers'
import { verifyAccessToken } from '@/lib/keycloak-token'

export interface UserInfo {
  cpf: string
  name: string
}

const NO_USER = { cpf: '', name: '' } as const

/**
 * Who the `access_token` cookie belongs to, or no one. The claims count only
 * when the token's RS256 signature checks against the Identidade Carioca
 * realm keys: a token written by hand never names a citizen, so the CPF the
 * callers send to the APIs always comes from a real login.
 *
 * An expired token still names its citizen. A successful refresh is a new
 * request, but a render that could not be renewed still sees the old cookie.
 * Routes that hand out access (signed links, spending quota) check expiry on
 * their own with `verifyAccessToken`.
 *
 * It never throws. When the realm keys cannot be loaded it answers as no
 * session, the safe side, and the failure is logged.
 */
export async function getUserInfoFromToken(): Promise<
  UserInfo | { cpf: ''; name: '' }
> {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get('access_token')?.value
  if (!accessToken) return NO_USER

  try {
    const session = await verifyAccessToken(accessToken, Date.now(), {
      allowExpired: true,
    })
    if (!session) return NO_USER

    const { claims } = session
    const cpf = claims.cpf || claims.CPF || claims.preferred_username
    const name = claims.name || claims.NOME || ''
    if (typeof cpf !== 'string' || typeof name !== 'string') return NO_USER
    if (!cpf || !name) return NO_USER
    return { cpf, name }
  } catch (error) {
    console.error(
      'getUserInfoFromToken: could not verify the access token:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NO_USER
  }
}
