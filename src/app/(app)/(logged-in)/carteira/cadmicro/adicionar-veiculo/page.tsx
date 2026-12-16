import { redirect } from 'next/navigation'
import { buildAuthUrl } from '@/constants/url'
import {
  getEmailValue,
  hasValidEmail,
  normalizeEmailData,
} from '@/helpers/email-data-helpers'
import { hasValidPhone, normalizePhoneData } from '@/helpers/phone-data-helpers'
import type {
  ModelsEmailPrincipal,
  ModelsTelefonePrincipal,
} from '@/http/models'
import { calculateAge } from '@/lib/calculate-age'
import { getDalCitizenCpf } from '@/lib/dal'
import { isUpdatedWithin } from '@/lib/date'
import { formatPhone } from '@/lib/format-phone'
import { getUserInfoFromToken } from '@/lib/user-info'
import { VehicleRegistrationFlow } from './vehicle-registration-flow'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ success?: string; underage?: string }>
}

export default async function AdicionarVeiculoPage({
  searchParams,
}: PageProps) {
  // DELETAR — params de teste local
  const { success: successParam, underage: underageParam } = await searchParams

  const userAuthInfo = await getUserInfoFromToken()

  if (!userAuthInfo.cpf) {
    redirect(buildAuthUrl('/carteira/cadmicro/adicionar-veiculo'))
  }

  const userInfoResponse = await getDalCitizenCpf(userAuthInfo.cpf)
  const userInfo =
    userInfoResponse.status === 200 ? userInfoResponse.data : null

  // DELETAR — overrides de teste local
  const isUnderage =
    underageParam === '1' ||
    (() => {
      const age = calculateAge(userInfo?.nascimento?.data)
      return age !== null && age < 18
    })()

  const phone = normalizePhoneData(userInfo?.telefone)
  const email = normalizeEmailData(userInfo?.email)
  const phonePrincipal = phone.principal as ModelsTelefonePrincipal | null
  const emailPrincipal = email.principal as ModelsEmailPrincipal | null

  const phoneHasData = hasValidPhone(phone)
  const emailHasData = hasValidEmail(email)

  const phoneOk =
    phoneHasData &&
    isUpdatedWithin({
      updatedAt: phonePrincipal?.updated_at || null,
      months: 6,
    })

  const emailOk =
    emailHasData &&
    isUpdatedWithin({
      updatedAt: emailPrincipal?.updated_at || null,
      months: 6,
    })

  const emailValue = getEmailValue(userInfo?.email)

  const phoneDisplay =
    phonePrincipal?.ddi && phonePrincipal?.ddd && phonePrincipal?.valor
      ? formatPhone(
          phonePrincipal.ddi,
          phonePrincipal.ddd,
          phonePrincipal.valor
        )
      : 'Informe seu celular'

  const emailDisplay = emailValue || 'Informe seu e-mail'

  const ownerPhone =
    phonePrincipal?.ddd && phonePrincipal?.valor
      ? `${phonePrincipal.ddd}${phonePrincipal.valor}`
      : undefined

  const requiresBirthDate = !userInfo?.nascimento?.data

  return (
    <VehicleRegistrationFlow
      ownerInfo={{
        cpf: userInfo?.cpf || userAuthInfo.cpf,
        name: userInfo?.nome || userAuthInfo.name || '',
        phoneDisplay,
        emailDisplay,
        ownerPhone,
        ownerEmail: emailValue,
        phoneHasData,
        emailHasData,
        phoneNeedsUpdate: !phoneOk,
        emailNeedsUpdate: !emailOk,
        requiresBirthDate,
      }}
      initialDrawer={
        isUnderage ? 'underage' : successParam === '1' ? 'success' : undefined
      }
    />
  )
}
