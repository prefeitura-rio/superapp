import {
  getEmailValue,
  hasValidEmail,
  normalizeEmailData,
} from '@/helpers/email-data-helpers'
import { hasValidPhone, normalizePhoneData } from '@/helpers/phone-data-helpers'
import type {
  ModelsCitizen,
  ModelsEmailPrincipal,
  ModelsTelefonePrincipal,
} from '@/http/models'
import { calculateAge } from '@/lib/calculate-age'
import { isUpdatedWithin } from '@/lib/date'
import { formatPhone } from '@/lib/format-phone'

export const CADMICRO_OWNER_MIN_AGE = 18
export const CADMICRO_CONDUCTOR_MIN_AGE = 16
export const CADMICRO_CONTACT_MAX_AGE_MONTHS = 6

export const CADMICRO_ELIGIBILITY_ERRORS = {
  citizenUnavailable: 'Não foi possível verificar seus dados cadastrais',
  missingBirthDate: 'Atualize sua data de nascimento para continuar',
  underageOwner:
    'O cadastro de equipamentos é permitido apenas para maiores de 18 anos',
  underageConductor:
    'O cadastro de condutores de micromobilidade é permitido apenas para maiores de 16 anos',
  contactOutdated: 'Atualize seu celular e e-mail para continuar',
} as const

export type CadmicroCitizen = Pick<
  ModelsCitizen,
  'cpf' | 'nome' | 'nascimento' | 'telefone' | 'email'
>

export type CadmicroEligibilityResult =
  | { ok: true }
  | { ok: false; error: string }

export interface CadmicroContactEligibility {
  phoneHasData: boolean
  emailHasData: boolean
  phoneNeedsUpdate: boolean
  emailNeedsUpdate: boolean
  contactNeedsUpdate: boolean
  phoneDisplay: string
  emailDisplay: string
  ownerPhone?: string
  ownerEmail?: string
}

export function getCadmicroCitizenAge(
  citizen: CadmicroCitizen | null | undefined
): number | null {
  return calculateAge(citizen?.nascimento?.data)
}

export function needsCadmicroBirthDate(
  citizen: CadmicroCitizen | null | undefined
): boolean {
  return !citizen?.nascimento?.data
}

export function isCadmicroOwnerUnderage(
  citizen: CadmicroCitizen | null | undefined
): boolean {
  const age = getCadmicroCitizenAge(citizen)
  return age !== null && age < CADMICRO_OWNER_MIN_AGE
}

export function isCadmicroConductorUnderage(
  citizen: CadmicroCitizen | null | undefined
): boolean {
  const age = getCadmicroCitizenAge(citizen)
  return age !== null && age < CADMICRO_CONDUCTOR_MIN_AGE
}

export function getCadmicroContactEligibility(
  citizen: CadmicroCitizen | null | undefined
): CadmicroContactEligibility {
  const phone = normalizePhoneData(citizen?.telefone)
  const email = normalizeEmailData(citizen?.email)
  const phonePrincipal = phone.principal as ModelsTelefonePrincipal | null
  const emailPrincipal = email.principal as ModelsEmailPrincipal | null

  const phoneHasData = hasValidPhone(phone)
  const emailHasData = hasValidEmail(email)

  const phoneOk =
    phoneHasData &&
    isUpdatedWithin({
      updatedAt: phonePrincipal?.updated_at || null,
      months: CADMICRO_CONTACT_MAX_AGE_MONTHS,
    })

  const emailOk =
    emailHasData &&
    isUpdatedWithin({
      updatedAt: emailPrincipal?.updated_at || null,
      months: CADMICRO_CONTACT_MAX_AGE_MONTHS,
    })

  const emailValue = getEmailValue(citizen?.email)
  const phoneDisplay =
    phonePrincipal?.ddi && phonePrincipal?.ddd && phonePrincipal?.valor
      ? formatPhone(
          phonePrincipal.ddi,
          phonePrincipal.ddd,
          phonePrincipal.valor
        )
      : 'Informe seu celular'

  const ownerPhone =
    phonePrincipal?.ddd && phonePrincipal?.valor
      ? `${phonePrincipal.ddd}${phonePrincipal.valor}`
      : undefined

  return {
    phoneHasData,
    emailHasData,
    phoneNeedsUpdate: !phoneOk,
    emailNeedsUpdate: !emailOk,
    contactNeedsUpdate: !phoneOk || !emailOk,
    phoneDisplay,
    emailDisplay: emailValue || 'Informe seu e-mail',
    ownerPhone,
    ownerEmail: emailValue,
  }
}

export function evaluateCadmicroOwnerEligibility(
  citizen: CadmicroCitizen | null | undefined
): CadmicroEligibilityResult {
  if (!citizen) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.citizenUnavailable }
  }
  if (needsCadmicroBirthDate(citizen)) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.missingBirthDate }
  }
  if (isCadmicroOwnerUnderage(citizen)) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.underageOwner }
  }
  if (getCadmicroContactEligibility(citizen).contactNeedsUpdate) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.contactOutdated }
  }
  return { ok: true }
}

export function evaluateCadmicroConductorAcceptEligibility(
  citizen: CadmicroCitizen | null | undefined
): CadmicroEligibilityResult {
  if (!citizen) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.citizenUnavailable }
  }
  if (needsCadmicroBirthDate(citizen)) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.missingBirthDate }
  }
  if (isCadmicroConductorUnderage(citizen)) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.underageConductor }
  }
  return { ok: true }
}

export function evaluateCadmicroInviteContactEligibility(
  citizen: CadmicroCitizen | null | undefined
): CadmicroEligibilityResult {
  if (!citizen) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.citizenUnavailable }
  }
  if (getCadmicroContactEligibility(citizen).contactNeedsUpdate) {
    return { ok: false, error: CADMICRO_ELIGIBILITY_ERRORS.contactOutdated }
  }
  return { ok: true }
}
