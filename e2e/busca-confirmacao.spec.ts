import { expect, type Page, test } from '@playwright/test'
import { applyE2ECookieConsent } from './fixtures/auth'

const debounceMs = 500

function holdResponse() {
  let release: (() => void) | undefined
  const ready = new Promise<void>(resolve => {
    release = resolve
  })
  return { ready, release }
}

async function openSearch(
  page: Page,
  responseReady?: Promise<void>,
  path = '/busca'
) {
  const requests: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname === '/api/catalog-search') {
      requests.push(url.searchParams.get('q') ?? '')
    }
  })
  await page.route('**/api/catalog-search?q=iptu', async route => {
    await responseReady
    await route.fulfill({
      json: {
        items: [
          { id: 'demo-iptu', type: 'service', title: 'IPTU demonstração' },
        ],
      },
    })
  })

  const startTime = Date.now()
  await page.clock.install({ time: startTime })
  await page.goto(path)
  const input = page.getByPlaceholder('Do que você precisa?')
  await expect(input).toBeFocused()
  await page.clock.pauseAt(startTime + 60_000)

  return {
    input,
    requests,
    search: page.getByRole('button', { name: 'Search', exact: true }),
  }
}

for (const { viewport, hasTouch } of [
  { viewport: { width: 1366, height: 900 }, hasTouch: false },
  { viewport: { width: 375, height: 812 }, hasTouch: true },
] as const) {
  test.describe(`Confirmação da busca (${viewport.width}px)`, () => {
    test.use({ viewport, hasTouch, isMobile: hasTouch })

    test.beforeEach(async ({ context }) => {
      await applyE2ECookieConsent(context)
    })

    for (const action of [
      'Enter no campo',
      hasTouch ? 'toque na lupa' : 'clique na lupa',
      'Enter na lupa',
    ] as const) {
      test(`${action} consulta antes do debounce e não duplica a requisição`, async ({
        page,
      }) => {
        const { input, requests, search } = await openSearch(page)
        await input.fill('iptu')
        expect(requests).toEqual([])

        if (action === 'Enter no campo') {
          await input.press('Enter')
        } else if (action === 'Enter na lupa') {
          await page.keyboard.press('Tab')
          await expect(
            page.getByRole('button', { name: 'Clear search' })
          ).toBeFocused()
          await page.keyboard.press('Tab')
          await expect(search).toBeFocused()
          await page.keyboard.press('Enter')
        } else if (hasTouch) {
          await search.tap()
        } else {
          await search.click()
        }

        await expect.poll(() => requests, { timeout: 2_000 }).toEqual(['iptu'])
        await expect(
          page.getByRole('button', { name: /IPTU demonstração/ })
        ).toBeVisible()
        await page.clock.runFor(debounceMs)
        await expect(page).toHaveURL(/\/busca\?q=iptu$/)
        expect(requests).toEqual(['iptu'])
      })
    }

    test('digitação sem confirmação consulta sozinha após o debounce', async ({
      page,
    }) => {
      const { input, requests } = await openSearch(page)
      await input.fill('iptu')

      await page.clock.runFor(debounceMs - 1)
      expect(requests).toEqual([])
      await page.clock.runFor(1)

      await expect.poll(() => requests).toEqual(['iptu'])
      await expect(page).toHaveURL(/\/busca\?q=iptu$/)
    })

    test('Enter não consulta um termo curto mesmo com espaços', async ({
      page,
    }) => {
      const { input, requests } = await openSearch(page)
      await input.fill('  ip  ')
      await input.press('Enter')

      await page.clock.runFor(debounceMs)
      await expect(
        page.getByRole('heading', { name: 'Mais pesquisados' })
      ).toBeVisible()
      await expect(page).toHaveURL(/\/busca$/)
      expect(requests).toEqual([])
    })

    test('Enter reaproveita a consulta automática em andamento após redigitar o termo', async ({
      page,
    }) => {
      const response = holdResponse()
      const { input, requests } = await openSearch(page, response.ready)
      try {
        await input.fill('iptu')
        await page.clock.runFor(debounceMs)
        await expect.poll(() => requests).toEqual(['iptu'])

        await input.press('End')
        await input.press('Backspace')
        await input.press('u')
        await input.press('Enter')
      } finally {
        response.release?.()
      }

      await expect(page).toHaveURL(/\/busca\?q=iptu$/)
      expect(requests).toEqual(['iptu'])
    })

    test('limpar uma consulta em andamento preserva o histórico sem restaurar a URL', async ({
      page,
    }) => {
      const response = holdResponse()
      const { input, requests } = await openSearch(page, response.ready)
      try {
        await input.fill('iptu')
        await input.press('Enter')
        await expect.poll(() => requests).toEqual(['iptu'])

        await page.getByRole('button', { name: 'Clear search' }).click()
      } finally {
        response.release?.()
      }

      await expect(
        page.getByRole('button', { name: 'iptu', exact: true })
      ).toBeVisible()
      await expect(input).toHaveValue('')
      await expect(page).toHaveURL(/\/busca$/)
    })

    test('confirmar e limpar atualiza a URL mesmo com a navegação bloqueada', async ({
      page,
    }) => {
      const navigation = holdResponse()
      await page.route(
        url => url.pathname === '/busca' && url.searchParams.has('q'),
        async route => {
          await navigation.ready
          await route.continue()
        }
      )
      const { input, requests } = await openSearch(
        page,
        undefined,
        '/busca?tipo=servicos'
      )
      try {
        await input.fill('iptu')
        await input.press('Enter')
        await expect(
          page.getByRole('button', { name: /IPTU demonstração/ })
        ).toBeVisible()
        await expect(page).toHaveURL(/\/busca\?tipo=servicos&q=iptu$/)

        await page.getByRole('button', { name: 'Clear search' }).click()
        await expect(page).toHaveURL(/\/busca\?tipo=servicos$/)
        await expect(input).toHaveValue('')
        expect(requests).toEqual(['iptu'])
      } finally {
        navigation.release?.()
      }
    })
  })
}
