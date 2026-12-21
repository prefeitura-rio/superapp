// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listCadmicroVehicles } from '@/lib/cadmicro/vehicle-service'

const listVehicles = vi.hoisted(() => vi.fn())
const getVehicle = vi.hoisted(() => vi.fn())

vi.mock('@/http/mobilidade/mobilidade', () => ({
  getCitizenCpfVehicles: listVehicles,
  getCitizenCpfVehiclesVehicleId: getVehicle,
  getCitizenCpfVehiclesVehicleIdConductors: vi.fn(),
}))

describe('listCadmicroVehicles', () => {
  beforeEach(() => {
    listVehicles.mockReset()
    getVehicle.mockReset()
  })

  it('preenche o número de série a partir do detalhe quando a lista não traz serial_number', async () => {
    listVehicles.mockResolvedValue({
      status: 200,
      data: {
        data: [
          {
            id: 'v1',
            display_name: 'Bike azul',
            vehicle_type: 'bicicleta_eletrica',
            registration_number: 'RJ-E-000001',
            role: 'owner',
            vehicle_photo_url: '',
          },
        ],
      },
    })
    getVehicle.mockResolvedValue({
      status: 200,
      data: { id: 'v1', serial_number: 'SN-REAL-99' },
    })

    const vehicles = await listCadmicroVehicles('12345678901')

    expect(getVehicle).toHaveBeenCalledWith('12345678901', 'v1')
    expect(vehicles).toEqual([
      expect.objectContaining({
        id: 'v1',
        registrationNumber: 'RJ-E-000001',
        serialNumber: 'SN-REAL-99',
      }),
    ])
  })

  it('não busca o detalhe quando a lista já traz serial_number', async () => {
    listVehicles.mockResolvedValue({
      status: 200,
      data: {
        data: [
          {
            id: 'v1',
            display_name: 'Bike azul',
            vehicle_type: 'bicicleta_eletrica',
            registration_number: 'RJ-E-000001',
            serial_number: 'SN-LIST',
            role: 'owner',
          },
        ],
      },
    })

    const vehicles = await listCadmicroVehicles('12345678901')

    expect(getVehicle).not.toHaveBeenCalled()
    expect(vehicles[0]?.serialNumber).toBe('SN-LIST')
  })

  it('mantém o veículo da lista se o detalhe falhar', async () => {
    listVehicles.mockResolvedValue({
      status: 200,
      data: {
        data: [
          {
            id: 'v1',
            display_name: 'Bike azul',
            vehicle_type: 'autopropelido',
            registration_number: 'RJ-E-000002',
            role: 'owner',
          },
        ],
      },
    })
    getVehicle.mockRejectedValue(new Error('timeout'))

    const vehicles = await listCadmicroVehicles('12345678901')

    expect(vehicles[0]?.serialNumber).toBeUndefined()
    expect(vehicles[0]?.registrationNumber).toBe('RJ-E-000002')
  })
})
