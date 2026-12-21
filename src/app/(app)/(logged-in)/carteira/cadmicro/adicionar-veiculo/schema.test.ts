import { describe, expect, it } from 'vitest'
import { createStep1SlideSchema, createVehicleFormSchema } from './schema'

const step1Base = {
  display_name: 'Bike azul',
  serial_number: 'ABC123',
  serial_number_photo_url:
    'https://storage.googleapis.com/bucket/mobilidade/1/serial/a.png',
  has_invoice: false,
  self_declaration: true,
  owner_phone: '21987654321',
  owner_email: 'cidadao@example.com',
}

describe('cadmicro vehicle registration schema', () => {
  it('exige data de nascimento quando o cidadão ainda não tem idade salva', () => {
    const result = createStep1SlideSchema(true).safeParse(step1Base)

    expect(result.success).toBe(false)
  })

  it('aceita data de nascimento adulta quando a autodeclaração é obrigatória', () => {
    const result = createStep1SlideSchema(true).safeParse({
      ...step1Base,
      birth_date: '1990-01-01',
    })

    expect(result.success).toBe(true)
  })

  it('reprova data de nascimento menor de 18', () => {
    const result = createVehicleFormSchema(true).safeParse({
      ...step1Base,
      birth_date: '2015-01-01',
      color: 'Preto',
      brand_id: 'brand_caloi',
      model_id: 'model_e_vibe',
      vehicle_photo_url:
        'https://storage.googleapis.com/bucket/mobilidade/1/vehicle/b.png',
    })

    expect(result.success).toBe(false)
  })
})
