import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  getCitizenCpfVehicleInvitations,
  getCitizenCpfVehiclesVehicleId,
} from '@/http/mobilidade/mobilidade'
import { authenticateCadmicroCitizen } from '@/lib/cadmicro/authenticate-citizen'
import {
  canSignedReadObjectUrl,
  type GcsCredentials,
  getGcsCredentials,
  parseCadmicroObjectUrl,
  type VehiclePhotoUrls,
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

const FORBIDDEN_FILE_RESPONSE = {
  error: 'Sem permissão para acessar este arquivo',
} as const

function forbiddenFileResponse(): NextResponse {
  return NextResponse.json(FORBIDDEN_FILE_RESPONSE, { status: 403 })
}

/**
 * Pending invitees cannot GET the vehicle, but the invitation card still needs
 * the vehicle photo. Only that URL is exposed — never serial or invoice files.
 */
async function pendingInvitationVehiclePhotoUrls(
  cpfDigits: string,
  vehicleId: string
): Promise<
  | { ok: true; value: VehiclePhotoUrls | null }
  | { ok: false; response: NextResponse }
> {
  let invitationsRes: Awaited<
    ReturnType<typeof getCitizenCpfVehicleInvitations>
  >
  try {
    invitationsRes = await getCitizenCpfVehicleInvitations(cpfDigits)
  } catch (error) {
    if (isTimeoutError(error)) {
      return { ok: false, response: upstreamTimeoutResponse() }
    }
    throw error
  }

  if (invitationsRes.status !== 200) {
    return { ok: true, value: null }
  }

  const invite = (invitationsRes.data.data ?? []).find(
    item =>
      item.status === 'pending' &&
      item.vehicle_id === vehicleId &&
      typeof item.vehicle?.vehicle_photo_url === 'string' &&
      item.vehicle.vehicle_photo_url.length > 0
  )
  const vehiclePhotoUrl = invite?.vehicle?.vehicle_photo_url
  if (!vehiclePhotoUrl) {
    return { ok: true, value: null }
  }

  return { ok: true, value: { vehicle_photo_url: vehiclePhotoUrl } }
}

/**
 * Shared authz for signed-read / content proxy: verified JWT + own CPF path,
 * vehicle membership, or pending invitation for the vehicle photo.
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
      return { ok: false, response: forbiddenFileResponse() }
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
    if (vehicleRes.status === 200) {
      vehiclePhotoUrls = vehicleRes.data
    } else {
      const invitationPhotos = await pendingInvitationVehiclePhotoUrls(
        cpfDigits,
        vehicleId
      )
      if (!invitationPhotos.ok) return invitationPhotos
      vehiclePhotoUrls = invitationPhotos.value
    }
  }

  if (
    !canSignedReadObjectUrl({
      jwtCpfDigits: cpfDigits,
      pathCpfDigits: parsed.cpfDigits,
      objectUrl,
      vehiclePhotoUrls,
    })
  ) {
    return { ok: false, response: forbiddenFileResponse() }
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
