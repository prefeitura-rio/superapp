import { redirect } from 'next/navigation'
import { listCadmicroInvitations } from '@/lib/cadmicro/invitation-service'
import { calculateAge } from '@/lib/calculate-age'
import { getDalCitizenCpf } from '@/lib/dal'
import { getUserInfoFromToken } from '@/lib/user-info'
import { InvitePage } from './invite-page'

interface PageProps {
  params: Promise<{ conductorId: string }>
  searchParams: Promise<{
    vehicleId?: string
    inviter?: string
    underage?: string
  }>
}

export default async function Page({ params, searchParams }: PageProps) {
  const { conductorId } = await params
  const { vehicleId, inviter, underage } = await searchParams

  if (!vehicleId) {
    redirect('/carteira?mobilidade=true')
  }

  // DELETAR antes do merge
  let isUnderage = underage === '1'

  let vehicleDisplayName = inviter ? `Equipamento de ${inviter}` : 'Equipamento'
  let vehicleType: import('@/lib/cadmicro/types').VehicleType | undefined
  let vehiclePhotoUrl: string | undefined

  try {
    const userAuth = await getUserInfoFromToken()
    if (userAuth.cpf) {
      const [citizenRes, invitations] = await Promise.all([
        isUnderage ? Promise.resolve(null) : getDalCitizenCpf(userAuth.cpf),
        listCadmicroInvitations(userAuth.cpf),
      ])

      if (!isUnderage && citizenRes) {
        if (citizenRes.status === 200 && citizenRes.data?.nascimento?.data) {
          const age = calculateAge(citizenRes.data.nascimento.data)
          if (age !== null && age < 16) {
            isUnderage = true
          }
        }
      }

      const invite = invitations.find(i => i.id === conductorId)
      if (invite) {
        vehicleDisplayName = invite.vehicleDisplayName
        vehicleType = invite.vehicleType
        vehiclePhotoUrl = invite.vehiclePhotoUrl
      }
    }
  } catch {
    // falha silenciosa
  }

  return (
    <InvitePage
      conductorId={conductorId}
      vehicleId={vehicleId}
      vehicleDisplayName={vehicleDisplayName}
      inviterDisplayName={inviter ?? 'alguém'}
      vehicleType={vehicleType}
      vehiclePhotoUrl={vehiclePhotoUrl}
      isUnderage={isUnderage}
    />
  )
}
