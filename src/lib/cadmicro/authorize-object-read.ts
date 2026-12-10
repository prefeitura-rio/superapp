import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getCitizenCpfVehiclesVehicleId } from '@/http/mobilidade/mobilidade'
import { authenticateCadmicroCitizen } from '@/lib/cadmicro/authenticate-citizen'
import {
  canSignedReadObjectUrl,
  type GcsCredentials,
  getGcsCredentials,
  parseCadmicroObjectUrl,
} from '@/lib/cadmicro/gcs'
import { isTimeoutError, upstreamTimeoutResponse } from '@/lib/upstream-timeout'

export type AuthorizedCadmicroObject = {
  credentials: GcsCredentials
  objectPath: string
  objectUrl: string
}

type AuthorizeResult =
  | { ok: true; value: AuthorizedCadmicroObject }
  | { ok: false; response: NextResponse }

/**
 * Shared authz for signed-read / content proxy: verified JWT + own CPF path or vehicle membership.
 */
export async function authorizeCadmicroObjectRead(params: {
  objectUrl: string
  vehicleId?: string
}): Promise<AuthorizeResult> {
  const cookieStore = await cookies()
  const citizen = await authenticateCadmicroCitizen(
    cookieStore.get('access_token')?.value
  )
  if (!citizen.ok) return citizen
  const { cpfDigits } = citizen

  const credentials = getGcsCredentials()
  if (!credentials) {
    console.error('GCS credentials not configured')
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Serviço de upload não configurado' },
        { status: 503 }
      ),
    }
  }

  const { objectUrl, vehicleId } = params
  const parsed = parseCadmicroObjectUrl(objectUrl, credentials.bucketName)
  if (!parsed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'URL de arquivo inválida para CadMicro' },
        { status: 400 }
      ),
    }
  }

  let vehiclePhotoUrls = null
  if (parsed.cpfDigits !== cpfDigits) {
    if (!vehicleId || typeof vehicleId !== 'string') {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Sem permissão para acessar este arquivo' },
          { status: 403 }
        ),
      }
    }

    let vehicleRes: Awaited<ReturnType<typeof getCitizenCpfVehiclesVehicleId>>
    try {
      vehicleRes = await getCitizenCpfVehiclesVehicleId(cpfDigits, vehicleId)
    } catch (error) {
      // O RMI sem responder não é "sem permissão": a rota responde 504 e o
      // cliente tenta de novo, em vez de esperar o balanceador cortar.
      if (isTimeoutError(error)) {
        return { ok: false, response: upstreamTimeoutResponse() }
      }
      throw error
    }
    if (vehicleRes.status !== 200) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Sem permissão para acessar este arquivo' },
          { status: 403 }
        ),
      }
    }

    vehiclePhotoUrls = vehicleRes.data
  }

  if (
    !canSignedReadObjectUrl({
      jwtCpfDigits: cpfDigits,
      pathCpfDigits: parsed.cpfDigits,
      objectUrl,
      vehiclePhotoUrls,
    })
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Sem permissão para acessar este arquivo' },
        { status: 403 }
      ),
    }
  }

  return {
    ok: true,
    value: {
      credentials,
      objectPath: parsed.objectPath,
      objectUrl,
    },
  }
}
