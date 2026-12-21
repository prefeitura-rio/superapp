// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createVehicle } from '@/actions/cadmicro/create-vehicle'
import { inviteConductor } from '@/actions/cadmicro/invite-conductor'
import { respondInvitation } from '@/actions/cadmicro/respond-invitation'
import type { CadmicroCitizen } from '@/lib/cadmicro/eligibility'
import { CADMICRO_ELIGIBILITY_ERRORS } from '@/lib/cadmicro/eligibility'

const getDalCitizenCpf = vi.hoisted(() => vi.fn())
const postCitizenCpfVehicles = vi.hoisted(() => vi.fn())
const postCitizenCpfVehiclesVehicleIdConductors = vi.hoisted(() => vi.fn())
const patchCitizenCpfVehicleInvitationsConductorId = vi.hoisted(() => vi.fn())

vi.mock('@/lib/dal', () => ({
  getDalCitizenCpf,
}))

vi.mock('@/http/mobilidade/mobilidade', () => ({
  postCitizenCpfVehicles,
  postCitizenCpfVehiclesVehicleIdConductors,
  patchCitizenCpfVehicleInvitationsConductorId,
}))

function eligibleCitizen(
  overrides: Partial<CadmicroCitizen> = {}
): CadmicroCitizen {
  return {
    nascimento: { data: '1990-01-01' },
    telefone: {
      principal: {
        ddi: '55',
        ddd: '21',
        valor: '987654321',
        updated_at: new Date().toISOString(),
      },
    },
    email: {
      principal: {
        valor: 'cidadao@example.com',
        updated_at: new Date().toISOString(),
      },
    },
    ...overrides,
  }
}

function mockCitizen(citizen: CadmicroCitizen | null, status = 200) {
  if (!citizen) {
    getDalCitizenCpf.mockResolvedValue({ status: 404, data: null })
    return
  }
  getDalCitizenCpf.mockResolvedValue({ status, data: citizen })
}

const createPayload = {
  display_name: 'Bike azul',
  brand_id: 'brand_caloi',
  brand_other: null,
  model_id: 'model_e_vibe',
  model_other: null,
  color: 'Preto',
  serial_number: 'ABC123',
  serial_number_photo_url:
    'https://storage.googleapis.com/bucket/mobilidade/1/serial/a.png',
  vehicle_photo_url:
    'https://storage.googleapis.com/bucket/mobilidade/1/vehicle/b.png',
  has_invoice: false,
  self_declaration: true as const,
}

const invitePayload = {
  vehicle_id: 'veh-1',
  cpf: '52998224725',
  name: 'João Condutor',
  email: 'joao@example.com',
  phone: '21987654321',
}

describe('cadmicro eligibility actions', () => {
  beforeEach(() => {
    getDalCitizenCpf.mockReset()
    postCitizenCpfVehicles.mockReset()
    postCitizenCpfVehiclesVehicleIdConductors.mockReset()
    patchCitizenCpfVehicleInvitationsConductorId.mockReset()
    mockCitizen(eligibleCitizen())
  })

  describe('createVehicle', () => {
    it('recusa cadastro de menor de 18', async () => {
      mockCitizen(eligibleCitizen({ nascimento: { data: '2010-01-01' } }))

      const result = await createVehicle(createPayload)

      expect(result).toEqual({
        success: false,
        error: CADMICRO_ELIGIBILITY_ERRORS.underageOwner,
      })
      expect(postCitizenCpfVehicles).not.toHaveBeenCalled()
    })

    it('recusa cadastro sem data de nascimento', async () => {
      mockCitizen(eligibleCitizen({ nascimento: {} }))

      const result = await createVehicle(createPayload)

      expect(result).toEqual({
        success: false,
        error: CADMICRO_ELIGIBILITY_ERRORS.missingBirthDate,
      })
      expect(postCitizenCpfVehicles).not.toHaveBeenCalled()
    })

    it('recusa cadastro com contato desatualizado', async () => {
      mockCitizen(
        eligibleCitizen({
          email: { principal: { valor: 'cidadao@example.com' } },
        })
      )

      const result = await createVehicle(createPayload)

      expect(result).toEqual({
        success: false,
        error: CADMICRO_ELIGIBILITY_ERRORS.contactOutdated,
      })
      expect(postCitizenCpfVehicles).not.toHaveBeenCalled()
    })

    it('cadastra quando o cidadão é elegível', async () => {
      postCitizenCpfVehicles.mockResolvedValue({
        status: 201,
        data: { id: 'veh-1' },
      })

      const result = await createVehicle(createPayload)

      expect(result).toEqual({ success: true, data: { id: 'veh-1' } })
      expect(postCitizenCpfVehicles).toHaveBeenCalledOnce()
    })
  })

  describe('inviteConductor', () => {
    it('recusa convite com contato desatualizado', async () => {
      mockCitizen(
        eligibleCitizen({
          telefone: {
            principal: { ddi: '55', ddd: '21', valor: '987654321' },
          },
        })
      )

      const result = await inviteConductor(invitePayload)

      expect(result).toEqual({
        success: false,
        error: CADMICRO_ELIGIBILITY_ERRORS.contactOutdated,
      })
      expect(postCitizenCpfVehiclesVehicleIdConductors).not.toHaveBeenCalled()
    })

    it('envia convite quando o contato está atualizado', async () => {
      postCitizenCpfVehiclesVehicleIdConductors.mockResolvedValue({
        status: 201,
        data: {},
      })

      const result = await inviteConductor(invitePayload)

      expect(result).toEqual({ success: true })
      expect(postCitizenCpfVehiclesVehicleIdConductors).toHaveBeenCalledOnce()
    })
  })

  describe('respondInvitation', () => {
    it('recusa aceite de menor de 16', async () => {
      mockCitizen(eligibleCitizen({ nascimento: { data: '2012-01-01' } }))

      const result = await respondInvitation('cond-1', 'accepted', 'veh-1')

      expect(result).toEqual({
        success: false,
        error: CADMICRO_ELIGIBILITY_ERRORS.underageConductor,
      })
      expect(
        patchCitizenCpfVehicleInvitationsConductorId
      ).not.toHaveBeenCalled()
    })

    it('recusa aceite sem data de nascimento', async () => {
      mockCitizen(eligibleCitizen({ nascimento: {} }))

      const result = await respondInvitation('cond-1', 'accepted', 'veh-1')

      expect(result).toEqual({
        success: false,
        error: CADMICRO_ELIGIBILITY_ERRORS.missingBirthDate,
      })
      expect(
        patchCitizenCpfVehicleInvitationsConductorId
      ).not.toHaveBeenCalled()
    })

    it('permite recusar convite mesmo sem data de nascimento', async () => {
      mockCitizen(eligibleCitizen({ nascimento: {} }))
      patchCitizenCpfVehicleInvitationsConductorId.mockResolvedValue({
        status: 200,
        data: { vehicle_id: 'veh-1' },
      })

      const result = await respondInvitation('cond-1', 'rejected', 'veh-1')

      expect(result).toEqual({ success: true })
      expect(
        patchCitizenCpfVehicleInvitationsConductorId
      ).toHaveBeenCalledOnce()
    })

    it('aceita convite quando o condutor tem 16 anos ou mais', async () => {
      mockCitizen(eligibleCitizen({ nascimento: { data: '2008-01-01' } }))
      patchCitizenCpfVehicleInvitationsConductorId.mockResolvedValue({
        status: 200,
        data: { vehicle_id: 'veh-1' },
      })

      const result = await respondInvitation('cond-1', 'accepted', 'veh-1')

      expect(result).toEqual({ success: true })
      expect(
        patchCitizenCpfVehicleInvitationsConductorId
      ).toHaveBeenCalledOnce()
    })
  })
})
