/**
 * Parâmetro `state` do OAuth 2.0 (RFC 6749 §10.12) no login pelo Keycloak da
 * Identidade Carioca (DEV-1103).
 *
 * Antes de cada ida ao endpoint `/auth` do Keycloak, o portal gera um valor
 * aleatório, grava-o num cookie httpOnly de curta duração e o envia como
 * `state`. O callback só troca o `code` por token quando o `state` da URL é
 * igual ao do cookie. Sem isso, um atacante levaria o navegador da vítima a
 * concluir o login com o `code` da conta dele (CSRF de login / fixação de
 * sessão), e o que a vítima preenchesse depois iria para a conta do atacante.
 *
 * A página de volta (caminho relativo) fica no mesmo cookie, depois do
 * `state`: `<state>.<caminho>`. O que vai ao Keycloak é só o `state`, que
 * deixou de ser previsível.
 *
 * Módulo puro, sem `next/server`: roda no middleware (Edge), nas rotas e em
 * componentes de cliente (via `constants/url`).
 */

/**
 * Com `Secure` (produção e staging, que rodam `next start`) o cookie leva o
 * prefixo `__Host-`: o navegador só o aceita com `Secure`, `Path=/` e sem
 * `Domain`, então um subdomínio irmão não consegue plantar um `state` que o
 * atacante conheça. Em desenvolvimento (HTTP) o prefixo faria o navegador
 * recusar o cookie, então o nome é o simples.
 */
const OAUTH_STATE_COOKIE_NAME_SECURE = '__Host-oauth_state'
const OAUTH_STATE_COOKIE_NAME_PLAIN = 'oauth_state'

/**
 * Tempo para concluir o login no Keycloak, que inclui a ida ao gov.br (criar a
 * conta ou recuperar a senha por e-mail leva minutos). Acompanha o "Login
 * timeout" padrão do Keycloak, 30 minutos: depois dele o `code` nem sairia.
 */
export const OAUTH_STATE_MAX_AGE_SECONDS = 30 * 60

const OAUTH_STATE_BYTES = 32
// 32 bytes em base64url sem padding = 43 caracteres
const OAUTH_STATE_LENGTH = 43
const OAUTH_STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/

/**
 * Tamanho máximo da página de volta, já codificada para o cookie. O navegador
 * descarta, sem aviso, cookie acima de ~4 KB, e sem o cookie o login seria
 * recusado; página de volta maior que isso é descartada e o login termina na
 * home.
 */
const RETURN_PATH_MAX_ENCODED_LENGTH = 1500

function isSecureCookie(): boolean {
  return process.env.NODE_ENV === 'production'
}

export function getOAuthStateCookieName(): string {
  return isSecureCookie()
    ? OAUTH_STATE_COOKIE_NAME_SECURE
    : OAUTH_STATE_COOKIE_NAME_PLAIN
}

export function getOAuthStateCookieConfig() {
  return {
    httpOnly: true,
    secure: isSecureCookie(),
    // Lax: o retorno do Keycloak é uma navegação GET de topo vinda de outro
    // site, e o cookie precisa ir junto.
    sameSite: 'lax' as const,
    path: '/',
    maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Novo `state` com 256 bits de um gerador criptograficamente seguro. */
export function generateOAuthState(): string {
  const bytes = new Uint8Array(OAUTH_STATE_BYTES)
  crypto.getRandomValues(bytes)
  return toBase64Url(bytes)
}

export function isWellFormedOAuthState(
  value: string | null | undefined
): value is string {
  return typeof value === 'string' && OAUTH_STATE_PATTERN.test(value)
}

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code < 0x20 || code === 0x7f) return true
  }
  return false
}

/**
 * Devolve a página de volta só se for um caminho do próprio app: começa com
 * `/`, não é `//host` nem `/\host` (o navegador lê a barra invertida como
 * barra), não tem caractere de controle e cabe no cookie. Senão, `null`.
 */
export function sanitizeReturnPath(
  value: string | null | undefined
): string | null {
  if (typeof value !== 'string' || value === '') return null
  if (!value.startsWith('/') || value.startsWith('//')) return null
  if (value.includes('\\') || hasControlCharacter(value)) return null
  if (encodeURIComponent(value).length > RETURN_PATH_MAX_ENCODED_LENGTH) {
    return null
  }
  return value
}

/** Valor do cookie: `<state>.<página de volta>` (a página pode ser vazia). */
export function encodeOAuthStateCookie(
  state: string,
  returnPath: string | null | undefined
): string {
  return `${state}.${sanitizeReturnPath(returnPath) ?? ''}`
}

export type OAuthStateCookie = {
  readonly state: string
  readonly returnPath: string | null
}

/**
 * Lê o cookie gravado por `encodeOAuthStateCookie`. Malformado, ausente ou
 * com página de volta que não é caminho do app: o `state` só vale se estiver
 * íntegro; a página de volta inválida é descartada (vai para a home).
 */
export function decodeOAuthStateCookie(
  value: string | null | undefined
): OAuthStateCookie | null {
  if (typeof value !== 'string' || value.length <= OAUTH_STATE_LENGTH) {
    return null
  }
  const state = value.slice(0, OAUTH_STATE_LENGTH)
  if (!isWellFormedOAuthState(state) || value[OAUTH_STATE_LENGTH] !== '.') {
    return null
  }
  return {
    state,
    returnPath: sanitizeReturnPath(value.slice(OAUTH_STATE_LENGTH + 1)),
  }
}

export type OAuthStateCheck =
  | { readonly ok: true }
  | {
      readonly ok: false
      readonly reason: 'missing_query_state' | 'missing_cookie' | 'mismatch'
    }

/**
 * Confere o `state` devolvido pelo Keycloak contra o do cookie. Falha
 * fechada: ausente, malformado ou diferente é recusado. A comparação não
 * para no primeiro caractere diferente.
 */
export function verifyOAuthState(
  queryState: string | null | undefined,
  cookieState: string | null | undefined
): OAuthStateCheck {
  if (!queryState) {
    return { ok: false, reason: 'missing_query_state' }
  }
  if (!isWellFormedOAuthState(cookieState)) {
    return { ok: false, reason: 'missing_cookie' }
  }
  if (queryState.length !== cookieState.length) {
    return { ok: false, reason: 'mismatch' }
  }
  let diff = 0
  for (let i = 0; i < cookieState.length; i++) {
    diff |= queryState.charCodeAt(i) ^ cookieState.charCodeAt(i)
  }
  return diff === 0 ? { ok: true } : { ok: false, reason: 'mismatch' }
}
