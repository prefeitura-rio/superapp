// @vitest-environment node
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createRealmKey,
  jwksResponse,
  KEYCLOAK_TEST_BASE,
  KEYCLOAK_TEST_JWKS_URL,
  signAccessToken,
  unsignedAccessToken,
} from '@/test/keycloak-token-fixture'

const BUCKET = 'bucket-sintetico'
const OWN_CPF = '11111111111'
const OTHER_CPF = '22222222222'
const OBJECT_UUID = 'a0f28c74-b297-482b-b6fd-ed43c58aa6c8'

const gcs = vi.hoisted(() => ({
  getSignedUrl: vi.fn(),
  download: vi.fn(),
}))
const jar = vi.hoisted(() => ({ token: undefined as string | undefined }))
const vehicleLookup = vi.hoisted(() => vi.fn())
const invitationLookup = vi.hoisted(() => vi.fn())

vi.mock('@google-cloud/storage', () => ({
  Storage: class {
    bucket() {
      return {
        file: () => ({
          getSignedUrl: gcs.getSignedUrl,
          download: gcs.download,
        }),
      }
    }
  },
}))

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === 'access_token' && jar.token
        ? { name, value: jar.token }
        : undefined,
  })),
}))

vi.mock('@/http/mobilidade/mobilidade', () => ({
  getCitizenCpfVehiclesVehicleId: vehicleLookup,
  getCitizenCpfVehicleInvitations: invitationLookup,
}))

const realmKey = createRealmKey('kid-realm')
const otherKey = createRealmKey('kid-outro')

function objectUrl(cpf: string) {
  return `https://storage.googleapis.com/${BUCKET}/mobilidade/${cpf}/vehicle/${OBJECT_UUID}.png`
}

function jsonRequest(path: string, body: unknown) {
  return new NextRequest(new URL(path, 'http://localhost:3000'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const signedUrlRequest = () =>
  jsonRequest('/api/cadmicro/files/signed-url', {
    contentType: 'application/pdf',
    kind: 'invoice',
  })
const signedReadRequest = (cpf = OWN_CPF) =>
  jsonRequest('/api/cadmicro/files/signed-read', { objectUrl: objectUrl(cpf) })
const contentRequest = (cpf = OWN_CPF) =>
  jsonRequest('/api/cadmicro/files/content', { objectUrl: objectUrl(cpf) })

const routeNames = ['signed-url', 'signed-read', 'content'] as const

describe('rotas de arquivo do CadMicro: sessão verificada', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubEnv('GCS_BUCKET_NAME', BUCKET)
    vi.stubEnv('GCS_CLIENT_EMAIL', 'app@projeto-sintetico.iam.example')
    vi.stubEnv('GCS_PRIVATE_KEY', 'chave-sintetica')
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL', KEYCLOAK_TEST_BASE)
    jar.token = undefined
    gcs.getSignedUrl.mockReset()
    gcs.getSignedUrl.mockResolvedValue(['https://assinado.example/objeto'])
    gcs.download.mockReset()
    gcs.download.mockResolvedValue([Buffer.from('conteudo-sintetico')])
    vehicleLookup.mockReset()
    invitationLookup.mockReset()
    invitationLookup.mockResolvedValue({ status: 200, data: { data: [] } })
    fetchMock.mockReset()
    fetchMock.mockImplementation(async (url: string) =>
      String(url) === KEYCLOAK_TEST_JWKS_URL
        ? jwksResponse([realmKey])
        : new Response('inesperado', { status: 500 })
    )
    vi.stubGlobal('fetch', fetchMock)
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  // O JWKS é guardado em memória pelo módulo; cada teste recarrega as rotas
  // para não herdar as chaves (ou a falha) do teste anterior.
  async function loadRoutes() {
    const [content, signedRead, signedUrl] = await Promise.all([
      import('../content/route'),
      import('../signed-read/route'),
      import('../signed-url/route'),
    ])
    return {
      'signed-url': () => signedUrl.POST(signedUrlRequest()),
      'signed-read': () => signedRead.POST(signedReadRequest()),
      content: () => content.POST(contentRequest()),
    }
  }

  const forgedTokens: Array<[string, () => string]> = [
    ['sem assinatura (alg none)', () => unsignedAccessToken({ cpf: OWN_CPF })],
    [
      'assinatura inválida com cabeçalho RS256',
      () => {
        const [header, payload] = signAccessToken(realmKey, {
          cpf: OWN_CPF,
        }).split('.')
        return `${header}.${payload}.assinatura-invalida`
      },
    ],
    [
      'assinado por outra chave com o kid do realm',
      () => signAccessToken(otherKey, { cpf: OWN_CPF }, { kid: realmKey.kid }),
    ],
    [
      'expirado, mesmo com a assinatura do realm',
      () => signAccessToken(realmKey, { cpf: OWN_CPF }, { expiresIn: -60 }),
    ],
    ['malformado', () => 'nao-e-jwt'],
  ]

  describe.each(routeNames)('POST %s', name => {
    it('recusa sem cookie com 401, sem gerar link nem baixar arquivo', async () => {
      const handlers = await loadRoutes()
      const response = await handlers[name]()

      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ error: 'Não autenticado' })
      expect(gcs.getSignedUrl).not.toHaveBeenCalled()
      expect(gcs.download).not.toHaveBeenCalled()
    })

    it.each(forgedTokens)(
      'recusa token %s com 401, sem gerar link nem baixar arquivo',
      async (_label, makeToken) => {
        const handlers = await loadRoutes()
        jar.token = makeToken()

        const response = await handlers[name]()

        expect(response.status).toBe(401)
        expect(await response.json()).toEqual({ error: 'Não autenticado' })
        expect(gcs.getSignedUrl).not.toHaveBeenCalled()
        expect(gcs.download).not.toHaveBeenCalled()
      }
    )

    it('responde 503 quando as chaves do realm não carregam, sem confiar no token', async () => {
      const handlers = await loadRoutes()
      fetchMock.mockImplementation(
        async () => new Response('fora', { status: 502 })
      )
      jar.token = signAccessToken(realmKey, { cpf: OWN_CPF })

      const response = await handlers[name]()

      expect(response.status).toBe(503)
      expect(gcs.getSignedUrl).not.toHaveBeenCalled()
      expect(gcs.download).not.toHaveBeenCalled()
    })

    it('recusa token válido sem CPF identificável com 401', async () => {
      const handlers = await loadRoutes()
      jar.token = signAccessToken(realmKey, {
        sub: 'sub-sem-cpf',
        preferred_username: 'usuario-sem-cpf',
      })

      const response = await handlers[name]()

      expect(response.status).toBe(401)
      expect(gcs.getSignedUrl).not.toHaveBeenCalled()
    })
  })

  describe('sessão válida continua funcionando', () => {
    beforeEach(() => {
      jar.token = signAccessToken(realmKey, { cpf: OWN_CPF })
    })

    it('signed-url rejeita PDF na foto do veículo', async () => {
      const { POST } = await import('../signed-url/route')
      const response = await POST(
        jsonRequest('/api/cadmicro/files/signed-url', {
          contentType: 'application/pdf',
          kind: 'vehicle',
        })
      )

      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({
        error: 'A foto do equipamento aceita apenas PNG ou JPEG.',
      })
      expect(gcs.getSignedUrl).not.toHaveBeenCalled()
    })

    it('signed-url gera o link de upload na pasta do próprio CPF', async () => {
      const handlers = await loadRoutes()
      const response = await handlers['signed-url']()

      expect(response.status).toBe(200)
      const body = await response.json()
      expect(body.signedUrl).toBe('https://assinado.example/objeto')
      expect(body.objectUrl).toMatch(
        new RegExp(
          `^https://storage\\.googleapis\\.com/${BUCKET}/mobilidade/${OWN_CPF}/invoice/[0-9a-f-]{36}\\.pdf$`
        )
      )
      expect(gcs.getSignedUrl).toHaveBeenCalledTimes(1)
    })

    it('signed-read gera o link de leitura de um arquivo do próprio CPF', async () => {
      const handlers = await loadRoutes()
      const response = await handlers['signed-read']()

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        signedUrl: 'https://assinado.example/objeto',
      })
    })

    it('content devolve o arquivo do próprio CPF', async () => {
      const handlers = await loadRoutes()
      const response = await handlers.content()

      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe('image/png')
      expect(Buffer.from(await response.arrayBuffer()).toString()).toBe(
        'conteudo-sintetico'
      )
    })

    it('segue recusando arquivo de outro CPF que não é de um veículo do cidadão', async () => {
      const [signedRead, content] = await Promise.all([
        import('../signed-read/route'),
        import('../content/route'),
      ])

      const withoutVehicle = await signedRead.POST(signedReadRequest(OTHER_CPF))
      expect(withoutVehicle.status).toBe(403)

      vehicleLookup.mockResolvedValue({ status: 404 })
      const refusedByVehicle = await content.POST(
        jsonRequest('/api/cadmicro/files/content', {
          objectUrl: objectUrl(OTHER_CPF),
          vehicleId: 'veiculo-sintetico',
        })
      )
      expect(refusedByVehicle.status).toBe(403)
      expect(gcs.getSignedUrl).not.toHaveBeenCalled()
      expect(gcs.download).not.toHaveBeenCalled()
    })

    it('libera arquivo de outro CPF quando ele é foto de um veículo do cidadão', async () => {
      const signedRead = await import('../signed-read/route')
      vehicleLookup.mockResolvedValue({
        status: 200,
        data: { vehicle_photo_url: objectUrl(OTHER_CPF) },
      })

      const response = await signedRead.POST(
        jsonRequest('/api/cadmicro/files/signed-read', {
          objectUrl: objectUrl(OTHER_CPF),
          vehicleId: 'veiculo-sintetico',
        })
      )

      expect(response.status).toBe(200)
      expect(vehicleLookup).toHaveBeenCalledWith(OWN_CPF, 'veiculo-sintetico')
    })

    it('libera a foto do veículo de outro CPF quando há convite pendente', async () => {
      const signedRead = await import('../signed-read/route')
      vehicleLookup.mockResolvedValue({ status: 404 })
      invitationLookup.mockResolvedValue({
        status: 200,
        data: {
          data: [
            {
              id: 'convite-sintetico',
              vehicle_id: 'veiculo-sintetico',
              status: 'pending',
              vehicle: { vehicle_photo_url: objectUrl(OTHER_CPF) },
            },
          ],
        },
      })

      const response = await signedRead.POST(
        jsonRequest('/api/cadmicro/files/signed-read', {
          objectUrl: objectUrl(OTHER_CPF),
          vehicleId: 'veiculo-sintetico',
        })
      )

      expect(response.status).toBe(200)
      expect(invitationLookup).toHaveBeenCalledWith(OWN_CPF)
    })
  })
})
