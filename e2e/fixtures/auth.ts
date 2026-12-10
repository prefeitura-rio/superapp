import type { BrowserContext } from '@playwright/test'
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_VERSION,
  serializeCookieConsent,
} from '../../src/lib/cookie-consent/consent'

function getBaseUrl(): URL {
  const port = process.env.PORT ?? '3000'
  const raw = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`
  return new URL(raw)
}

export function hasE2EAuth(): boolean {
  const t = process.env.E2E_ACCESS_TOKEN
  return typeof t === 'string' && t.length > 0
}

const ACCESS_TOKEN_MARGEM_MS = 30_000
const ACCESS_TOKEN_VALIDADE_PADRAO_S = 60
const TROCA_DE_TOKEN_TIMEOUT_MS = 15_000

interface AccessTokenEmCache {
  token: string
  expiraEm: number
}

const accessTokensEmCache = new Map<string, Promise<AccessTokenEmCache>>()

async function trocarRefreshPorAccessToken(
  tokenUrl: string,
  clientId: string,
  clientSecret: string,
  refreshToken: string
): Promise<AccessTokenEmCache> {
  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
    signal: AbortSignal.timeout(TROCA_DE_TOKEN_TIMEOUT_MS),
  })

  const corpo = (await res.json().catch(() => null)) as {
    access_token?: unknown
    expires_in?: unknown
    error?: unknown
  } | null

  if (!res.ok) {
    // Só o código de erro do OAuth entra na mensagem, nunca o corpo inteiro.
    const motivo = typeof corpo?.error === 'string' ? ` (${corpo.error})` : ''
    throw new Error(
      `Renovar o access token do E2E respondeu ${res.status}${motivo}`
    )
  }
  if (typeof corpo?.access_token !== 'string' || !corpo.access_token) {
    throw new Error('Renovar o access token do E2E não devolveu access_token')
  }

  const validadeS =
    typeof corpo.expires_in === 'number'
      ? corpo.expires_in
      : ACCESS_TOKEN_VALIDADE_PADRAO_S
  return { token: corpo.access_token, expiraEm: Date.now() + validadeS * 1000 }
}

/**
 * Access token da Identidade Carioca v2 para chamadas DIRETAS à API num spec
 * (`Authorization: Bearer ...`). O `E2E_ACCESS_TOKEN` é gerado uma vez, antes do
 * build, e o token da v2 vale 5 minutos: as páginas se recuperam porque o
 * middleware renova pelo cookie `refresh_token`, mas uma chamada direta mandaria
 * o token fixo, já expirado, e receberia 403. Aqui o `E2E_REFRESH_TOKEN` é
 * trocado por um token novo (reaproveitado até 30 s antes de expirar).
 *
 * Sem `E2E_REFRESH_TOKEN` ou `IDENTIDADE_CARIOCA_CLIENT_SECRET` não há como
 * renovar e vale o `E2E_ACCESS_TOKEN` estático (rodada local curta).
 */
export async function getE2EAccessToken(): Promise<string> {
  const estatico = process.env.E2E_ACCESS_TOKEN ?? ''
  const refreshToken = process.env.E2E_REFRESH_TOKEN
  const clientSecret = process.env.IDENTIDADE_CARIOCA_CLIENT_SECRET
  if (!refreshToken || !clientSecret) return estatico

  const baseUrl = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL
  const clientId = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID
  if (!baseUrl || !clientId) {
    const faltam = [
      !baseUrl && 'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      !clientId && 'NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID',
    ].filter(Boolean)
    throw new Error(
      `Para renovar o access token do E2E defina ${faltam.join(' e ')}`
    )
  }

  const tokenUrl = `${baseUrl.replace(/\/+$/, '')}/token`
  const chave = `${tokenUrl}|${clientId}|${refreshToken}`

  let emCache = accessTokensEmCache.get(chave)
  while (emCache) {
    const atual = await emCache.catch(() => null)
    if (atual && atual.expiraEm - Date.now() > ACCESS_TOKEN_MARGEM_MS) {
      return atual.token
    }
    if (accessTokensEmCache.get(chave) === emCache) {
      accessTokensEmCache.delete(chave)
    }
    emCache = accessTokensEmCache.get(chave)
  }

  const troca = trocarRefreshPorAccessToken(
    tokenUrl,
    clientId,
    clientSecret,
    refreshToken
  )
  accessTokensEmCache.set(chave, troca)
  try {
    return (await troca).token
  } catch (erro) {
    if (accessTokensEmCache.get(chave) === troca) {
      accessTokensEmCache.delete(chave)
    }
    throw erro
  }
}

/**
 * Injeta uma escolha de cookies já feita para suprimir o banner
 * CookieConsent durante os testes. Pode ser chamada independentemente
 * para contextos não autenticados.
 *
 * A escolha é recusar a análise: os testes não carregam o Google Analytics.
 */
export async function applyE2ECookieConsent(
  context: BrowserContext
): Promise<void> {
  const { hostname, protocol } = getBaseUrl()
  const domain = hostname === 'localhost' ? 'localhost' : hostname

  await context.addCookies([
    {
      name: COOKIE_CONSENT_COOKIE,
      value: serializeCookieConsent({
        version: COOKIE_CONSENT_VERSION,
        updatedAt: new Date().toISOString(),
        analytics: false,
      }),
      domain,
      path: '/',
      httpOnly: false,
      secure: protocol === 'https:',
      sameSite: 'Lax',
    },
  ])
}

/**
 * Sets cookies expected by middleware / getUserInfoFromToken.
 * Also injects the cookie consent cookie to suppress the banner.
 */
export async function applyE2EAuthCookies(
  context: BrowserContext
): Promise<void> {
  const token = process.env.E2E_ACCESS_TOKEN
  if (!token) return

  const { hostname, protocol } = getBaseUrl()
  const domain = hostname === 'localhost' ? 'localhost' : hostname

  await context.addCookies([
    {
      name: 'access_token',
      value: token,
      domain,
      path: '/',
      httpOnly: false,
      secure: protocol === 'https:',
      sameSite: 'Lax',
    },
  ])

  const refresh = process.env.E2E_REFRESH_TOKEN
  if (refresh) {
    await context.addCookies([
      {
        name: 'refresh_token',
        value: refresh,
        domain,
        path: '/',
        httpOnly: false,
        secure: protocol === 'https:',
        sameSite: 'Lax',
      },
    ])
  }

  // Suprime o banner de cookie consent em todos os testes autenticados
  await applyE2ECookieConsent(context)
}
