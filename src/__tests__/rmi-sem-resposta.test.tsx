import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { updateUserEmail } from '@/actions/update-user-email'
import MeiPage from '@/app/(app)/(logged-in-out)/servicos/(servicos)/mei/(main)/page'
import AutorizacoesPage from '@/app/(app)/(logged-in)/meu-perfil/autorizacoes/page'
import AvatarPage from '@/app/(app)/(logged-in)/meu-perfil/avatar/page'
import EnderecoPage from '@/app/(app)/(logged-in)/meu-perfil/endereco/page'
import InformacoesPessoaisPage from '@/app/(app)/(logged-in)/meu-perfil/informacoes-pessoais/page'
import ProfilePage from '@/app/(app)/(logged-in)/meu-perfil/page'
import { GET as getBrands } from '@/app/api/cadmicro/catalog/brands/route'
import { GET as getColors } from '@/app/api/cadmicro/catalog/colors/route'
import { GET as getModels } from '@/app/api/cadmicro/catalog/models/route'
import { POST as signedRead } from '@/app/api/cadmicro/files/signed-read/route'
import { GET as getInvitations } from '@/app/api/cadmicro/invitations/route'
import { GET as getVehicle } from '@/app/api/cadmicro/vehicles/[vehicleId]/route'
import { GET as getVehicles } from '@/app/api/cadmicro/vehicles/route'
import { GET as chamados } from '@/app/api/chamados/[protocolo]/route'
import { GET as listaDeChamados } from '@/app/api/chamados/route'
import { GET as chamadosPublico } from '@/app/api/chamados-publico/[protocolo]/route'
import { GET as getDepartment } from '@/app/api/departments/[cdUa]/route'
import { GET as getBancoCurriculos } from '@/app/api/user/empregos/banco-curriculos/route'
import { GET as getCurriculo } from '@/app/api/user/empregos/curriculo/route'
import { GET as getHeader } from '@/app/api/user/header/route'
import { GET as getOnboardingStatus } from '@/app/api/user/onboarding-status/route'
import { GET as getWallet } from '@/app/api/user/wallet/route'
import { MeiPageClient } from '@/app/components/mei'
import { isTimeoutError } from '@/lib/upstream-timeout'
import {
  apiSemResposta,
  restauraTempoLimiteDasApis,
} from '@/test/api-sem-resposta'
import { propsDe } from '@/test/find-element'
import {
  goApiSemResposta,
  restauraTempoLimiteDoGoApi,
} from '@/test/go-api-sem-resposta'

/**
 * DEV-1156 — o RMI aceitando a conexão e nunca respondendo. Antes, as rotas e as
 * páginas que dependem dele esperavam o corte do balanceador (30 s com streaming,
 * 60 s sem); agora o mutator aborta a chamada no tempo limite e o `catch` que já
 * existe roda, ou a rota responde 504 JSON da aplicação.
 */

// Folga larga para um tempo limite curto; o defeito original passava de 30 s.
const LIMITE_DO_TESTE_MS = 5_000

vi.mock('@/lib/cadmicro/authenticate-citizen', () => ({
  authenticateCadmicroCitizen: vi.fn(async () => ({
    ok: true,
    cpfDigits: '00000000191',
  })),
}))
vi.mock('@/lib/cadmicro/gcs', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/cadmicro/gcs')>()),
  getGcsCredentials: vi.fn(() => ({
    bucketName: 'bucket-de-teste',
    clientEmail: 'sa@example.test',
    privateKey: 'chave-de-teste',
  })),
  // O arquivo é de outro CPF: a autorização cai na leitura do veículo, no RMI.
  parseCadmicroObjectUrl: vi.fn(() => ({
    cpfDigits: '99999999999',
    objectPath: 'cadmicro/99999999999/doc.pdf',
  })),
}))

function get(path: string): NextRequest {
  return new NextRequest(`http://localhost${path}`)
}

async function medir<T>(acao: () => Promise<T>) {
  const inicio = Date.now()
  const resultado = await acao()
  return { resultado, duracaoMs: Date.now() - inicio }
}

describe('RMI sem responder', () => {
  beforeEach(() => {
    apiSemResposta('rmi')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  describe('rotas /api: 504 JSON da aplicação, não o 502 HTML do balanceador', () => {
    it('/api/user/onboarding-status', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getOnboardingStatus()
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      expect(response.headers.get('content-type')).toContain('application/json')
      expect(response.headers.get('cache-control')).toContain('no-store')
      await expect(response.json()).resolves.toEqual({
        firstLogin: false,
        userInfo: null,
        error: 'upstream_timeout',
      })
    })

    it('/api/departments/[cdUa]', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getDepartment(get('/api/departments/123'), {
          params: Promise.resolve({ cdUa: '123' }),
        })
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toEqual({
        error: 'upstream_timeout',
      })
    })

    it('/api/cadmicro/vehicles', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getVehicles()
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      expect(response.headers.get('cache-control')).toContain('no-store')
      await expect(response.json()).resolves.toEqual({
        error: 'upstream_timeout',
      })
    })

    it('/api/cadmicro/vehicles/[vehicleId]', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getVehicle(get('/api/cadmicro/vehicles/abc'), {
          params: Promise.resolve({ vehicleId: 'abc' }),
        })
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
    })

    it('/api/cadmicro/invitations', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getInvitations()
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
    })

    it.each([
      ['brands', () => getBrands()],
      ['colors', () => getColors()],
      [
        'models',
        () => getModels(new Request('http://localhost/api?brand_id=1')),
      ],
    ])('/api/cadmicro/catalog/%s', async (_nome, chamar) => {
      const { resultado: response, duracaoMs } = await medir(chamar)

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
    })

    it('/api/cadmicro/files/signed-read: a leitura do veículo no RMI não vira "sem permissão"', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        signedRead(
          new NextRequest('http://localhost/api/cadmicro/files/signed-read', {
            method: 'POST',
            body: JSON.stringify({
              objectUrl:
                'https://storage.googleapis.com/bucket-de-teste/cadmicro/99999999999/doc.pdf',
              vehicleId: 'abc',
            }),
          })
        )
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toEqual({
        error: 'upstream_timeout',
      })
    })

    it('/api/user/empregos/banco-curriculos, com o Go API também mudo', async () => {
      goApiSemResposta()

      const { resultado: response, duracaoMs } = await medir(() =>
        getBancoCurriculos()
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      expect(response.headers.get('cache-control')).toContain('no-store')
      await expect(response.json()).resolves.toEqual({
        error: 'upstream_timeout',
      })
      restauraTempoLimiteDoGoApi()
    })

    it('/api/user/empregos/curriculo, com o Go API também mudo', async () => {
      goApiSemResposta()

      const { resultado: response, duracaoMs } = await medir(() =>
        getCurriculo()
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toMatchObject({
        formacoes: [],
        termos: false,
        error: 'upstream_timeout',
      })
      restauraTempoLimiteDoGoApi()
    })
  })

  describe('rotas /api que já degradam: 200 com o que sabem, sem somar esperas', () => {
    it('/api/user/header usa o nome do token (só o primeiro) e lê os dois dados do RMI juntos', async () => {
      const tempoLimiteMs = 600
      const chegadas = apiSemResposta('rmi', tempoLimiteMs)

      const { resultado: response, duracaoMs } = await medir(() => getHeader())

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({
        isLoggedIn: true,
        userName: 'Test',
        userCpf: '12345678901',
        userAvatarUrl: null,
        userAvatarName: null,
      })
      expect(chegadas).toHaveLength(2)
      // Em sequência, a segunda leitura só começaria depois do tempo limite da primeira.
      expect(duracaoMs).toBeLessThan(tempoLimiteMs * 1.5)
    })

    it('/api/user/wallet devolve a carteira vazia e lê o RMI em paralelo', async () => {
      const tempoLimiteMs = 600
      const chegadas = apiSemResposta('rmi', tempoLimiteMs)

      const { resultado: response, duracaoMs } = await medir(() => getWallet())

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({ pets: [] })
      expect(chegadas).toHaveLength(3)
      // Em sequência, as três leituras somariam 3 tempos limites.
      expect(duracaoMs).toBeLessThan(tempoLimiteMs * 2)
    })
  })

  describe('chamados do 1746 legado (SGRC), lidos do RMI', () => {
    beforeEach(() => {
      vi.stubEnv('FEATURE_SALESFORCE', 'true')
      vi.stubEnv('FEATURE_SGRC_HISTORICO', 'true')
    })

    it('/api/chamados?origem=sgrc', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        listaDeChamados(get('/api/chamados?origem=sgrc'))
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
      await expect(response.json()).resolves.toEqual({
        error: 'Não foi possível consultar os chamados',
      })
    })

    it('/api/chamados/[protocolo] do titular', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        chamados(get('/api/chamados/RIO-12345678-9'), {
          params: Promise.resolve({ protocolo: 'RIO-12345678-9' }),
        })
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toEqual({
        error: 'Não foi possível consultar o chamado',
      })
    })

    it('/api/chamados-publico/[protocolo]', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        chamadosPublico(get('/api/chamados-publico/RIO-12345678-9'), {
          params: Promise.resolve({ protocolo: 'RIO-12345678-9' }),
        })
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
    })
  })

  describe('páginas: o catch que já existe roda', () => {
    it('/meu-perfil lê os dois dados do RMI juntos', async () => {
      const tempoLimiteMs = 600
      const chegadas = apiSemResposta('rmi', tempoLimiteMs)

      const { resultado: pagina, duracaoMs } = await medir(() => ProfilePage())

      expect(pagina).toBeTruthy()
      expect(chegadas).toHaveLength(2)
      expect(duracaoMs).toBeLessThan(tempoLimiteMs * 1.5)
    })

    it.each([
      ['/meu-perfil/informacoes-pessoais', () => InformacoesPessoaisPage()],
      ['/meu-perfil/endereco', () => EnderecoPage()],
      ['/meu-perfil/avatar', () => AvatarPage()],
      ['/meu-perfil/autorizacoes', () => AutorizacoesPage()],
    ])('%s', async (_rota, chamar) => {
      const { resultado: pagina, duracaoMs } = await medir(chamar)

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(pagina).toBeTruthy()
    })

    it('/servicos/mei sem o CNPJ do RMI mostra as propostas vazias', async () => {
      goApiSemResposta()

      const { resultado: pagina, duracaoMs } = await medir(() => MeiPage())

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(
        propsDe<{ userProposals: unknown[] }>(pagina, MeiPageClient)
          ?.userProposals
      ).toEqual([])
      restauraTempoLimiteDoGoApi()
    })
  })

  describe('Server Actions: terminam com TimeoutError, como em qualquer falha de rede da action', () => {
    it('updateUserEmail', async () => {
      const { resultado: erro, duracaoMs } = await medir(() =>
        updateUserEmail({ valor: 'cidada@example.test' }).catch(
          (e: unknown) => e
        )
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(isTimeoutError(erro)).toBe(true)
    })
  })
})
