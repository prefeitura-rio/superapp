import { z } from 'zod'
import { birthDateFormSchema, getAgeFromDateInput } from '@/lib/birth-date'
import {
  isOtherBrand,
  isOtherModel,
  type VehicleType,
} from '@/lib/cadmicro/catalog-constants'
import { isGcsObjectUrl } from '@/lib/cadmicro/file-types'

const vehicleTypeSchema = z.enum([
  'bicicleta_eletrica',
  'autopropelido',
  'ciclomotor',
])

/** Letras/números Unicode + espaço/hífen/apóstrofo/ponto/& — sem emoji/URL. */
const FREE_TEXT_50_RE = /^[\p{L}\p{N}](?:[\p{L}\p{N}\s\-'.&]*[\p{L}\p{N}])?$/u
const SERIAL_NUMBER_RE = /^[A-Za-z0-9-]+$/

function freeText50(requiredMessage: string) {
  return z
    .string()
    .trim()
    .min(1, requiredMessage)
    .max(50, 'Máximo de 50 caracteres')
    .regex(FREE_TEXT_50_RE, 'Use apenas letras, números e pontuação simples')
}

function serialNumberSchema() {
  return z
    .string()
    .trim()
    .min(1, 'Número de série é obrigatório')
    .min(4, 'Mínimo de 4 caracteres')
    .max(40, 'Máximo de 40 caracteres')
    .regex(SERIAL_NUMBER_RE, 'Use apenas letras, números e hífen (sem espaços)')
}

function isValidCadmicroPhotoUrl(url: string): boolean {
  if (!url.trim()) return false
  if (url.startsWith('blob:')) return false
  return isGcsObjectUrl(url)
}

function gcsPhotoUrlSchema(requiredMessage: string) {
  return z.string().min(1, requiredMessage).refine(isValidCadmicroPhotoUrl, {
    message: 'Envie um arquivo válido (upload para o armazenamento)',
  })
}

// ---------------------------------------------------------------------------
// Passo 1: dados do equipamento + número de série + NF/declaração
// ---------------------------------------------------------------------------

export const step1FieldsObject = z.object({
  display_name: freeText50('Nome do equipamento é obrigatório'),
  serial_number: serialNumberSchema(),
  serial_number_photo_url: gcsPhotoUrlSchema('Envie a foto do número de série'),
  serial_number_photo_name: z.string().optional(),
  serial_number_photo_size: z.number().optional(),
  has_invoice: z.boolean().nullable(),
  invoice_photo_url: z.string().optional(),
  invoice_photo_name: z.string().optional(),
  invoice_photo_size: z.number().optional(),
  self_declaration: z.boolean(),
})

const adultBirthDateMessage =
  'É necessário ter 18 anos ou mais para cadastrar um equipamento'

function isAdultBirthDate(val: string | undefined): boolean {
  if (!val) return true
  const age = getAgeFromDateInput(val)
  return age !== null && age >= 18
}

const optionalBirthDateSchema = birthDateFormSchema.shape.birthDate
  .optional()
  .refine(isAdultBirthDate, { message: adultBirthDateMessage })

const requiredBirthDateSchema = birthDateFormSchema.shape.birthDate.refine(
  val => {
    const age = getAgeFromDateInput(val)
    return age !== null && age >= 18
  },
  { message: adultBirthDateMessage }
)

function ownerContactFields(requiresBirthDate: boolean) {
  return z.object({
    owner_phone: z.string().min(1, 'Celular é obrigatório'),
    owner_email: z.string().min(1, 'Email é obrigatório'),
    birth_date: requiresBirthDate
      ? requiredBirthDateSchema
      : optionalBirthDateSchema,
  })
}

export function refineStep1Fields(
  data: {
    has_invoice: boolean | null
    invoice_photo_url?: string
    self_declaration: boolean
  },
  ctx: z.RefinementCtx
) {
  if (data.has_invoice === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['has_invoice'],
      message: 'Informe se possui a nota fiscal',
    })
  }

  if (data.has_invoice === true) {
    if (!data.invoice_photo_url?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['invoice_photo_url'],
        message: 'Envie a nota fiscal',
      })
    } else if (!isValidCadmicroPhotoUrl(data.invoice_photo_url)) {
      ctx.addIssue({
        code: 'custom',
        path: ['invoice_photo_url'],
        message: 'Envie um arquivo válido (upload para o armazenamento)',
      })
    }
  }

  if (data.has_invoice === false && !data.self_declaration) {
    ctx.addIssue({
      code: 'custom',
      path: ['self_declaration'],
      message: 'Confirme a declaração de propriedade',
    })
  }
}

// ---------------------------------------------------------------------------
// Passo 2: catálogo (cor, marca, modelo, tipo) + foto do veículo
// ---------------------------------------------------------------------------

export const step2FieldsObject = z.object({
  color: z.string().min(1, 'Selecione a cor'),
  brand_id: z.string().min(1, 'Selecione a marca'),
  brand_other: z.string().optional(),
  model_id: z.string().min(1, 'Selecione o modelo'),
  model_other: z.string().optional(),
  vehicle_type: vehicleTypeSchema.optional(),
  vehicle_photo_url: gcsPhotoUrlSchema('Envie a foto do equipamento'),
  vehicle_photo_name: z.string().optional(),
  vehicle_photo_size: z.number().optional(),
})

export function refineStep2Fields(
  data: {
    brand_id: string
    brand_other?: string
    model_id: string
    model_other?: string
    vehicle_type?: VehicleType
  },
  ctx: z.RefinementCtx
) {
  if (isOtherBrand(data.brand_id)) {
    const brandOther = freeText50('Informe a marca do equipamento').safeParse(
      data.brand_other ?? ''
    )
    if (!brandOther.success) {
      for (const issue of brandOther.error.issues) {
        ctx.addIssue({ ...issue, path: ['brand_other'] })
      }
    }
  }

  if (isOtherModel(data.model_id)) {
    const modelOther = freeText50('Informe o modelo do equipamento').safeParse(
      data.model_other ?? ''
    )
    if (!modelOther.success) {
      for (const issue of modelOther.error.issues) {
        ctx.addIssue({ ...issue, path: ['model_other'] })
      }
    }
  }

  if (
    (isOtherBrand(data.brand_id) || isOtherModel(data.model_id)) &&
    !data.vehicle_type
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['vehicle_type'],
      message: 'Selecione o tipo de equipamento',
    })
  }
}

// ---------------------------------------------------------------------------
// Schema completo do form
// ---------------------------------------------------------------------------

export function createStep1SlideSchema(requiresBirthDate = false) {
  return step1FieldsObject
    .merge(ownerContactFields(requiresBirthDate))
    .superRefine(refineStep1Fields)
}

export const step1SlideSchema = createStep1SlideSchema(false)

export const step2SlideSchema = step2FieldsObject.superRefine(refineStep2Fields)

export function createVehicleFormSchema(requiresBirthDate = false) {
  return step1FieldsObject
    .merge(ownerContactFields(requiresBirthDate))
    .merge(step2FieldsObject)
    .superRefine((data, ctx) => {
      refineStep1Fields(data, ctx)
      refineStep2Fields(data, ctx)
    })
}

export const vehicleFormSchema = createVehicleFormSchema(false)

export type VehicleFormData = z.infer<typeof vehicleFormSchema>

export function isStep1SlideValid(
  values: Partial<VehicleFormData>,
  requiresBirthDate = false
): boolean {
  return createStep1SlideSchema(requiresBirthDate).safeParse(values).success
}

export function isStep2SlideValid(values: Partial<VehicleFormData>): boolean {
  return step2SlideSchema.safeParse(values).success
}

/** Shape alinhado ao POST /citizen/{cpf}/vehicles */
export interface CreateVehiclePayload {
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
  self_declaration: true
  owner_phone?: string
  owner_email?: string
  serial_number_photo_file_name?: string
  serial_number_photo_file_size?: number
  vehicle_photo_file_name?: string
  vehicle_photo_file_size?: number
  invoice_photo_file_name?: string
  invoice_photo_file_size?: number
}

export function toCreateVehiclePayload(
  data: VehicleFormData
): CreateVehiclePayload {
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
    self_declaration: true,
    owner_phone: data.owner_phone,
    owner_email: data.owner_email,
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

// ---------------------------------------------------------------------------
// Legados exportados para compatibilidade com vehicle-edit-form (usa os campos
// de catálogo de forma independente — não usa os slide schemas diretamente)
// ---------------------------------------------------------------------------

/** @deprecated Use step1SlideSchema / step2SlideSchema */
export const vehicleInfoSlideSchema = step2SlideSchema

/** @deprecated Use isStep1SlideValid / isStep2SlideValid */
export const isVehicleInfoSlideValid = (
  values: Partial<VehicleFormData>
): boolean => step2SlideSchema.safeParse(values).success

/** @deprecated Use isStep1SlideValid / isStep2SlideValid */
export const isSerialPhotosSlideValid = (
  values: Partial<VehicleFormData>
): boolean => createStep1SlideSchema(false).safeParse(values).success
