import { sanitizeReturnPath } from '../lib/oauth-state'

/**
 * Início do login na Identidade Carioca. Nenhuma página nem botão monta a URL
 * do Keycloak: todos apontam para esta rota, que grava o `state` do OAuth num
 * cookie httpOnly e só então redireciona ao Keycloak (DEV-1103). Quem usa em
 * `<a>`/`<Link>`: navegação completa, porque a resposta é um redirect para
 * outro site.
 */
export const LOGIN_ROUTE = '/api/auth/login'

export const REDIRECT_WHEN_SESSION_EXPIRED_ROUTE = '/sessao-expirada'

export const TICKET_FORM_BASE_URL =
  process.env.NEXT_PUBLIC_TICKET_FORM_BASE_URL ??
  'https://1746.staging.app.dados.rio/protocolo'

/**
 * Monta o link para entrar, com a página para onde voltar depois do login.
 * @param returnUrl - Caminho do próprio app (começa com `/`) para onde o
 * callback leva depois do login. Qualquer outra coisa (URL externa, `//host`)
 * é descartada e o login termina na home.
 * @returns Caminho de `LOGIN_ROUTE`, com `returnUrl` quando há página de volta.
 */
export function buildAuthUrl(returnUrl?: string): string {
  const safeReturnUrl = sanitizeReturnPath(returnUrl)
  if (!safeReturnUrl) return LOGIN_ROUTE

  return `${LOGIN_ROUTE}?${new URLSearchParams({ returnUrl: safeReturnUrl }).toString()}`
}
