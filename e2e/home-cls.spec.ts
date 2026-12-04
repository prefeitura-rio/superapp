import { expect, type Page, test } from '@playwright/test'
import { applyE2ECookieConsent } from './fixtures/auth'

/**
 * CLS da home no celular enquanto a sessão é verificada.
 *
 * A home sai do CDN sem saber quem está logado: quem decide é o cliente, via
 * `/api/user/auth-status`. Tudo o que aparece ou some quando essa resposta
 * chega desloca a página. O caso que motivou o spec foi o banner "Você possui
 * N solicitações para acompanhar" (`requests-in-progress-banner.tsx`, só com
 * `FEATURE_SALESFORCE`): ele mostrava um skeleton durante a verificação, que
 * sumia para quem estava deslogado e puxava a página inteira para cima
 * (CLS ~0,1 no PageSpeed de staging).
 *
 * A resposta de `/api/user/auth-status` é segurada por um tempo fixo para o
 * resultado não depender da velocidade da máquina: tudo o que for pintado
 * antes dela é pintado de fato, e o que mudar depois conta como deslocamento.
 */

/** `FEATURE_SALESFORCE` é só de servidor e lida em runtime (na CI, "true"). */
const salesforceEnabled = process.env.FEATURE_SALESFORCE === 'true'

/** Tempo que a verificação da sessão fica pendente. */
const AUTH_STATUS_DELAY_MS = 1500

/** Bem abaixo do 0,1 do Core Web Vitals; o cabeçalho sozinho fica em ~0,003. */
const MAX_CLS = 0.02

interface LayoutShift {
  value: number
  sources: string[]
}

async function observarDeslocamentos(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __layoutShifts: LayoutShift[] }
    w.__layoutShifts = []
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as unknown as Array<{
        value: number
        hadRecentInput: boolean
        sources: Array<{
          node?: Node | null
          previousRect: DOMRectReadOnly
          currentRect: DOMRectReadOnly
        }>
      }>) {
        if (entry.hadRecentInput) continue
        w.__layoutShifts.push({
          value: entry.value,
          sources: entry.sources.map(s => {
            const el = s.node as HTMLElement | null | undefined
            const texto = (el?.textContent ?? '')
              .replace(/\s+/g, ' ')
              .slice(0, 40)
            return `${el?.tagName ?? '?'} «${texto}» y ${s.previousRect.y} → ${s.currentRect.y}`
          }),
        })
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
}

async function segurarAuthStatus(page: Page, isLoggedIn: boolean) {
  await page.route('**/api/user/auth-status', async route => {
    await new Promise(resolve => setTimeout(resolve, AUTH_STATUS_DELAY_MS))
    await route.fulfill({ json: { isLoggedIn } })
  })
}

/**
 * Abre a home e soma os deslocamentos até a última resposta que muda o topo
 * da página (`respostas`), mais um intervalo para o React re-renderizar e o
 * navegador registrar o que isso deslocou. Não espera `networkidle`: logada,
 * a home continua fazendo requisições.
 */
async function medirCls(page: Page, respostas: string[]) {
  const esperadas = respostas.map(url => page.waitForResponse(url))
  await page.goto('/')
  await Promise.all(esperadas)
  await page.waitForTimeout(1000)

  const shifts = await page.evaluate(
    () =>
      (window as unknown as { __layoutShifts: LayoutShift[] }).__layoutShifts
  )
  const cls = shifts.reduce((total, s) => total + s.value, 0)
  return { cls, shifts }
}

test.describe('Home: CLS enquanto a sessão é verificada (celular)', () => {
  test.skip(
    !salesforceEnabled,
    'Depende de FEATURE_SALESFORCE=true no servidor'
  )
  test.use({ viewport: { width: 412, height: 823 }, hasTouch: true })

  test.beforeEach(async ({ page, context }) => {
    await applyE2ECookieConsent(context)
    await observarDeslocamentos(page)
  })

  test('deslogado: nada desloca a página quando a sessão é resolvida', async ({
    page,
  }) => {
    await segurarAuthStatus(page, false)

    const { cls, shifts } = await medirCls(page, ['**/api/user/auth-status'])

    expect(cls, JSON.stringify(shifts, null, 2)).toBeLessThan(MAX_CLS)
  })

  test('logado sem solicitações para acompanhar: o banner não reserva espaço', async ({
    page,
  }) => {
    await segurarAuthStatus(page, true)
    await page.route('**/api/chamados', route =>
      route.fulfill({ json: { protocolos: [] } })
    )

    const { cls, shifts } = await medirCls(page, [
      '**/api/user/auth-status',
      '**/api/chamados',
    ])

    await expect(page.getByText(/para acompanhar/)).toHaveCount(0)
    expect(cls, JSON.stringify(shifts, null, 2)).toBeLessThan(MAX_CLS)
  })
})
