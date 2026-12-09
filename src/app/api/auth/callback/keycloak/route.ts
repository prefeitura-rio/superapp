// src/app/api/auth/callback/keycloak/route.ts

import { type NextRequest, NextResponse } from 'next/server'
import {
  LOGIN_MARKER_COOKIE,
  LOGIN_MARKER_MAX_AGE,
  LOGIN_MARKER_VALUE,
} from '@/lib/analytics/login-marker'
import {
  getAccessTokenCookieConfig,
  getIdTokenCookieConfig,
  getRefreshTokenCookieConfig,
} from '@/lib/auth-cookie-config'
import {
  COOKIE_CONSENT_COOKIE,
  hasConsentFor,
  parseCookieConsent,
} from '@/lib/cookie-consent/consent'
import {
  LOGIN_LOOP_COOKIE,
  LOGIN_LOOP_MAX_CALLBACKS,
  LOGIN_LOOP_WINDOW_SECONDS,
  nextLoginLoopCount,
} from '@/lib/login-loop-guard'

/**
 * Para onde o callback manda quando o login não se completa: a home, que é
 * pública. Antes ia para a tela de login do Keycloak, o que criava um laço
 * infinito ("too many redirects"): o Keycloak ainda tem a sessão e devolve na
 * hora um código novo, que falha de novo. Precisa ser URL absoluta, porque o
 * `NextResponse.redirect` não aceita caminho relativo.
 */
function loginFailedUrl(req: NextRequest): string {
  const redirectUri = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI
  if (redirectUri) {
    try {
      return new URL('/', redirectUri).toString()
    } catch {
      // valor inválido: cai na origem da requisição
    }
  }
  return new URL('/', req.url).toString()
}

/** Até 200 caracteres de um campo de texto, para o log. */
function shortText(value: unknown): string | undefined {
  return typeof value === 'string' ? value.slice(0, 200) : undefined
}

/**
 * `error` e `error_description` da resposta de erro do token endpoint (OAuth
 * 2.0, RFC 6749 §5.2). Só esses dois campos vão para o log: nunca o código,
 * o segredo do client nem o corpo inteiro.
 */
async function readOAuthError(response: Response) {
  try {
    const body = await response.json()
    return {
      error: shortText(body?.error),
      errorDescription: shortText(body?.error_description),
    }
  } catch {
    return { error: undefined, errorDescription: undefined }
  }
}

function hostOf(url: string): string | undefined {
  try {
    return new URL(url).host
  } catch {
    return undefined
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const code = searchParams.get('code')
    const state = searchParams.get('state') // Contains the return URL

    if (!code) {
      // O Keycloak devolve `error` em vez de `code` quando o login é
      // cancelado ou recusado.
      console.warn('[AUTH_CALLBACK] Retorno do login sem código', {
        error: shortText(searchParams.get('error')),
        errorDescription: shortText(searchParams.get('error_description')),
      })
      return NextResponse.redirect(loginFailedUrl(req))
    }

    const tokenUrl = `${process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL}/token`
    const params = new URLSearchParams({
      client_id: process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID!,
      client_secret: process.env.IDENTIDADE_CARIOCA_CLIENT_SECRET!,
      grant_type: 'authorization_code',
      code,
      redirect_uri: process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI!,
    })

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    })

    if (!response.ok) {
      // Causa comum: segredo ou client diferente entre o deploy e o Keycloak
      // (ex.: troca da Identidade Carioca v1 → v2). O host mostra qual
      // Keycloak foi chamado.
      console.error('[AUTH_CALLBACK] Troca do código pelo token falhou', {
        status: response.status,
        tokenHost: hostOf(tokenUrl),
        clientId: process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID,
        ...(await readOAuthError(response)),
      })
      return NextResponse.redirect(loginFailedUrl(req))
    }

    const data = await response.json()

    // Determine redirect destination
    const redirectUri = process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI!
    const baseRedirect = redirectUri.replace(
      /\/api\/auth\/callback\/keycloak$/,
      ''
    )

    const loginLoopCount = nextLoginLoopCount(
      req.cookies.get(LOGIN_LOOP_COOKIE)?.value
    )
    const isLoginLoop = loginLoopCount >= LOGIN_LOOP_MAX_CALLBACKS
    if (isLoginLoop) {
      console.warn('[AUTH_CALLBACK] Login loop detected, sending to home', {
        callbacksInWindow: loginLoopCount,
        state,
      })
    }

    // Use return URL from state if available, otherwise go to home
    let finalRedirectUrl = baseRedirect
    if (state && !isLoginLoop) {
      try {
        const decodedState = decodeURIComponent(state)
        // Validate it's a relative URL to prevent open redirect
        if (decodedState.startsWith('/') && !decodedState.startsWith('//')) {
          finalRedirectUrl = `${baseRedirect}${decodedState}`
        }
      } catch {
        // If decode fails, just use base redirect
      }
    }

    const res = NextResponse.redirect(finalRedirectUrl)
    res.cookies.set(
      'access_token',
      data.access_token,
      getAccessTokenCookieConfig()
    )
    res.cookies.set(
      'refresh_token',
      data.refresh_token,
      getRefreshTokenCookieConfig()
    )
    // Só para o `id_token_hint` do logout do Keycloak (v2). A v2 só devolve o
    // `id_token` quando o login pede `scope=openid` (ver `src/constants/url.ts`).
    // Sem ele, o logout segue como antes.
    if (typeof data.id_token === 'string' && data.id_token) {
      res.cookies.set('id_token', data.id_token, getIdTokenCookieConfig())
    }
    // Depois de quebrar o loop, zera a contagem: o próximo login segue normal.
    res.cookies.set(LOGIN_LOOP_COOKIE, isLoginLoop ? '' : `${loginLoopCount}`, {
      path: '/api/auth/callback',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: isLoginLoop ? 0 : LOGIN_LOOP_WINDOW_SECONDS,
    })

    // Marcador curto, legível pelo cliente, para o LoginEventTracker contar o
    // login no GA uma vez. Só existe com consentimento de análise e não leva
    // dados pessoais (nada de nome, CPF ou e-mail: o GA proíbe e a LGPD exige
    // minimização).
    const consent = parseCookieConsent(
      req.cookies.get(COOKIE_CONSENT_COOKIE)?.value
    )
    if (hasConsentFor(consent, 'analytics')) {
      res.cookies.set(LOGIN_MARKER_COOKIE, LOGIN_MARKER_VALUE, {
        path: '/',
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: LOGIN_MARKER_MAX_AGE,
      })
    }

    return res
  } catch (error) {
    console.error('[AUTH_CALLBACK] Erro inesperado no retorno do login', {
      message: shortText(
        error instanceof Error ? error.message : String(error)
      ),
    })
    return NextResponse.redirect(loginFailedUrl(req))
  }
}
