import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CADMICRO_ELIGIBILITY_ERRORS,
  type CadmicroCitizen,
  evaluateCadmicroConductorAcceptEligibility,
  evaluateCadmicroInviteContactEligibility,
  evaluateCadmicroOwnerEligibility,
  getCadmicroCitizenAge,
  getCadmicroContactEligibility,
  isCadmicroConductorUnderage,
  isCadmicroOwnerUnderage,
  needsCadmicroBirthDate,
} from '@/lib/cadmicro/eligibility'

function citizen(overrides: Partial<CadmicroCitizen> = {}): CadmicroCitizen {
  return {
    nascimento: { data: '1990-01-01' },
    telefone: {
      principal: {
        ddi: '55',
        ddd: '21',
        valor: '987654321',
        updated_at: '2026-01-01T00:00:00Z',
      },
    },
    email: {
      principal: {
        valor: 'cidadao@example.com',
        updated_at: '2026-01-01T00:00:00Z',
      },
    },
    ...overrides,
  }
}

describe('cadmicro eligibility', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-11T15:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('marca data de nascimento ausente', () => {
    expect(needsCadmicroBirthDate({})).toBe(true)
    expect(needsCadmicroBirthDate({ nascimento: { data: '1990-01-01' } })).toBe(
      false
    )
  })

  it('calcula os limites de 15/16 e 17/18 anos', () => {
    expect(getCadmicroCitizenAge({ nascimento: { data: '2011-01-11' } })).toBe(
      15
    )
    expect(getCadmicroCitizenAge({ nascimento: { data: '2010-01-11' } })).toBe(
      16
    )
    expect(getCadmicroCitizenAge({ nascimento: { data: '2009-01-11' } })).toBe(
      17
    )
    expect(getCadmicroCitizenAge({ nascimento: { data: '2008-01-11' } })).toBe(
      18
    )

    expect(
      isCadmicroConductorUnderage({ nascimento: { data: '2011-01-11' } })
    ).toBe(true)
    expect(
      isCadmicroConductorUnderage({ nascimento: { data: '2010-01-11' } })
    ).toBe(false)
    expect(
      isCadmicroOwnerUnderage({ nascimento: { data: '2009-01-11' } })
    ).toBe(true)
    expect(
      isCadmicroOwnerUnderage({ nascimento: { data: '2008-01-11' } })
    ).toBe(false)
  })

  it('exige atualização quando o contato não tem updated_at ou passou de 6 meses', () => {
    expect(
      getCadmicroContactEligibility(
        citizen({
          telefone: {
            principal: { ddi: '55', ddd: '21', valor: '987654321' },
          },
        })
      ).phoneNeedsUpdate
    ).toBe(true)

    expect(
      getCadmicroContactEligibility(
        citizen({
          email: {
            principal: {
              valor: 'cidadao@example.com',
              updated_at: '2025-06-01T00:00:00Z',
            },
          },
        })
      ).emailNeedsUpdate
    ).toBe(true)

    expect(getCadmicroContactEligibility(citizen()).contactNeedsUpdate).toBe(
      false
    )
  })

  it('bloqueia cadastro sem cidadão, sem idade, menor de 18 ou com contato desatualizado', () => {
    expect(evaluateCadmicroOwnerEligibility(null)).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.citizenUnavailable,
    })
    expect(
      evaluateCadmicroOwnerEligibility(citizen({ nascimento: {} }))
    ).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.missingBirthDate,
    })
    expect(
      evaluateCadmicroOwnerEligibility(
        citizen({ nascimento: { data: '2009-01-11' } })
      )
    ).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.underageOwner,
    })
    expect(
      evaluateCadmicroOwnerEligibility(
        citizen({
          email: { principal: { valor: 'cidadao@example.com' } },
        })
      )
    ).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.contactOutdated,
    })
    expect(evaluateCadmicroOwnerEligibility(citizen())).toEqual({ ok: true })
  })

  it('bloqueia aceite de convite sem idade ou menor de 16, e libera a partir de 16', () => {
    expect(
      evaluateCadmicroConductorAcceptEligibility(citizen({ nascimento: {} }))
    ).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.missingBirthDate,
    })
    expect(
      evaluateCadmicroConductorAcceptEligibility(
        citizen({ nascimento: { data: '2011-01-11' } })
      )
    ).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.underageConductor,
    })
    expect(
      evaluateCadmicroConductorAcceptEligibility(
        citizen({ nascimento: { data: '2010-01-11' } })
      )
    ).toEqual({ ok: true })
  })

  it('bloqueia envio de convite com contato desatualizado', () => {
    expect(evaluateCadmicroInviteContactEligibility(null)).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.citizenUnavailable,
    })
    expect(
      evaluateCadmicroInviteContactEligibility(
        citizen({
          telefone: {
            principal: {
              ddi: '55',
              ddd: '21',
              valor: '987654321',
              updated_at: '2025-01-01T00:00:00Z',
            },
          },
        })
      )
    ).toEqual({
      ok: false,
      error: CADMICRO_ELIGIBILITY_ERRORS.contactOutdated,
    })
    expect(evaluateCadmicroInviteContactEligibility(citizen())).toEqual({
      ok: true,
    })
  })
})
