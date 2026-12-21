import {
  getCitizenCpfVehicles,
  getCitizenCpfVehiclesVehicleId,
  getCitizenCpfVehiclesVehicleIdConductors,
} from '@/http/mobilidade/mobilidade'
import {
  mapVehicleDetailToUi,
  mapVehicleListItemToWalletVehicle,
} from '@/lib/cadmicro/mappers'
import type { VehicleDetail, WalletVehicle } from '@/lib/cadmicro/types'

export async function listCadmicroVehicles(
  cpf: string
): Promise<WalletVehicle[]> {
  const response = await getCitizenCpfVehicles(cpf, {
    page: 1,
    per_page: 100,
  })

  if (response.status !== 200) {
    throw new Error('Falha ao listar veículos')
  }

  const items = response.data.data ?? []
  const vehicles = items
    .map(mapVehicleListItemToWalletVehicle)
    .filter((v): v is WalletVehicle => v !== null)

  return enrichWalletVehiclesWithSerialNumbers(cpf, vehicles)
}

/**
 * GET /vehicles currently omits serial_number (only registration_number).
 * Fill the wallet card from GET /vehicles/{id}, same source as the detail screen.
 */
async function enrichWalletVehiclesWithSerialNumbers(
  cpf: string,
  vehicles: WalletVehicle[]
): Promise<WalletVehicle[]> {
  return Promise.all(
    vehicles.map(async vehicle => {
      if (vehicle.serialNumber) return vehicle

      try {
        const detailResponse = await getCitizenCpfVehiclesVehicleId(
          cpf,
          vehicle.id
        )
        if (detailResponse.status !== 200) return vehicle

        const serialNumber = detailResponse.data.serial_number?.trim()
        return serialNumber ? { ...vehicle, serialNumber } : vehicle
      } catch {
        return vehicle
      }
    })
  )
}

export async function getCadmicroVehicle(
  cpf: string,
  vehicleId: string
): Promise<VehicleDetail | null> {
  const [detailResponse, conductorsResponse] = await Promise.all([
    getCitizenCpfVehiclesVehicleId(cpf, vehicleId),
    getCitizenCpfVehiclesVehicleIdConductors(cpf, vehicleId),
  ])

  if (detailResponse.status === 404) return null
  if (detailResponse.status !== 200) {
    throw new Error('Falha ao buscar veículo')
  }

  const conductors =
    conductorsResponse.status === 200
      ? (conductorsResponse.data.data ?? [])
      : []

  return mapVehicleDetailToUi(detailResponse.data, conductors)
}
