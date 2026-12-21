'use client'

import { useQuery } from '@tanstack/react-query'
import {
  cadmicroCatalogBrandsQueryOptions,
  cadmicroCatalogColorsQueryOptions,
  cadmicroCatalogModelsQueryOptions,
} from '@/hooks/cadmicro/cadmicro-fetch'
import { isOtherBrand } from '@/lib/cadmicro/catalog-constants'

export function useCadmicroVehicleBrands() {
  return useQuery(cadmicroCatalogBrandsQueryOptions())
}

export function useCadmicroVehicleModels(brandId: string | null | undefined) {
  return useQuery({
    ...cadmicroCatalogModelsQueryOptions(brandId ?? ''),
    enabled: Boolean(brandId) && !isOtherBrand(brandId),
  })
}

export function useCadmicroVehicleColors() {
  return useQuery(cadmicroCatalogColorsQueryOptions())
}
