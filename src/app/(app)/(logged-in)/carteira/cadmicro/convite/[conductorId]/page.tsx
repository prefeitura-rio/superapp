import { redirect } from 'next/navigation'
import { buildAuthUrl } from '@/constants/url'
import {
  isCadmicroConductorUnderage,
  needsCadmicroBirthDate,
} from '@/lib/cadmicro/eligibility'
import { loadCadmicroCitizen } from '@/lib/cadmicro/eligibility.server'
import { listCadmicroInvitations } from '@/lib/cadmicro/invitation-service'
import { getUserInfoFromToken } from '@/lib/user-info'
import { InvitePage } from './invite-page'

interface PageProps {
  params: Promise<{ conductorId: string }>
  searchParams: Promise<{
    vehicleId?: string
    inviter?: string
  }>
}

export default async function Page({ params, searchParams }: PageProps) {
  const { conductorId } = await params
  const { vehicleId, inviter } = await searchParams

  if (!vehicleId) {
    redirect('/carteira?mobilidade=true')
  }

  const userAuth = await getUserInfoFromToken()
  if (!userAuth.cpf) {
    redirect(
      buildAuthUrl(
        `/carteira/cadmicro/convite/${conductorId}?vehicleId=${encodeURIComponent(vehicleId)}`
      )
    )
  }

  let isUnderage = false
  let needsBirthDate = false
  let eligibilityUnavailable = false
  let vehicleDisplayName = inviter ? `Equipamento de ${inviter}` : 'Equipamento'
  let vehicleType: import('@/lib/cadmicro/types').VehicleType | undefined
  let vehiclePhotoUrl: string | undefined

  try {
    const [citizen, invitations] = await Promise.all([
      loadCadmicroCitizen(userAuth.cpf),
      listCadmicroInvitations(userAuth.cpf),
    ])

    if (!citizen) {
      eligibilityUnavailable = true
    } else {
      needsBirthDate = needsCadmicroBirthDate(citizen)
      isUnderage = isCadmicroConductorUnderage(citizen)
    }

    const invite = invitations.find(i => i.id === conductorId)
    if (invite) {
      vehicleDisplayName = invite.vehicleDisplayName
      vehicleType = invite.vehicleType
      vehiclePhotoUrl = invite.vehiclePhotoUrl
    }
  } catch {
    eligibilityUnavailable = true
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
      needsBirthDate={needsBirthDate}
      eligibilityUnavailable={eligibilityUnavailable}
    />
  )
}
