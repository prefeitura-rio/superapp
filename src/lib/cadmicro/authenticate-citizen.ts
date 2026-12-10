import { NextResponse } from 'next/server'
import { getCpfDigitsFromClaims } from '@/lib/cadmicro/gcs'
import { JwksUnavailableError, verifyAccessToken } from '@/lib/keycloak-token'

type AuthenticateResult =
  | { ok: true; cpfDigits: string }
  | { ok: false; response: NextResponse }

function refuse(error: string, status: number): AuthenticateResult {
  return {
    ok: false,
    response: NextResponse.json({ error }, { status }),
  }
}

/**
 * Who the CadMicro file routes act for. The CPF comes only from an Identidade
 * Carioca access token whose RS256 signature and expiry were verified against
 * the realm keys: the routes sign links for the bucket of citizen documents
 * with the app's own service account, so a CPF read from a token anyone could
 * write by hand would open any citizen's folder.
 *
 * 401 for a missing, forged, expired or malformed token (or one without a
 * CPF); 503 when the realm keys cannot be loaded, so the token is never
 * trusted without the check.
 */
export async function authenticateCadmicroCitizen(
  accessToken: string | undefined
): Promise<AuthenticateResult> {
  let session: Awaited<ReturnType<typeof verifyAccessToken>>
  try {
    session = await verifyAccessToken(accessToken)
  } catch (error) {
    if (!(error instanceof JwksUnavailableError)) throw error
    console.error('CadMicro files: realm keys unavailable:', error.message)
    return refuse('Autenticação indisponível', 503)
  }

  if (!session) return refuse('Não autenticado', 401)

  const cpfDigits = getCpfDigitsFromClaims(session.claims)
  if (!cpfDigits) {
    return refuse('Não foi possível identificar o cidadão', 401)
  }

  return { ok: true, cpfDigits }
}
