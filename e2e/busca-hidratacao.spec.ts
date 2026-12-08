import { expect, test } from '@playwright/test'
import { applyE2ECookieConsent } from './fixtures/auth'

const contextualSearches = [
  {
    path: '/busca?tipo=cursos',
    cachedPath: '/busca',
    query: '',
  },
  {
    path: '/busca?tipo=mei&q=iptu',
    cachedPath: '/busca?q=iptu',
    query: 'iptu',
  },
] as const

test.describe('HTML inicial da busca contextual', () => {
  test.use({ javaScriptEnabled: false })

  for (const { path } of contextualSearches) {
    test(`${path} mostra carregamento neutro sem JavaScript`, async ({
      page,
    }) => {
      const response = await page.goto(path)

      expect(response?.status()).toBe(200)
      await expect(
        page.getByText('Carregando busca', { exact: true })
      ).toBeAttached()
      await expect(
        page.getByRole('heading', { name: 'Mais pesquisados', exact: true })
      ).toHaveCount(0)
    })
  }
})

for (const { path, cachedPath, query } of [
  ...contextualSearches,
  { path: '/busca', cachedPath: '/busca', query: '' },
]) {
  for (const withCache of path === '/busca' ? [false] : [false, true]) {
    test(`${path} hidrata ${withCache ? 'com HTML reutilizado' : 'direto da origem'}`, async ({
      context,
      page,
    }) => {
      await applyE2ECookieConsent(context)
      const hydrationErrors: string[] = []
      function recordHydrationError(message: string) {
        if (
          /hydrat|Minified React error #(?:418|422|423|425)\b/i.test(message)
        ) {
          hydrationErrors.push(message)
        }
      }
      page.on('pageerror', error => recordHydrationError(error.message))
      page.on('console', message => {
        if (message.type() === 'error') recordHydrationError(message.text())
      })

      if (withCache) {
        // A chave do CDN inclui q, mas não tipo: uma navegação contextual
        // pode receber o documento que a busca geral populou no cache.
        const cached = await page.request.get(cachedPath)
        expect(cached.status()).toBe(200)
        await page.route(
          url => `${url.pathname}${url.search}` === path,
          route => route.fulfill({ response: cached }),
          { times: 1 }
        )
      }

      await page.goto(path)

      const input = page.getByPlaceholder('Do que você precisa?')
      await expect(input).toBeFocused()
      await expect(input).toHaveValue(query)
      if (!query) {
        await expect(
          page.getByRole('heading', {
            name: path === '/busca' ? 'Mais pesquisados' : 'Mais recentes',
            exact: true,
          })
        ).toBeVisible()
      }
      expect(hydrationErrors).toEqual([])
    })
  }
}
