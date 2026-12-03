import { expect, type Page, test } from '@playwright/test'
import { applyE2ECookieConsent } from './fixtures/auth'

/**
 * LCP da home no celular: o que aparece na tela antes de o JS do app rodar.
 *
 * Os bundles do Next (`/_next/static/chunks/*.js`) são bloqueados, então o
 * React nunca hidrata. Os scripts inline do HTML continuam rodando, como num
 * celular lento em que o JS ainda está baixando: o de pré-pintura do banner de
 * cookies (`src/lib/cookie-consent/pre-paint.ts`) e o que revela o conteúdo
 * do `loading.tsx` da home.
 *
 * Se algo do topo voltar a depender da hidratação (skeleton até o JS, banner
 * só no cliente), estes testes quebram.
 */

const homeBannersV3Enabled = process.env.FEATURE_HOME_BANNERS_V3 === 'true'

async function gotoHomeSemHidratacao(page: Page) {
  await page.route(/\/_next\/static\/chunks\/.*\.js(\?.*)?$/, route =>
    route.abort()
  )
  await page.goto('/')
}

test.describe('Home antes da hidratação (JS do app bloqueado)', () => {
  test.use({ viewport: { width: 412, height: 823 }, hasTouch: true })

  test('visitante novo vê o banner de cookies já no HTML do servidor', async ({
    page,
  }) => {
    await gotoHomeSemHidratacao(page)

    const banner = page.getByRole('region', {
      name: 'Consentimento de cookies',
    })
    await expect(banner).toBeVisible()
    await expect(banner).toContainText('Usamos cookies necessários')
    await expect(
      banner.getByRole('button', { name: 'Aceitar todos' })
    ).toBeVisible()
    await expect(page.locator('html')).not.toHaveAttribute(
      'data-cookie-consent'
    )
  })

  test('quem já escolheu não vê o banner nem antes de o JS rodar', async ({
    page,
    context,
  }) => {
    await applyE2ECookieConsent(context)
    await gotoHomeSemHidratacao(page)

    // O HTML vem do cache público e sempre traz o banner; o script de
    // pré-pintura marca o <html> e o CSS o esconde.
    await expect(page.locator('html')).toHaveAttribute(
      'data-cookie-consent',
      ''
    )
    const banner = page.locator('[aria-label="Consentimento de cookies"]')
    await expect(banner).toHaveCount(1)
    await expect(banner).toBeHidden()
  })

  test('o logo do cabeçalho aparece sem JS (máscara CSS pintada na cor do tema)', async ({
    page,
    context,
  }) => {
    await applyE2ECookieConsent(context)
    await gotoHomeSemHidratacao(page)

    const logo = page.locator('header .pref-logo-mask').first()
    await expect(logo).toBeVisible()
    const style = await logo.evaluate(el => {
      const s = getComputedStyle(el)
      return {
        mask: s.maskImage || s.getPropertyValue('-webkit-mask-image'),
        color: s.backgroundColor,
      }
    })
    expect(style.mask).toContain('pref-logo-mask.png')
    expect(style.color).not.toBe('rgba(0, 0, 0, 0)')
  })

  test('sem FEATURE_HOME_BANNERS_V3: a faixa de banners do celular já vem pronta, com a 1ª imagem prioritária', async ({
    page,
    context,
  }) => {
    test.skip(
      homeBannersV3Enabled,
      'Só roda com FEATURE_HOME_BANNERS_V3 desligada no servidor (padrão de produção)'
    )
    await applyE2ECookieConsent(context)
    await gotoHomeSemHidratacao(page)

    // O 1º banner depende das flags de build (Cadmicro ou vagas); vale o
    // primeiro da faixa do celular, seja qual for.
    const primeiraImagem = page.locator('div.sm\\:hidden img').first()
    await expect(primeiraImagem).toBeVisible()
    await expect(primeiraImagem).toHaveAttribute('loading', 'eager')
    await expect(primeiraImagem).toHaveAttribute('fetchpriority', 'high')
    await expect(page.getByText('Cursos da Prefeitura')).toBeVisible()
  })

  test('com FEATURE_HOME_BANNERS_V3: o carrossel já vem pronto no HTML', async ({
    page,
    context,
  }) => {
    test.skip(
      !homeBannersV3Enabled,
      'Depende de FEATURE_HOME_BANNERS_V3=true no servidor'
    )
    await applyE2ECookieConsent(context)
    await gotoHomeSemHidratacao(page)

    const carousel = page.getByRole('region', { name: 'Destaques' })
    await expect(carousel).toBeVisible()
    await expect(
      carousel.getByRole('link', { name: /Carioca Digital e 1746/ })
    ).toBeVisible()
  })
})
