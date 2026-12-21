import { z } from 'zod'
import {
  isOtherBrand,
  isOtherModel,
  OTHER_BRAND_ID,
  OTHER_MODEL_ID,
  type VehicleType,
} from '@/lib/cadmicro/catalog-constants'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import {
  refineStep1Fields,
  refineStep2Fields,
  step1FieldsObject,
  step2FieldsObject,
} from '../../adicionar-veiculo/schema'

// Edit form: contact fields are optional (pre-filled from profile, not re-validated)
const editOwnerContactFields = z.object({
  owner_phone: z.string().optional(),
  owner_email: z.string().optional(),
  birth_date: z.string().optional(),
})

export const vehicleEditFormSchema = step1FieldsObject
  .merge(editOwnerContactFields)
  .merge(step2FieldsObject)
  .superRefine((data, ctx) => {
    refineStep1Fields(data, ctx)
    refineStep2Fields(data, ctx)
  })

export type VehicleEditFormData = z.infer<typeof vehicleEditFormSchema>

export function toEditFormDefaults(
  vehicle: VehicleDetail
): VehicleEditFormData {
  const hasInvoice = Boolean(vehicle.invoiceDocument.url?.trim())
  const brandOther = vehicle.brandOther.trim()
  const modelOther = vehicle.modelOther.trim()
  const brandId =
    vehicle.brandId || (brandOther ? OTHER_BRAND_ID : vehicle.brandId)
  const modelId = isOtherBrand(brandId)
    ? OTHER_MODEL_ID
    : vehicle.modelId || (modelOther ? OTHER_MODEL_ID : vehicle.modelId)

  return {
    display_name: vehicle.displayName,
    brand_id: brandId,
    brand_other: brandOther,
    model_id: modelId,
    model_other: modelOther,
    vehicle_type: vehicle.vehicleType,
    color: vehicle.color,
    serial_number: vehicle.serialNumber,
    serial_number_photo_url: vehicle.serialNumberDocument.url,
    serial_number_photo_name: vehicle.serialNumberDocument.fileName,
    serial_number_photo_size: vehicle.serialNumberDocument.fileSizeBytes,
    vehicle_photo_url: vehicle.vehiclePhoto.url,
    vehicle_photo_name: vehicle.vehiclePhoto.fileName,
    vehicle_photo_size: vehicle.vehiclePhoto.fileSizeBytes,
    has_invoice: hasInvoice,
    invoice_photo_url: hasInvoice ? vehicle.invoiceDocument.url : '',
    invoice_photo_name: hasInvoice ? vehicle.invoiceDocument.fileName : '',
    invoice_photo_size: hasInvoice
      ? vehicle.invoiceDocument.fileSizeBytes
      : undefined,
    self_declaration: true,
  }
}

/** Shape alinhado ao PATCH /citizen/{cpf}/vehicles/{id} (handoff backend). */
export interface UpdateVehiclePayload {
  display_name: string
  brand_id: string | null
  brand_other: string | null
  model_id: string | null
  model_other: string | null
  vehicle_type?: VehicleType
  color: string
  serial_number: string
  serial_number_photo_url: string
  vehicle_photo_url: string
  has_invoice: boolean
  invoice_photo_url?: string
  serial_number_photo_file_name?: string
  serial_number_photo_file_size?: number
  vehicle_photo_file_name?: string
  vehicle_photo_file_size?: number
  invoice_photo_file_name?: string
  invoice_photo_file_size?: number
}

export function toUpdateVehiclePayload(
  data: VehicleEditFormData
): UpdateVehiclePayload {
  const brandIsOther = isOtherBrand(data.brand_id)
  const modelIsOther = isOtherModel(data.model_id)

  return {
    display_name: data.display_name.trim(),
    brand_id: brandIsOther ? null : data.brand_id,
    brand_other: brandIsOther ? (data.brand_other?.trim() ?? null) : null,
    model_id: modelIsOther ? null : data.model_id,
    model_other: modelIsOther ? (data.model_other?.trim() ?? null) : null,
    ...(brandIsOther || modelIsOther
      ? { vehicle_type: data.vehicle_type }
      : {}),
    color: data.color,
    serial_number: data.serial_number.trim().toUpperCase(),
    serial_number_photo_url: data.serial_number_photo_url,
    vehicle_photo_url: data.vehicle_photo_url,
    has_invoice: Boolean(data.has_invoice),
    ...(data.has_invoice === true && data.invoice_photo_url
      ? {
          invoice_photo_url: data.invoice_photo_url,
          ...(data.invoice_photo_name
            ? { invoice_photo_file_name: data.invoice_photo_name }
            : {}),
          ...(data.invoice_photo_size != null
            ? { invoice_photo_file_size: data.invoice_photo_size }
            : {}),
        }
      : {}),
    ...(data.serial_number_photo_name
      ? { serial_number_photo_file_name: data.serial_number_photo_name }
      : {}),
    ...(data.serial_number_photo_size != null
      ? { serial_number_photo_file_size: data.serial_number_photo_size }
      : {}),
    ...(data.vehicle_photo_name
      ? { vehicle_photo_file_name: data.vehicle_photo_name }
      : {}),
    ...(data.vehicle_photo_size != null
      ? { vehicle_photo_file_size: data.vehicle_photo_size }
      : {}),
  }
}
