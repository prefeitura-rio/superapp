import { notFound, redirect } from 'next/navigation'
import { buildAuthUrl } from '@/constants/url'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import { getCadmicroVehicle } from '@/lib/cadmicro/vehicle-service'
import { getUserInfoFromToken } from '@/lib/user-info'
import { VehicleDetailPage } from './components/vehicle-detail-page'

interface VehicleDetailRouteProps {
  params: Promise<{ vehicleId: string }>
}

const MOCK_VEHICLE_DETAIL: VehicleDetail = {
  id: 'mock-vehicle-1',
  displayName: 'Bike do Lucas',
  vehicleType: 'autopropelido',
  registrationNumber: 'RJ-E-001234',
  category: 'proprietaria',
  photoUrl: '',
  owner: {
    name: 'Jéssica Rangel Azevedo',
    cpf: '398.765.432-60',
    phone: '(21) 99876 5432',
    email: 'jessicarangel@gmail.com',
  },
  brandModel: 'Caloi E-Vibe City',
  brandId: 'brand-caloi',
  brandOther: '',
  modelId: 'model-evibe',
  modelOther: '',
  color: 'Preto',
  serialNumber: 'AIF9K73P4826',
  serialNumberDocument: {
    fileName: 'AB3IF27C',
    fileSizeLabel: '2,3 MB',
    fileSizeBytes: 2300000,
    url: '',
    verified: true,
  },
  invoiceDocument: {
    fileName: 'nota-fiscal-bike.pdf',
    fileSizeLabel: '1,1 MB',
    fileSizeBytes: 1100000,
    url: 'gs://mock-bucket/nota-fiscal-bike.pdf',
    verified: true,
  },
  vehiclePhoto: {
    url: '',
    fileName: 'foto-bike.jpg',
    fileSizeBytes: 800000,
  },
  authorizedConductors: [
    {
      id: 'conductor-1',
      name: 'José Rangel Azevedo',
      cpf: '398.765.432-60',
      phone: '(21) 99878 5432',
      email: 'jose@gmail.com',
    },
    {
      id: 'conductor-2',
      name: 'Luana Martins Sales',
      cpf: '398.765.432-60',
      phone: '(21) 99878 5432',
      email: 'luana@gmail.com',
    },
  ],
}

export default async function VehicleDetailRoute({
  params,
}: VehicleDetailRouteProps) {
  const { vehicleId } = await params
  const user = await getUserInfoFromToken()

  if (!user.cpf) {
    redirect(buildAuthUrl(`/carteira/cadmicro/${vehicleId}`))
  }

  // DELETAR — mocks para teste local sem API
  if (vehicleId === 'mock-vehicle-1') {
    return <VehicleDetailPage vehicle={MOCK_VEHICLE_DETAIL} />
  }

  if (vehicleId === 'mock-vehicle-2') {
    const mock2: VehicleDetail = {
      ...MOCK_VEHICLE_DETAIL,
      id: 'mock-vehicle-2',
      displayName: 'Scooter Elétrica',
      vehicleType: 'bicicleta_eletrica',
      registrationNumber: 'RJ-E-005678',
      category: 'condutor',
      authorizedConductors: [],
    }
    return <VehicleDetailPage vehicle={mock2} />
  }

  const vehicle = await getCadmicroVehicle(user.cpf, vehicleId)
  if (!vehicle) notFound()

  return <VehicleDetailPage vehicle={vehicle} />
}
