// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createRealmKey,
  jwksResponse,
  KEYCLOAK_TEST_BASE,
  KEYCLOAK_TEST_JWKS_URL,
  signAccessToken,
  unsignedAccessToken,
} from '@/test/keycloak-token-fixture'

const realmKey = createRealmKey('kid-realm')
const otherKey = createRealmKey('kid-outro')

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }))

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === 'access_token' && jar.token
        ? { name, value: jar.token }
        : undefined,
  })),
}))

const EMPTY = { cpf: '', name: '' }

describe('getUserInfoFromToken', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL', KEYCLOAK_TEST_BASE)
    jar.token = undefined
    fetchMock.mockReset()
    fetchMock.mockImplementation(async (url: string) =>
      String(url) === KEYCLOAK_TEST_JWKS_URL
        ? jwksResponse([realmKey])
        : new Response('inesperado', { status: 500 })
    )
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.resetModules()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  // O setup global troca `@/lib/user-info` por um dublê; aqui vale o real.
  async function load() {
    const actual =
      await vi.importActual<typeof import('@/lib/user-info')>('@/lib/user-info')
    return actual.getUserInfoFromToken
  }

  it('devolve CPF e nome de um token assinado pelo realm', async () => {
    const getUserInfoFromToken = await load()
    jar.token = signAccessToken(realmKey, {
      cpf: '11111111111',
      name: 'Fulana',
    })

    expect(await getUserInfoFromToken()).toEqual({
      cpf: '11111111111',
      name: 'Fulana',
    })
  })

  it('aceita as claims em maiúsculas e o preferred_username como CPF', async () => {
    const getUserInfoFromToken = await load()

    jar.token = signAccessToken(realmKey, {
      CPF: '22222222222',
      NOME: 'Beltrano',
    })
    expect(await getUserInfoFromToken()).toEqual({
      cpf: '22222222222',
      name: 'Beltrano',
    })

    jar.token = signAccessToken(realmKey, {
      preferred_username: '33333333333',
      name: 'Sicrano',
    })
    expect(await getUserInfoFromToken()).toEqual({
      cpf: '33333333333',
      name: 'Sicrano',
    })
  })

  it('sem cookie não há identidade e o JWKS nem é consultado', async () => {
    const getUserInfoFromToken = await load()

    expect(await getUserInfoFromToken()).toEqual(EMPTY)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('não devolve a identidade de um token forjado, de outra chave ou malformado', async () => {
    const getUserInfoFromToken = await load()
    const claims = { cpf: '00000000000', name: 'QA' }
    const [header, payload] = signAccessToken(realmKey, claims).split('.')

    for (const token of [
      unsignedAccessToken(claims),
      `${header}.${payload}.assinatura-invalida`,
      signAccessToken(otherKey, claims, { kid: realmKey.kid }),
      signAccessToken(otherKey, claims, { kid: 'kid-que-o-realm-nao-tem' }),
      'nao-e-jwt',
    ]) {
      jar.token = token
      expect(await getUserInfoFromToken()).toEqual(EMPTY)
    }
  })

  it('não devolve a identidade de um payload trocado depois da assinatura', async () => {
    const getUserInfoFromToken = await load()
    const [header, , signature] = signAccessToken(realmKey, {
      cpf: '11111111111',
      name: 'Fulana',
    }).split('.')
    const swapped = Buffer.from(
      JSON.stringify({
        sub: 'sub-sintetico',
        exp: Math.floor(Date.now() / 1000) + 3600,
        cpf: '99999999999',
        name: 'Outra',
      })
    ).toString('base64url')
    jar.token = `${header}.${swapped}.${signature}`

    expect(await getUserInfoFromToken()).toEqual(EMPTY)
  })

  it('mantém a identidade de um token do realm já expirado: o middleware renova na mesma requisição, e a página ainda vê o cookie antigo', async () => {
    const getUserInfoFromToken = await load()
    jar.token = signAccessToken(
      realmKey,
      { cpf: '11111111111', name: 'Fulana' },
      { expiresIn: -60 }
    )

    expect(await getUserInfoFromToken()).toEqual({
      cpf: '11111111111',
      name: 'Fulana',
    })
  })

  it('exige CPF e nome no token verificado', async () => {
    const getUserInfoFromToken = await load()

    jar.token = signAccessToken(realmKey, { cpf: '11111111111' })
    expect(await getUserInfoFromToken()).toEqual(EMPTY)

    jar.token = signAccessToken(realmKey, { name: 'Sem CPF' })
    expect(await getUserInfoFromToken()).toEqual(EMPTY)
  })

  it('falha fechada, sem lançar, quando as chaves do realm não carregam', async () => {
    const getUserInfoFromToken = await load()
    fetchMock.mockImplementation(
      async () => new Response('fora', { status: 502 })
    )
    jar.token = signAccessToken(realmKey, {
      cpf: '11111111111',
      name: 'Fulana',
    })

    expect(await getUserInfoFromToken()).toEqual(EMPTY)
    expect(console.error).toHaveBeenCalled()
  })

  it('não repete a consulta ao JWKS a cada chamada enquanto ele está fora', async () => {
    const getUserInfoFromToken = await load()
    fetchMock.mockImplementation(
      async () => new Response('fora', { status: 502 })
    )
    jar.token = signAccessToken(realmKey, {
      cpf: '11111111111',
      name: 'Fulana',
    })

    for (let i = 0; i < 5; i++) {
      expect(await getUserInfoFromToken()).toEqual(EMPTY)
    }

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
