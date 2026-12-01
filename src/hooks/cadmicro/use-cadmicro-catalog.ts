'use client'

import { useQuery } from '@tanstack/react-query'
import {
  cadmicroCatalogBrandsQueryOptions,
  cadmicroCatalogColorsQueryOptions,
  cadmicroCatalogModelsQueryOptions,
} from '@/hooks/cadmicro/cadmicro-fetch'

export function useCadmicroVehicleBrands() {
  return useQuery(cadmicroCatalogBrandsQueryOptions())
}

export function useCadmicroVehicleModels(brandId: string | null | undefined) {
  return useQuery({
    ...cadmicroCatalogModelsQueryOptions(brandId ?? ''),
    enabled: Boolean(brandId),
  })
}

export function useCadmicroVehicleColors() {
  return useQuery(cadmicroCatalogColorsQueryOptions())
}
