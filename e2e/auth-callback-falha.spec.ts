import { type APIRequestContext, expect, test } from '@playwright/test'
import { applyE2ECookieConsent } from './fixtures/auth'

/**
 * Login que falha no retorno (`/api/auth/callback/keycloak`) não pode virar
 * laço de redirecionamentos.
 *
 * Antes, a falha na troca do código pelo token mandava de volta à tela de
 * login do Keycloak. Com a sessão ainda viva lá, o Keycloak devolvia na hora
 * um código novo, que falhava de novo, até o navegador desistir com "too many
 * redirects" (staging, na troca para a Identidade Carioca v2). Agora a falha
 * leva à home, que é pública.
 *
 * O código inválido é recusado pelo próprio Keycloak do ambiente, então o
 * teste exercita a troca de verdade, sem simular o servidor de autenticação.
 *
 * Desde o DEV-1103 o callback só troca o código quando o `state` da URL é o que
 * o navegador gravou ao começar o login (`/api/auth/login`). Os testes que
 * exercitam a troca começam o login de verdade e devolvem o `state` e o cookie.
 */

const keycloakHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL ?? '')
      .host
  } catch {
    return ''
  }
})()

/** Começa o login como o navegador faria e devolve o `state` e o cookie gravado. */
async function startLogin(request: APIRequestContext) {
  const response = await request.get('/api/auth/login?returnUrl=%2Fcarteira', {
    maxRedirects: 0,
  })
  expect(response.status()).toBe(307)
  const state = new URL(response.headers().location).searchParams.get('state')
  expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/)
  const setCookie = response.headers()['set-cookie'] ?? ''
  expect(setCookie).toMatch(/HttpOnly/i)
  return { state, cookie: setCookie.split(';')[0] }
}

test.describe('Callback do login com falha', () => {
  test('código recusado pelo Keycloak (state conferido): volta para a home, não para o login', async ({
    request,
  }) => {
    const { state, cookie } = await startLogin(request)

    const response = await request.get(
      `/api/auth/callback/keycloak?code=codigo-invalido-e2e&state=${state}`,
      { maxRedirects: 0, headers: { cookie } }
    )

    expect(response.status()).toBe(307)
    const location = new URL(response.headers().location)
    expect(location.pathname).toBe('/')
    if (keycloakHost) expect(location.host).not.toBe(keycloakHost)
    const setCookie = response.headers()['set-cookie'] ?? ''
    expect(setCookie).not.toContain('access_token=')
  })

  test('retorno sem o state do login (code de outra pessoa): recusa e volta para a home', async ({
    request,
  }) => {
    const response = await request.get(
      '/api/auth/callback/keycloak?code=codigo-de-outra-pessoa',
      { maxRedirects: 0 }
    )

    expect(response.status()).toBe(307)
    expect(new URL(response.headers().location).pathname).toBe('/')
    const setCookie = response.headers()['set-cookie'] ?? ''
    expect(setCookie).not.toContain('access_token=')
    expect(setCookie).not.toContain('refresh_token=')
  })

  test('state diferente do cookie: recusa e volta para a home', async ({
    request,
  }) => {
    const { cookie } = await startLogin(request)

    const response = await request.get(
      '/api/auth/callback/keycloak?code=codigo-de-outra-pessoa&state=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      { maxRedirects: 0, headers: { cookie } }
    )

    expect(response.status()).toBe(307)
    expect(new URL(response.headers().location).pathname).toBe('/')
    const setCookie = response.headers()['set-cookie'] ?? ''
    expect(setCookie).not.toContain('access_token=')
  })

  test('login cancelado (retorno com error, sem code): volta para a home', async ({
    request,
  }) => {
    const response = await request.get(
      '/api/auth/callback/keycloak?error=access_denied&error_description=cancelado',
      { maxRedirects: 0 }
    )

    expect(response.status()).toBe(307)
    expect(new URL(response.headers().location).pathname).toBe('/')
  })

  test('no navegador, o retorno sem o state do login termina na home deslogada, sem laço', async ({
    page,
    context,
  }) => {
    await applyE2ECookieConsent(context)
    const navegacoes: string[] = []
    page.on('framenavigated', frame => {
      if (frame === page.mainFrame()) navegacoes.push(frame.url())
    })

    await page.goto(
      '/api/auth/callback/keycloak?code=codigo-invalido-e2e&state=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
    )

    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole('link', { name: /Faça seu login/i }).first()
    ).toBeVisible()
    // Uma ida ao callback e uma à home; nenhuma volta ao Keycloak.
    if (keycloakHost) {
      expect(navegacoes.some(url => url.includes(keycloakHost))).toBe(false)
    }
  })
})
