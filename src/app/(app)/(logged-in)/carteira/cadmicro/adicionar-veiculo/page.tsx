import { redirect } from 'next/navigation'
import { buildAuthUrl } from '@/constants/url'
import {
  getCadmicroContactEligibility,
  isCadmicroOwnerUnderage,
  needsCadmicroBirthDate,
} from '@/lib/cadmicro/eligibility'
import { loadCadmicroCitizen } from '@/lib/cadmicro/eligibility.server'
import { getUserInfoFromToken } from '@/lib/user-info'
import { VehicleRegistrationFlow } from './vehicle-registration-flow'

export const dynamic = 'force-dynamic'

export default async function AdicionarVeiculoPage() {
  const userAuthInfo = await getUserInfoFromToken()

  if (!userAuthInfo.cpf) {
    redirect(buildAuthUrl('/carteira/cadmicro/adicionar-veiculo'))
  }

  const userInfo = await loadCadmicroCitizen(userAuthInfo.cpf)
  const isUnderage = isCadmicroOwnerUnderage(userInfo)
  const contact = getCadmicroContactEligibility(userInfo)
  const requiresBirthDate = needsCadmicroBirthDate(userInfo)

  return (
    <VehicleRegistrationFlow
      ownerInfo={{
        cpf: userInfo?.cpf || userAuthInfo.cpf,
        name: userInfo?.nome || userAuthInfo.name || '',
        phoneDisplay: contact.phoneDisplay,
        emailDisplay: contact.emailDisplay,
        ownerPhone: contact.ownerPhone,
        ownerEmail: contact.ownerEmail,
        phoneHasData: contact.phoneHasData,
        emailHasData: contact.emailHasData,
        phoneNeedsUpdate: contact.phoneNeedsUpdate,
        emailNeedsUpdate: contact.emailNeedsUpdate,
        requiresBirthDate,
      }}
      initialDrawer={isUnderage ? 'underage' : undefined}
    />
  )
}
