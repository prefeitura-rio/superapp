import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  decodeOAuthStateCookie,
  encodeOAuthStateCookie,
  generateOAuthState,
  getOAuthStateCookieConfig,
  getOAuthStateCookieName,
  isWellFormedOAuthState,
  OAUTH_STATE_MAX_AGE_SECONDS,
  sanitizeReturnPath,
  verifyOAuthState,
} from '../oauth-state'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('generateOAuthState', () => {
  it('gera 256 bits em base64url, 43 caracteres', () => {
    const state = generateOAuthState()

    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(isWellFormedOAuthState(state)).toBe(true)
  })

  it('não repete: 500 valores, 500 distintos', () => {
    const states = new Set(
      Array.from({ length: 500 }, () => generateOAuthState())
    )

    expect(states.size).toBe(500)
  })

  it('usa o gerador criptográfico, não Math.random', () => {
    const random = vi.spyOn(Math, 'random')
    const getRandomValues = vi.spyOn(crypto, 'getRandomValues')

    generateOAuthState()

    expect(getRandomValues).toHaveBeenCalledTimes(1)
    expect(random).not.toHaveBeenCalled()
    random.mockRestore()
    getRandomValues.mockRestore()
  })
})

describe('verifyOAuthState', () => {
  const state = generateOAuthState()

  it('aceita quando o state da URL é o do cookie', () => {
    expect(verifyOAuthState(state, state)).toEqual({ ok: true })
  })

  it('recusa sem state na URL', () => {
    expect(verifyOAuthState(null, state)).toEqual({
      ok: false,
      reason: 'missing_query_state',
    })
    expect(verifyOAuthState('', state)).toMatchObject({ ok: false })
  })

  it('recusa sem cookie ou com cookie malformado', () => {
    for (const cookie of [undefined, null, '', 'curto', `${state}x`]) {
      expect(verifyOAuthState(state, cookie)).toEqual({
        ok: false,
        reason: 'missing_cookie',
      })
    }
  })

  it('recusa state diferente, inclusive de mesmo tamanho e de um só caractere', () => {
    const other = generateOAuthState()
    const oneChar = `${state.slice(0, -1)}${state.endsWith('A') ? 'B' : 'A'}`

    expect(verifyOAuthState(other, state)).toEqual({
      ok: false,
      reason: 'mismatch',
    })
    expect(verifyOAuthState(oneChar, state)).toEqual({
      ok: false,
      reason: 'mismatch',
    })
    expect(verifyOAuthState(`${state}x`, state)).toEqual({
      ok: false,
      reason: 'mismatch',
    })
  })

  it('o formato antigo (a página de volta no state) nunca confere', () => {
    expect(verifyOAuthState('%2Fmeu-perfil', state)).toMatchObject({
      ok: false,
    })
    expect(verifyOAuthState('/meu-perfil', '/meu-perfil')).toMatchObject({
      ok: false,
    })
  })
})

describe('sanitizeReturnPath', () => {
  it.each([
    '/',
    '/meu-perfil',
    '/servicos/cursos?classId=42&x=a%20b',
    '/servicos/trabalho/abc-123/inscricao#topo',
  ])('aceita o caminho do app %s', path => {
    expect(sanitizeReturnPath(path)).toBe(path)
  })

  it.each([
    undefined,
    null,
    '',
    'meu-perfil',
    'https://evil.example/',
    'javascript:alert(1)',
    '//evil.example',
    '//evil.example/meu-perfil',
    '/\\evil.example',
    '/ok\\..\\evil',
    '/ok\r\nSet-Cookie: a=b',
    '/ok\u0000',
    '/ok\u007f',
  ])('recusa %j', value => {
    expect(sanitizeReturnPath(value)).toBeNull()
  })

  it('recusa o que não cabe no cookie (limite do cookie de ~4 KB)', () => {
    expect(sanitizeReturnPath(`/${'a'.repeat(1400)}`)).not.toBeNull()
    expect(sanitizeReturnPath(`/${'a'.repeat(1600)}`)).toBeNull()
    // O limite é sobre o valor codificado: acento e espaço crescem 3x.
    expect(sanitizeReturnPath(`/${'ç'.repeat(400)}`)).toBeNull()
  })
})

describe('cookie do state', () => {
  const state = generateOAuthState()

  it('guarda o state e a página de volta e devolve os dois', () => {
    const value = encodeOAuthStateCookie(state, '/meu-perfil?aba=2')

    expect(value).toBe(`${state}./meu-perfil?aba=2`)
    expect(decodeOAuthStateCookie(value)).toEqual({
      state,
      returnPath: '/meu-perfil?aba=2',
    })
  })

  it('sem página de volta, ou com uma inválida, devolve só o state', () => {
    for (const returnPath of [undefined, null, '', '//evil.example']) {
      const value = encodeOAuthStateCookie(state, returnPath)

      expect(value).toBe(`${state}.`)
      expect(decodeOAuthStateCookie(value)).toEqual({
        state,
        returnPath: null,
      })
    }
  })

  it('cookie adulterado com página de volta externa perde a página, não o state', () => {
    expect(decodeOAuthStateCookie(`${state}.https://evil.example/`)).toEqual({
      state,
      returnPath: null,
    })
    expect(decodeOAuthStateCookie(`${state}.//evil.example`)).toEqual({
      state,
      returnPath: null,
    })
  })

  it.each([
    undefined,
    null,
    '',
    'lixo',
    '/meu-perfil',
    `${state}`,
    `${state}x/meu-perfil`,
    `${state.slice(1)}./meu-perfil`,
    `${'!'.repeat(43)}./meu-perfil`,
  ])('recusa o cookie malformado %j', value => {
    expect(decodeOAuthStateCookie(value)).toBeNull()
  })
})

describe('atributos do cookie', () => {
  it('em produção: __Host-, Secure, httpOnly, Lax, Path=/, sem Domain, 30 min', () => {
    vi.stubEnv('NODE_ENV', 'production')

    expect(getOAuthStateCookieName()).toBe('__Host-oauth_state')
    const config = getOAuthStateCookieConfig()
    expect(config).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
    })
    expect(config).not.toHaveProperty('domain')
    expect(OAUTH_STATE_MAX_AGE_SECONDS).toBe(1800)
  })

  it('fora de produção (HTTP local) o nome é simples: o prefixo __Host- exige Secure', () => {
    vi.stubEnv('NODE_ENV', 'development')

    expect(getOAuthStateCookieName()).toBe('oauth_state')
    expect(getOAuthStateCookieConfig()).toMatchObject({
      httpOnly: true,
      secure: false,
    })
  })
})
