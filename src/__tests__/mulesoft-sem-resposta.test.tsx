import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MyRequestsPage from '@/app/(app)/(logged-in)/minhas-solicitacoes/page'
import { GET as chamados } from '@/app/api/chamados/[protocolo]/route'
import { GET as listaDeChamados } from '@/app/api/chamados/route'
import { GET as chamadosPublico } from '@/app/api/chamados-publico/[protocolo]/route'
import {
  apiSemResposta,
  restauraTempoLimiteDasApis,
} from '@/test/api-sem-resposta'

/**
 * DEV-1156 — as APIs do MuleSoft (Cidadão e Chamados público) aceitando a conexão e
 * nunca respondendo. Antes, as rotas esperavam o corte do balanceador e devolviam o
 * 502 HTML dele; agora o mutator aborta a chamada e a rota responde 504 JSON.
 *
 * A Carta de Serviços do MuleSoft (`http-pref-rio-carta-servicos`) não tem chamador:
 * a navegação de serviços lê o Catálogo (`busca-catalogo-sem-resposta.test.tsx`). O
 * mutator dela é coberto em `custom-fetch-sem-resposta.test.ts`.
 */

// Folga larga para um tempo limite de 50 ms; o defeito original passava de 30 s.
const LIMITE_DO_TESTE_MS = 5_000
const PROTOCOLO_SALESFORCE = 'RIO-2026-00000001'

vi.mock('@/app/components/profile-header-wrapper', () => ({
  ProfileHeaderWrapper: () => null,
}))

function get(path: string): NextRequest {
  return new NextRequest(`http://localhost${path}`)
}

async function medir<T>(acao: () => Promise<T>) {
  const inicio = Date.now()
  const resultado = await acao()
  return { resultado, duracaoMs: Date.now() - inicio }
}

describe('Cidadão (MuleSoft) sem responder', () => {
  beforeEach(() => {
    vi.stubEnv('FEATURE_SALESFORCE', 'true')
    apiSemResposta('cidadao')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('/api/chamados responde 504 JSON, sem o corpo de erro do Mule', async () => {
    const { resultado: response, duracaoMs } = await medir(() =>
      listaDeChamados(get('/api/chamados'))
    )

    expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
    expect(response.status).toBe(504)
    expect(response.headers.get('content-type')).toContain('application/json')
    await expect(response.json()).resolves.toEqual({
      error: 'Não foi possível consultar os chamados',
    })
  })

  it('/api/chamados/[protocolo] responde 504 JSON', async () => {
    const { resultado: response, duracaoMs } = await medir(() =>
      chamados(get(`/api/chamados/${PROTOCOLO_SALESFORCE}`), {
        params: Promise.resolve({ protocolo: PROTOCOLO_SALESFORCE }),
      })
    )

    expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
    expect(response.status).toBe(504)
    await expect(response.json()).resolves.toEqual({
      error: 'Não foi possível consultar o chamado',
    })
  })

  it('/minhas-solicitacoes sai do esqueleto: o prefetch falha e o cliente tenta sozinho', async () => {
    const { resultado: pagina, duracaoMs } = await medir(() =>
      MyRequestsPage({ searchParams: Promise.resolve({}) })
    )

    expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
    expect(pagina).toBeTruthy()
  })
})

describe('Chamados público (MuleSoft) sem responder', () => {
  beforeEach(() => {
    vi.stubEnv('FEATURE_SALESFORCE', 'true')
    apiSemResposta('chamadosPublico')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('/api/chamados-publico/[protocolo] responde 504 JSON', async () => {
    const { resultado: response, duracaoMs } = await medir(() =>
      chamadosPublico(get(`/api/chamados-publico/${PROTOCOLO_SALESFORCE}`), {
        params: Promise.resolve({ protocolo: PROTOCOLO_SALESFORCE }),
      })
    )

    expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
    expect(response.status).toBe(504)
    expect(response.headers.get('content-type')).toContain('application/json')
    await expect(response.json()).resolves.toEqual({
      error: 'Não foi possível consultar o chamado',
    })
  })
})
