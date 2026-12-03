import { afterEach, describe, expect, it } from 'vitest'
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_VERSION,
  parseCookieConsent,
  serializeCookieConsent,
} from '../consent'
import {
  COOKIE_CONSENT_PRE_PAINT_ATTRIBUTE,
  cookieConsentPrePaintScript,
} from '../pre-paint'

function clearCookies() {
  for (const row of document.cookie.split(';')) {
    const name = row.split('=')[0]?.trim()
    if (name) document.cookie = `${name}=; Path=/; Max-Age=0`
  }
}

function runScript() {
  // Executa o script inline no escopo global, como o navegador faria.
  new Function(cookieConsentPrePaintScript)()
  return document.documentElement.hasAttribute(
    COOKIE_CONSENT_PRE_PAINT_ATTRIBUTE
  )
}

afterEach(() => {
  clearCookies()
  document.documentElement.removeAttribute(COOKIE_CONSENT_PRE_PAINT_ATTRIBUTE)
})

describe('cookieConsentPrePaintScript', () => {
  it('marca o <html> quando há uma escolha válida da versão atual', () => {
    const value = serializeCookieConsent({
      version: COOKIE_CONSENT_VERSION,
      updatedAt: '2026-12-02T12:00:00.000Z',
      analytics: false,
    })
    document.cookie = `${COOKIE_CONSENT_COOKIE}=${value}; Path=/`

    expect(parseCookieConsent(value)).not.toBeNull()
    expect(runScript()).toBe(true)
  })

  it('não marca sem o cookie', () => {
    document.cookie = 'outro=1; Path=/'
    expect(runScript()).toBe(false)
  })

  it('não marca escolha de outra versão da política (o banner volta)', () => {
    const value = encodeURIComponent(
      JSON.stringify({
        v: COOKIE_CONSENT_VERSION + 1,
        at: '2026-12-02T12:00:00.000Z',
        analytics: true,
      })
    )
    document.cookie = `${COOKIE_CONSENT_COOKIE}=${value}; Path=/`

    expect(parseCookieConsent(value)).toBeNull()
    expect(runScript()).toBe(false)
  })

  it('não marca o cookie do banner antigo nem valor corrompido', () => {
    document.cookie = 'cookieConsent=true; Path=/'
    expect(runScript()).toBe(false)

    document.cookie = `${COOKIE_CONSENT_COOKIE}=%7Bquebrado; Path=/`
    expect(runScript()).toBe(false)
  })
})
