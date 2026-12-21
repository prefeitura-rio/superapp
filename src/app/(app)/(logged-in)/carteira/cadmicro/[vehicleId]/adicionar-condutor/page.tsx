import { redirect } from 'next/navigation'
import { buildAuthUrl } from '@/constants/url'
import { getCadmicroContactEligibility } from '@/lib/cadmicro/eligibility'
import { loadCadmicroCitizen } from '@/lib/cadmicro/eligibility.server'
import { getUserInfoFromToken } from '@/lib/user-info'
import { ConductorInviteFlow } from './conductor-invite-flow'

export const dynamic = 'force-dynamic'

interface AdicionarCondutorPageProps {
  params: Promise<{ vehicleId: string }>
}

export default async function AdicionarCondutorPage({
  params,
}: AdicionarCondutorPageProps) {
  const { vehicleId } = await params
  const userAuthInfo = await getUserInfoFromToken()

  if (!userAuthInfo.cpf) {
    redirect(buildAuthUrl(`/carteira/cadmicro/${vehicleId}/adicionar-condutor`))
  }

  const citizen = await loadCadmicroCitizen(userAuthInfo.cpf)
  const contact = getCadmicroContactEligibility(citizen)

  return (
    <ConductorInviteFlow
      vehicleId={vehicleId}
      contact={{
        phoneDisplay: contact.phoneDisplay,
        emailDisplay: contact.emailDisplay,
        phoneHasData: contact.phoneHasData,
        emailHasData: contact.emailHasData,
        phoneNeedsUpdate: contact.phoneNeedsUpdate,
        emailNeedsUpdate: contact.emailNeedsUpdate,
      }}
    />
  )
}
