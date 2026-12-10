import { describe, expect, it } from 'vitest'
import { buildAuthUrl, LOGIN_ROUTE } from '../url'

describe('buildAuthUrl', () => {
  // DEV-1103: nenhuma página nem botão monta a URL do Keycloak; todos apontam
  // para a rota que grava o `state` do OAuth no cookie antes do redirect.
  it('aponta para a rota de login do app, nunca para o Keycloak', () => {
    expect(buildAuthUrl()).toBe(LOGIN_ROUTE)
    expect(LOGIN_ROUTE).toBe('/api/auth/login')
    expect(buildAuthUrl('/meu-perfil')).not.toContain('state=')
  })

  it('leva a página de volta em returnUrl, só para caminhos do próprio app', () => {
    const valid = new URL(buildAuthUrl('/servicos?x=1&y=2'), 'http://app.test')

    expect(valid.pathname).toBe(LOGIN_ROUTE)
    expect(valid.searchParams.get('returnUrl')).toBe('/servicos?x=1&y=2')
  })

  it.each([
    ['URL externa', 'https://evil.example/'],
    ['//host', '//evil.example'],
    ['/\\host', '/\\evil.example'],
    ['sem barra inicial', 'meu-perfil'],
    ['quebra de linha', '/ok\r\nSet-Cookie: x=1'],
    ['vazio', ''],
  ])('descarta a página de volta inválida (%s)', (_, returnUrl) => {
    expect(buildAuthUrl(returnUrl)).toBe(LOGIN_ROUTE)
  })

  it('descarta a página de volta grande demais para caber no cookie', () => {
    expect(buildAuthUrl(`/${'a'.repeat(2000)}`)).toBe(LOGIN_ROUTE)
  })
})
