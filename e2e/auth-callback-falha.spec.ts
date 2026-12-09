import { expect, test } from '@playwright/test'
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
 */

const keycloakHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL ?? '')
      .host
  } catch {
    return ''
  }
})()

test.describe('Callback do login com falha', () => {
  test('código recusado pelo Keycloak: volta para a home, não para o login', async ({
    request,
  }) => {
    const response = await request.get(
      '/api/auth/callback/keycloak?code=codigo-invalido-e2e&state=%2Fcarteira',
      { maxRedirects: 0 }
    )

    expect(response.status()).toBe(307)
    const location = new URL(response.headers().location)
    expect(location.pathname).toBe('/')
    if (keycloakHost) expect(location.host).not.toBe(keycloakHost)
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

  test('no navegador, a falha termina na home deslogada, sem laço', async ({
    page,
    context,
  }) => {
    await applyE2ECookieConsent(context)
    const navegacoes: string[] = []
    page.on('framenavigated', frame => {
      if (frame === page.mainFrame()) navegacoes.push(frame.url())
    })

    await page.goto(
      '/api/auth/callback/keycloak?code=codigo-invalido-e2e&state=%2Fcarteira'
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
