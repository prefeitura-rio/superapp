import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Menu global como rota (PR #874): o Menu do header é um link para
 * `/menu?from=<rota atual>`, e a página `/menu` cobre a tela inteira com o
 * login (visitante) ou o bloco do usuário, o X, os itens, o tema e o Sair.
 */

/** Destino do link Menu do header numa rota. */
export function globalMenuHref(pathname: string) {
  return `/menu?from=${encodeURIComponent(pathname)}`
}

/** Link Menu do header (no escopo dado; por padrão, a página toda). */
export function globalMenuTrigger(scope: Page | Locator) {
  return scope.getByRole('link', { name: 'Menu', exact: true })
}

/**
 * Conteúdo da página `/menu`: a camada fixa que tem o botão de fechar. Escopo
 * para não casar com o footer do layout, que tem links de mesmo nome
 * (Serviços, Termos de uso…).
 */
export function globalMenu(page: Page) {
  return page
    .locator('div.fixed.inset-0')
    .filter({ has: page.getByRole('button', { name: 'Fechar menu' }) })
}

/**
 * Abre o menu global pelo link Menu do header da página atual: confere o
 * destino (`/menu?from=<rota atual>`), clica, espera a navegação para ele e
 * devolve o conteúdo do menu, já visível.
 */
export async function openGlobalMenu(
  page: Page,
  scope: Page | Locator = page
): Promise<Locator> {
  const from = new URL(page.url()).pathname
  const trigger = globalMenuTrigger(scope)
  await expect(trigger).toHaveAttribute('href', globalMenuHref(from), {
    timeout: 15000,
  })
  await trigger.click()

  await page.waitForURL(
    url => url.pathname === '/menu' && url.searchParams.get('from') === from,
    { timeout: 15000 }
  )
  const menu = globalMenu(page)
  await expect(menu).toBeVisible()
  return menu
}
