import { redirect } from 'next/navigation'
import { buildAuthUrl } from '@/constants/url'
import { getCadmicroVehicle } from '@/lib/cadmicro/vehicle-service'
import { getUserInfoFromToken } from '@/lib/user-info'
import { MissingVehicleRedirect } from './components/missing-vehicle-redirect'
import { VehicleDetailPage } from './components/vehicle-detail-page'

interface VehicleDetailRouteProps {
  params: Promise<{ vehicleId: string }>
}

export default async function VehicleDetailRoute({
  params,
}: VehicleDetailRouteProps) {
  const { vehicleId } = await params
  const user = await getUserInfoFromToken()

  if (!user.cpf) {
    redirect(buildAuthUrl(`/carteira/cadmicro/${vehicleId}`))
  }

  const vehicle = await getCadmicroVehicle(user.cpf, vehicleId)
  if (!vehicle) return <MissingVehicleRedirect />

  return <VehicleDetailPage vehicle={vehicle} />
}
