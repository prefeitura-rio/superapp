'use client'

import { useQuery } from '@tanstack/react-query'
import { cadmicroVehicleQueryOptions } from '@/hooks/cadmicro/cadmicro-fetch'
import type { VehicleDetail } from '@/lib/cadmicro/types'

export function useCadmicroVehicle(
  vehicleId: string,
  options?: {
    initialData?: VehicleDetail
    enabled?: boolean
  }
) {
  return useQuery({
    ...cadmicroVehicleQueryOptions(vehicleId),
    initialData: options?.initialData,
    enabled: (options?.enabled ?? true) && Boolean(vehicleId),
  })
}
