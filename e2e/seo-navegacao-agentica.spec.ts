import { expect, test } from '@playwright/test'
import { applyE2ECookieConsent } from './fixtures/auth'

/**
 * Auditorias de SEO e de "Navegação agêntica" do Lighthouse (PageSpeed).
 *
 * - `/llms.txt` e `/.well-known/*` passavam pelo middleware e iam para o 307
 *   do login. O Lighthouse lia o HTML do Keycloak como llms.txt (sem H1, sem
 *   links) e como manifesto ARD inválido. Agora o llms.txt é servido de fato e
 *   `/.well-known/*` sem arquivo responde 404 (auditoria ARD "não aplicável").
 * - O link "Mais" da grade de categorias da home reprovava a auditoria
 *   link-text (texto não descritivo).
 */

test.describe('llms.txt e /.well-known', () => {
  test('/llms.txt responde Markdown com H1 e links, sem passar pelo login', async ({
    request,
  }) => {
    const response = await request.get('/llms.txt', { maxRedirects: 0 })

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/markdown')
    const text = await response.text()
    expect(text.startsWith('# Pref.Rio\n')).toBe(true)
    expect(text).toMatch(/^- \[[^\]]+\]\(https?:\/\/[^)]+\/servicos\): /m)
  })

  test('/.well-known/ard.json sem manifesto responde 404, não o login', async ({
    request,
  }) => {
    const response = await request.get('/.well-known/ard.json', {
      maxRedirects: 0,
    })

    expect(response.status()).toBe(404)
    expect(response.headers().location).toBeUndefined()
  })
})

test.describe('Home: texto dos links (SEO)', () => {
  test.use({ viewport: { width: 412, height: 823 }, hasTouch: true })

  test('o link "Mais" da grade de categorias tem texto descritivo', async ({
    page,
    context,
  }) => {
    await applyE2ECookieConsent(context)
    await page.goto('/')

    const mais = page.getByRole('link', { name: 'Mais categorias de serviços' })
    await expect(mais.first()).toBeVisible()
    await expect(mais.first()).toHaveAttribute('href', '/servicos')

    // O Lighthouse avalia o texto do link (innerText), não o nome acessível.
    const textos = await page
      .locator('main a[href="/servicos"]')
      .evaluateAll(links =>
        links.map(link =>
          // biome-ignore lint/performance/useDomNodeTextContent: é o innerText que o Lighthouse lê
          (link as HTMLElement).innerText.replace(/\s+/g, ' ')
        )
      )
    expect(textos.length).toBeGreaterThan(0)
    for (const texto of textos) {
      expect(texto.trim().toLowerCase()).not.toBe('mais')
    }
  })
})
