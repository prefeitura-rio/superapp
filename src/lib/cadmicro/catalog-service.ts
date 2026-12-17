import {
  getMobilidadeVehicleBrands,
  getMobilidadeVehicleColors,
  getMobilidadeVehicleModels,
} from '@/http/mobilidade/mobilidade'
import {
  mapVehicleBrandToOption,
  mapVehicleModelToOption,
} from '@/lib/cadmicro/mappers'
import type {
  VehicleBrandOption,
  VehicleModelOption,
} from '@/lib/cadmicro/types'

// DELETAR — mock local para desenvolvimento sem API de catálogo
const USE_MOCK = process.env.CADMICRO_CATALOG_MOCK === 'true'

const MOCK_BRANDS: VehicleBrandOption[] = [
  { id: 'brand-1', name: 'AIMA' },
  { id: 'brand-2', name: 'ATOMI' },
  { id: 'brand-3', name: 'BEE' },
  { id: 'brand_outro', name: 'Outro', isOther: true },
]

const MOCK_MODELS: VehicleModelOption[] = [
  {
    id: 'model-1',
    brand_id: 'brand-1',
    name: 'e-Bike Blackout',
    vehicle_type: 'bicicleta_eletrica',
  },
  {
    id: 'model-2',
    brand_id: 'brand-1',
    name: 'e-Bike C1',
    vehicle_type: 'bicicleta_eletrica',
  },
  {
    id: 'model-3',
    brand_id: 'brand-2',
    name: 'Autopropelido X1',
    vehicle_type: 'autopropelido',
  },
  {
    id: 'model_outro',
    brand_id: '',
    name: 'Outro',
    vehicle_type: 'autopropelido',
    isOther: true,
  },
]

const MOCK_COLORS = [
  'Amarelo',
  'Azul',
  'Azul Claro',
  'Azul Escuro',
  'Bege',
  'Branco',
  'Bronze',
  'Cereja',
  'Cinza',
  'Creme',
  'Dourado',
  'Laranja',
  'Lilás',
  'Marrom',
  'Preto',
  'Rosa',
  'Roxo',
  'Verde',
  'Vermelho',
]

export async function listCadmicroVehicleBrands(): Promise<
  VehicleBrandOption[]
> {
  if (USE_MOCK) return MOCK_BRANDS

  const response = await getMobilidadeVehicleBrands()
  if (response.status !== 200) {
    throw new Error('Falha ao listar marcas')
  }

  return (response.data.data ?? [])
    .map(mapVehicleBrandToOption)
    .filter((b): b is VehicleBrandOption => b !== null)
}

export async function listCadmicroVehicleModels(
  brandId: string
): Promise<VehicleModelOption[]> {
  if (USE_MOCK) return MOCK_MODELS

  const response = await getMobilidadeVehicleModels({ brand_id: brandId })
  if (response.status !== 200) {
    throw new Error('Falha ao listar modelos')
  }

  return (response.data.data ?? [])
    .map(mapVehicleModelToOption)
    .filter((m): m is VehicleModelOption => m !== null)
}

export async function listCadmicroVehicleColors(): Promise<string[]> {
  if (USE_MOCK) return MOCK_COLORS

  const response = await getMobilidadeVehicleColors()
  if (response.status !== 200) {
    throw new Error('Falha ao listar cores')
  }

  return response.data.data ?? []
}
