import { expect, type Page, test } from '@playwright/test'
import type { ModelsSearchItem } from '../src/http-app-catalogo/models'
import { applyE2ECookieConsent } from './fixtures/auth'

const searchResults: ModelsSearchItem[] = [
  {
    id: 'iptu-externo',
    type: 'service',
    title: 'Guia do IPTU (demonstração)',
    url: 'https://example.org/iptu',
  },
  { id: '990001', type: 'course', title: 'Curso de IPTU (demonstração)' },
]

const recentCourses: ModelsSearchItem[] = [
  { id: '990002', type: 'course', title: 'Curso recente A (demonstração)' },
  { id: '990003', type: 'course', title: 'Curso recente B (demonstração)' },
]

async function openSearch(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByPlaceholder('Do que você precisa?')).toBeFocused()
}

async function tabToList(page: Page, heading: string, count: number) {
  const list = page
    .getByRole('heading', { name: heading, exact: true })
    .locator('+ ul')
  const rows = list.locator(':scope > li')
  await expect(rows).toHaveCount(count)
  if (new URL(page.url()).searchParams.has('q')) {
    const clearSearch = page.getByRole('button', { name: 'Clear search' })
    await expect(clearSearch).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(clearSearch).toBeFocused()
  }
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('button', { name: 'Search', exact: true })
  ).toBeFocused()

  for (let index = 0; index < count; index += 1) {
    await page.keyboard.press('Tab')
    const focused = rows.nth(index).locator(':focus-visible')
    await expect(
      focused,
      `Tab deve alcançar o item ${index + 1} de ${heading}`
    ).toBeFocused()
    await expect(focused).toHaveCSS('outline-style', 'solid')
    await expect(focused).toHaveCSS('outline-width', '2px')
  }

  for (let index = count - 1; index > 0; index -= 1) {
    await page.keyboard.press('Shift+Tab')
    await expect(rows.nth(index - 1).locator(':focus-visible')).toBeFocused()
  }
  return rows.first()
}

for (const { name, viewport, hasTouch } of [
  { name: 'desktop', viewport: { width: 1366, height: 900 }, hasTouch: false },
  { name: 'mobile', viewport: { width: 375, height: 812 }, hasTouch: true },
]) {
  test.describe(`Busca por teclado (${name})`, () => {
    test.use({ viewport, hasTouch, isMobile: hasTouch })

    test.beforeEach(async ({ context, page }) => {
      await applyE2ECookieConsent(context)
      await page.route('**/api/catalog-search?*', async route => {
        const request = route.request()
        const params = new URL(request.url()).searchParams
        if (request.method() !== 'GET') return route.fallback()
        if (params.get('q') === 'iptu') {
          return route.fulfill({ json: { items: searchResults } })
        }
        if (
          params.get('types') === 'course' &&
          params.get('per_page') === '4'
        ) {
          return route.fulfill({ json: { items: recentCourses } })
        }
        return route.fallback()
      })
    })

    for (const { path, heading } of [
      { path: '/busca?q=iptu', heading: 'Resultados da Pesquisa' },
      {
        path: '/busca?tipo=mei&q=iptu',
        heading: 'Você também pode estar procurando',
      },
    ]) {
      test(`${heading}: Tab segue a lista e Enter abre o mesmo painel que o clique`, async ({
        page,
      }) => {
        await openSearch(page, path)
        const first = await tabToList(page, heading, searchResults.length)
        const drawer = page.getByRole('dialog', {
          name: 'Vamos redirecionar você para um link externo',
        })

        await page.keyboard.press('Enter')
        await expect(drawer).toBeVisible()

        await page.reload()
        await first
          .getByText('Guia do IPTU (demonstração)', { exact: true })
          .click()
        await expect(drawer).toBeVisible()
      })
    }

    test('Mais pesquisados: Tab segue a lista e Enter mantém o destino do clique', async ({
      page,
    }) => {
      await openSearch(page, '/busca')
      const first = await tabToList(page, 'Mais pesquisados', 6)
      const link = first.getByRole('link', { name: 'IPTU 2026' })
      await expect(link).toHaveAttribute(
        'href',
        /^\/servicos\/categoria\/(tributos\/iptu-2026|taxas\/iptu-2025-94ff5567)$/
      )
      const destination = await link.getAttribute('href')

      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(url => url.pathname === destination)

      await openSearch(page, '/busca')
      await link.click()
      await expect(page).toHaveURL(url => url.pathname === destination)
    })

    test('Mais recentes: Tab segue a lista e Espaço mantém o destino do clique', async ({
      page,
    }) => {
      await openSearch(page, '/busca?tipo=cursos')
      const first = await tabToList(page, 'Mais recentes', recentCourses.length)
      const destination = /\/servicos\/cursos\/990002$/

      await page.keyboard.press('Space')
      await expect(page).toHaveURL(destination)

      await openSearch(page, '/busca?tipo=cursos')
      await first
        .getByText('Curso recente A (demonstração)', { exact: true })
        .click()
      await expect(page).toHaveURL(destination)
    })

    test('Histórico: Tab alcança a consulta antes da remoção e Enter repete a busca', async ({
      page,
    }) => {
      await openSearch(page, '/busca?q=iptu')
      await expect(page.getByText('Guia do IPTU (demonstração)')).toBeVisible()
      await openSearch(page, '/busca')

      await page.keyboard.press('Tab')
      await expect(
        page.getByRole('button', { name: 'Search', exact: true })
      ).toBeFocused()
      for (let index = 0; index < 7; index += 1) {
        await page.keyboard.press('Tab')
      }
      const repeat = page.getByRole('button', { name: 'iptu', exact: true })
      await expect(repeat).toBeFocused()
      await expect(repeat).toHaveCSS('outline-style', 'solid')
      await page.keyboard.press('Tab')
      await expect(
        page.getByRole('button', { name: 'Remove "iptu" from search history' })
      ).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(repeat).toBeFocused()

      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/busca\?q=iptu$/)
      await expect(page.getByPlaceholder('Do que você precisa?')).toBeFocused()
    })
  })
}
