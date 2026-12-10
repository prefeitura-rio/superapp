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

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }))
const dal = vi.hoisted(() => ({
  getDalCitizenCpf: vi.fn(),
  getDalCitizenCpfAvatar: vi.fn(),
  getDalCitizenCpfFirstlogin: vi.fn(),
}))

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === 'access_token' && jar.token
        ? { name, value: jar.token }
        : undefined,
  })),
}))

// Estas rotas leem a identidade de `@/lib/user-info`, que o setup global
// troca por um dublê: aqui vale o módulo real.
vi.mock('@/lib/user-info', async importOriginal => await importOriginal())

vi.mock('@/lib/dal', () => dal)

const CPF = '11111111111'

describe('rotas de identidade com access_token forjado', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL', KEYCLOAK_TEST_BASE)
    jar.token = undefined
    dal.getDalCitizenCpf.mockReset()
    dal.getDalCitizenCpf.mockResolvedValue({
      status: 200,
      data: { nome_exibicao: 'Nome de Exibição' },
    })
    dal.getDalCitizenCpfAvatar.mockReset()
    dal.getDalCitizenCpfAvatar.mockResolvedValue({ status: 404 })
    dal.getDalCitizenCpfFirstlogin.mockReset()
    dal.getDalCitizenCpfFirstlogin.mockResolvedValue({
      status: 200,
      data: { firstlogin: false },
    })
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

  const forged = () => unsignedAccessToken({ cpf: CPF, name: 'QA' })

  it('/api/user/auth-status: token forjado não é sessão; token do realm é', async () => {
    const { GET } = await import('../auth-status/route')

    jar.token = forged()
    expect(await (await GET()).json()).toEqual({ isLoggedIn: false })

    jar.token = signAccessToken(realmKey, { cpf: CPF, name: 'Fulana' })
    expect(await (await GET()).json()).toEqual({ isLoggedIn: true })
  })

  it('/api/user/header: token forjado não devolve CPF nem nome e não consulta o cidadão', async () => {
    const { GET } = await import('../header/route')

    jar.token = forged()
    const refused = await GET()
    expect(refused.status).toBe(200)
    expect(await refused.json()).toMatchObject({
      isLoggedIn: false,
      userName: '',
      userCpf: '',
    })
    expect(dal.getDalCitizenCpf).not.toHaveBeenCalled()
    expect(dal.getDalCitizenCpfAvatar).not.toHaveBeenCalled()

    jar.token = signAccessToken(realmKey, { cpf: CPF, name: 'Fulana' })
    expect(await (await GET()).json()).toMatchObject({
      isLoggedIn: true,
      userCpf: CPF,
    })
    expect(dal.getDalCitizenCpf).toHaveBeenCalledWith(CPF)
  })

  it('/api/user/onboarding-status: token forjado não consulta o primeiro login do CPF', async () => {
    const { GET } = await import('../onboarding-status/route')

    jar.token = forged()
    expect(await (await GET()).json()).toEqual({
      firstLogin: false,
      userInfo: null,
    })
    expect(dal.getDalCitizenCpfFirstlogin).not.toHaveBeenCalled()

    jar.token = signAccessToken(realmKey, { cpf: CPF, name: 'Fulana' })
    expect(await (await GET()).json()).toEqual({
      firstLogin: false,
      userInfo: { cpf: CPF, name: 'Fulana' },
    })
    expect(dal.getDalCitizenCpfFirstlogin).toHaveBeenCalledWith(CPF)
  })
})
