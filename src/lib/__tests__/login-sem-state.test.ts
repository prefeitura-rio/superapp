import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * DEV-1103: o login só pode começar por `redirectToKeycloakLogin`, que grava o
 * `state` do OAuth no cookie. Este teste varre o código do app atrás de quem
 * monte a URL de autorização do Keycloak por conta própria (sem `state`), que
 * reabriria o CSRF de login.
 */
const SRC = join(process.cwd(), 'src')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      return name === '__tests__' || name === 'node_modules'
        ? []
        : sourceFiles(path)
    }
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name)
      ? [path]
      : []
  })
}

// Sempre com `/`, para a comparação valer também no Windows (que usa `\`).
const rel = (path: string) => relative(process.cwd(), path).split(sep).join('/')

// Monta a URL de autorização (`/auth` + `response_type`) de um jeito ou de outro.
const AUTH_URL_BUILDERS = [
  /response_type/,
  /openid-connect\/auth\b/,
  /\/auth\?/,
]

const files = sourceFiles(SRC)

describe('início do login (DEV-1103)', () => {
  it('só o módulo do login monta a URL de autorização do Keycloak', () => {
    const builders = files.filter(path => {
      const text = readFileSync(path, 'utf8')
      return AUTH_URL_BUILDERS.some(pattern => pattern.test(text))
    })

    expect(builders.map(rel).sort()).toEqual(
      [
        // O único que monta a URL de login: sempre com `state` (cookie).
        'src/lib/keycloak-login.ts',
        // `post_logout_redirect_uri` do gov.br: destino depois do logout, não
        // início de login. Se o Keycloak devolver um `code` ali, o callback
        // recusa (sem `state`).
        'src/lib/govbr-logout.ts',
      ].sort()
    )
  })

  it('o middleware e a rota de login usam o redirect com state', () => {
    const middleware = readFileSync(join(SRC, 'middleware.ts'), 'utf8')
    const route = readFileSync(join(SRC, 'app/api/auth/login/route.ts'), 'utf8')

    expect(middleware).toContain('redirectToKeycloakLogin(')
    expect(route).toContain('redirectToKeycloakLogin(')
  })
})
