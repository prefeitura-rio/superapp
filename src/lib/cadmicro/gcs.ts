import { Storage } from '@google-cloud/storage'
import {
  CADMICRO_ALLOWED_CONTENT_TYPES,
  CADMICRO_PATH_PREFIX,
  type CadmicroFileKind,
  isCadmicroFileKind,
  normalizeCpfDigits,
} from '@/lib/cadmicro/file-types'

export {
  CADMICRO_ALLOWED_CONTENT_TYPES,
  CADMICRO_FILE_KINDS,
  CADMICRO_MAX_FILE_SIZE_BYTES,
  CADMICRO_PATH_PREFIX,
  CADMICRO_SIGNED_URL_TTL_MS,
  type CadmicroFileKind,
  isCadmicroContentTypeAllowedForKind,
  isCadmicroFileKind,
  isGcsObjectUrl,
  normalizeCpfDigits,
} from '@/lib/cadmicro/file-types'

export interface GcsCredentials {
  bucketName: string
  clientEmail: string
  privateKey: string
}

export function getGcsCredentials(): GcsCredentials | null {
  const bucketName = process.env.GCS_BUCKET_NAME
  const clientEmail = process.env.GCS_CLIENT_EMAIL
  const privateKey = process.env.GCS_PRIVATE_KEY?.replace(/\\n/g, '\n')

  if (!bucketName || !clientEmail || !privateKey) return null

  return { bucketName, clientEmail, privateKey }
}

export function createGcsStorage(credentials: GcsCredentials) {
  return new Storage({
    credentials: {
      client_email: credentials.clientEmail,
      private_key: credentials.privateKey,
    },
  })
}

/**
 * CPF of the citizen from the claims of an access token whose signature
 * `verifyAccessToken` has already checked. Never call it with claims read by
 * a plain decode: anyone can write those by hand.
 */
export function getCpfDigitsFromClaims(
  claims: Readonly<Record<string, unknown>>
): string | null {
  const raw = claims.cpf || claims.CPF || claims.preferred_username
  if (typeof raw !== 'string') return null
  const digits = normalizeCpfDigits(raw)
  return /^\d{11}$/.test(digits) ? digits : null
}

export function buildCadmicroObjectPath(
  cpfDigits: string,
  kind: CadmicroFileKind,
  contentType: string
): string {
  const ext = CADMICRO_ALLOWED_CONTENT_TYPES[contentType]
  const uuid = crypto.randomUUID()
  return `${CADMICRO_PATH_PREFIX}/${cpfDigits}/${kind}/${uuid}.${ext}`
}

export function buildObjectUrl(bucketName: string, objectPath: string): string {
  return `https://storage.googleapis.com/${bucketName}/${objectPath}`
}

export function parseCadmicroObjectUrl(
  objectUrl: string,
  bucketName: string
): { objectPath: string; cpfDigits: string } | null {
  let parsed: URL
  try {
    parsed = new URL(objectUrl)
  } catch {
    return null
  }

  if (parsed.hostname !== 'storage.googleapis.com') return null

  const bucketPrefix = `/${bucketName}/`
  if (!parsed.pathname.startsWith(bucketPrefix)) return null

  // GCS object path without bucket: mobilidade/<cpf>/<kind>/<uuid>.<ext>
  const objectPath = decodeURIComponent(
    parsed.pathname.slice(bucketPrefix.length)
  )
  if (!objectPath.startsWith(`${CADMICRO_PATH_PREFIX}/`)) return null

  const segments = objectPath.split('/')
  if (segments.length !== 4) return null
  if (segments[0] !== CADMICRO_PATH_PREFIX) return null
  if (!/^\d{11}$/.test(segments[1])) return null
  if (!isCadmicroFileKind(segments[2])) return null
  if (!/^[0-9a-f-]{36}\.(png|jpg|pdf)$/i.test(segments[3])) return null

  return { objectPath, cpfDigits: segments[1] }
}

/** Photo URL fields persisted on a vehicle detail (owner or accepted conductor). */
export interface VehiclePhotoUrls {
  serial_number_photo_url?: string | null
  vehicle_photo_url?: string | null
  invoice_photo_url?: string | null
}

export function objectUrlBelongsToVehicle(
  objectUrl: string,
  detail: VehiclePhotoUrls
): boolean {
  const urls = [
    detail.serial_number_photo_url,
    detail.vehicle_photo_url,
    detail.invoice_photo_url,
  ]
  return urls.some(url => typeof url === 'string' && url === objectUrl)
}

/**
 * Own-path CPF match, or membership via vehicle photo URLs from RMI.
 * Callers that need the membership branch must supply `vehiclePhotoUrls`.
 */
export function canSignedReadObjectUrl(params: {
  jwtCpfDigits: string
  pathCpfDigits: string
  objectUrl: string
  vehiclePhotoUrls?: VehiclePhotoUrls | null
}): boolean {
  if (params.pathCpfDigits === params.jwtCpfDigits) return true
  if (!params.vehiclePhotoUrls) return false
  return objectUrlBelongsToVehicle(params.objectUrl, params.vehiclePhotoUrls)
}
