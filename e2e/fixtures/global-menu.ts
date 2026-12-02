import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Menu global como diálogo: o Menu do header é um botão que abre o dialog
 * por cima da tela atual, sem trocar de rota. O conteúdo traz o login
 * (visitante) ou o bloco do usuário, o X, os itens, o tema e o Sair.
 */

/** Botão Menu do header (no escopo dado; por padrão, a página toda). */
export function globalMenuTrigger(scope: Page | Locator) {
  return scope.getByRole('button', { name: 'Menu', exact: true })
}

/** Conteúdo do diálogo do menu global. */
export function globalMenu(page: Page) {
  return page.getByRole('dialog', { name: 'Menu' })
}

/**
 * Abre o menu global pelo botão Menu do header da página atual. A URL não
 * muda. Devolve o diálogo, já visível.
 */
export async function openGlobalMenu(
  page: Page,
  scope: Page | Locator = page
): Promise<Locator> {
  const pathname = new URL(page.url()).pathname
  const trigger = globalMenuTrigger(scope)
  await expect(trigger).toBeVisible({ timeout: 15000 })
  await trigger.click()

  const menu = globalMenu(page)
  await expect(menu).toBeVisible({ timeout: 15000 })
  expect(new URL(page.url()).pathname).toBe(pathname)
  return menu
}
