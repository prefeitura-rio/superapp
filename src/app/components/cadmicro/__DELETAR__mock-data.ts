/**
 * ARQUIVO TEMPORÁRIO — DELETAR ANTES DO MERGE
 * Dados fake para visualização do redesign CadMicro na carteira.
 */
import type {
  PendingConductorInvite,
  WalletVehicle,
} from '@/lib/cadmicro/types'

export const MOCK_VEHICLES: WalletVehicle[] = [
  {
    id: 'mock-vehicle-1',
    displayName: 'Bike do Lucas',
    vehicleType: 'autopropelido',
    registrationNumber: 'RJ-E-001234',
    category: 'proprietaria',
    photoUrl: '',
  },
  {
    id: 'mock-vehicle-2',
    displayName: 'Scooter Elétrica',
    vehicleType: 'bicicleta_eletrica',
    registrationNumber: 'RJ-E-005678',
    category: 'condutor',
    photoUrl: '',
  },
]

export const MOCK_INVITATIONS: PendingConductorInvite[] = [
  {
    id: 'mock-invite-1',
    inviterDisplayName: 'Maria',
    vehicleDisplayName: 'Scooter da Maria',
    vehicleId: 'mock-vehicle-2',
    invitedAt: new Date().toISOString(),
  },
]
