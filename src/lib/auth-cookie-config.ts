/**
 * Configuração centralizada e segura para cookies de autenticação
 * Garante consistência entre OAuth callback e refresh de tokens
 *
 * IMPORTANTE: Estas configurações seguem as best practices de segurança
 * e atendem aos requisitos de navegadores modernos (Chrome 80+, Safari 13+)
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies
 * @see https://web.dev/samesite-cookies-explained/
 */

import { sessionCookieMaxAge } from './token-refresh'

/**
 * Vida dos cookies de sessão, em segundos.
 *
 * O access token (e o id token) duram poucos minutos. O refresh dura cerca
 * de um dia e é rotacionado a cada renovação: o `exp` novo é a vida que
 * resta. Os três cookies usam esse `exp`. Se o cookie do refresh morrer
 * antes, o browser apaga um token ainda válido e a próxima navegação cai
 * em `/sessao-expirada`.
 *
 * Sem `exp` legível no refresh, o fallback é um dia.
 */

/**
 * Configuração base compartilhada entre access e refresh tokens
 *
 * - httpOnly: Previne acesso via JavaScript (proteção contra XSS)
 * - secure: Garante transmissão apenas via HTTPS em produção
 * - sameSite: 'lax' protege contra CSRF mantendo navegabilidade
 * - path: '/' torna o cookie disponível em todas as rotas
 */
export const AUTH_COOKIE_CONFIG = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  // NOTA: Descomente a linha abaixo se precisar compartilhar cookies entre subdomínios
  // domain: '.rio.gov.br',
} as const

/**
 * `maxAge` compartilhado pelos três cookies, a partir do refresh que vai
 * ser gravado. Access e id token ficam no jar além do próprio `exp` para o
 * middleware ainda ver a sessão e renovar.
 */
export const getAccessTokenCookieConfig = (refreshToken?: string) => ({
  ...AUTH_COOKIE_CONFIG,
  maxAge: sessionCookieMaxAge(refreshToken),
})

/**
 * Retorna configuração completa para id_token cookie.
 * Só serve de `id_token_hint` no logout do Keycloak. Vive o mesmo que o
 * refresh, para o hint continuar disponível enquanto a sessão puder ser
 * renovada. O Keycloak 26 aceita `id_token_hint` expirado no logout
 * (testado na v2 de staging em 02/12/2026).
 */
export const getIdTokenCookieConfig = (refreshToken?: string) =>
  getAccessTokenCookieConfig(refreshToken)

/**
 * Retorna configuração completa para refresh_token cookie.
 * O `maxAge` é o tempo que resta no próprio JWT de refresh.
 */
export const getRefreshTokenCookieConfig = (refreshToken?: string) =>
  getAccessTokenCookieConfig(refreshToken)
