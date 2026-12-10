import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { HttpResponse, http } from 'msw'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  type MockInstance,
  test,
  vi,
} from 'vitest'
import { isTimeoutError } from '@/lib/upstream-timeout'
import {
  type ApiSemResposta,
  apiSemResposta,
  restauraTempoLimiteDasApis,
  TEMPO_LIMITE_DE_TESTE_MS,
} from '@/test/api-sem-resposta'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'
import { customFetch as customFetchRmi } from '../../custom-fetch'
import { customFetchAgentApi } from '../../custom-fetch-agent-api'
import { customFetchAppCatalogo } from '../../custom-fetch-app-catalogo'
import { customFetchBuscaSearch } from '../../custom-fetch-busca-search'
import { customFetchDividaAtiva } from '../../custom-fetch-divida-ativa'
import { customFetchPrefRioCartaServicos } from '../../custom-fetch-pref-rio-carta-servicos'
import { customFetchPrefRioChamadosPublico } from '../../custom-fetch-pref-rio-chamados-publico'
import { customFetchPrefRioCidadao } from '../../custom-fetch-pref-rio-cidadao'

/**
 * DEV-1156 — o Go API aceitando a conexão e nunca respondendo deixou páginas e
 * rotas esperando o corte do balanceador (DEV-1152). Os demais mutators tinham o
 * mesmo defeito: cada um precisa abortar a chamada sozinho, com `TimeoutError`.
 */

type Mutator = <T>(url: string, options: RequestInit) => Promise<T>

interface Caso {
  api: ApiSemResposta
  nome: string
  mutator: Mutator
  /** Caminho relativo à base da API, como o client gerado o passa ao mutator. */
  caminho: string
  /** Base de teste da API, sem a barra final. */
  base: string
  /** Variável de ambiente que guarda a base da API (lida pelo mutator a cada chamada). */
  envBase: keyof typeof TEST_ENV
  /** URL absoluta que o mutator monta para `caminho`. */
  url: string
}

function caso(
  api: ApiSemResposta,
  nome: string,
  mutator: Mutator,
  envBase: keyof typeof TEST_ENV,
  caminho: string,
  prefixo = ''
): Caso {
  const base = TEST_ENV[envBase]
  const raiz = base.replace(/\/$/, '')
  return {
    api,
    nome,
    mutator,
    caminho,
    base: raiz,
    envBase,
    url: `${raiz}${prefixo}${caminho}`,
  }
}

const CASOS: Caso[] = [
  caso(
    'rmi',
    'RMI',
    customFetchRmi,
    'BASE_API_URL_RMI',
    '/citizen/00000000191',
    '/v1'
  ),
  caso(
    'busca',
    'Busca',
    customFetchBuscaSearch,
    'BASE_API_URL_APP_BUSCA_SEARCH',
    '/api/v1/search'
  ),
  caso(
    'catalogo',
    'Catálogo',
    customFetchAppCatalogo,
    'BASE_API_URL_APP_CATALOGO',
    '/api/public/themes'
  ),
  caso(
    'agent',
    'Agente de IA',
    customFetchAgentApi,
    'AGENT_API_BASE_URL',
    '/chat/message'
  ),
  caso(
    'dividaAtiva',
    'Dívida Ativa',
    customFetchDividaAtiva,
    'BASE_API_URL_DIVIDA_ATIVA',
    '/imoveis'
  ),
  caso(
    'cartaServicos',
    'Carta de Serviços (MuleSoft)',
    customFetchPrefRioCartaServicos,
    'BASE_API_URL_PREF_RIO_CARTA_SERVICOS',
    '/themes'
  ),
  caso(
    'cidadao',
    'Cidadão (MuleSoft)',
    customFetchPrefRioCidadao,
    'BASE_API_URL_PREF_RIO_CIDADAO',
    '/chamados'
  ),
  caso(
    'chamadosPublico',
    'Chamados público (MuleSoft)',
    customFetchPrefRioChamadosPublico,
    'BASE_API_URL_PREF_RIO_CHAMADOS_PUBLICO',
    '/chamados/RIO-2026-00000001'
  ),
]

// CPF sintético, usado só para conferir que não vaza nos logs
const CPF = '00000000191'
const CORPO_ENVIADO = JSON.stringify({ cpf: CPF, telefone: '21900000000' })
const TOKEN = 'mock-access-token'

const spies: MockInstance<(...args: unknown[]) => void>[] = []

function loggedText(): string {
  return spies
    .flatMap(spy => spy.mock.calls)
    .map(args =>
      args
        .map((arg: unknown) =>
          typeof arg === 'string' ? arg : JSON.stringify(arg)
        )
        .join(' ')
    )
    .join('\n')
}

describe.each(CASOS)('$nome: backend sem responder', c => {
  beforeEach(() => {
    for (const method of ['log', 'info', 'warn', 'error'] as const) {
      spies.push(vi.spyOn(console, method).mockImplementation(() => {}))
    }
    apiSemResposta(c.api)
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    for (const spy of spies) spy.mockRestore()
    spies.length = 0
  })

  test('leitura termina com TimeoutError em vez de esperar o balanceador', async () => {
    const inicio = Date.now()

    const erro = await c
      .mutator(c.caminho, { method: 'GET' })
      .catch((e: unknown) => e)

    expect(isTimeoutError(erro)).toBe(true)
    expect(Date.now() - inicio).toBeLessThan(5_000)
    expect(Date.now() - inicio).toBeGreaterThanOrEqual(
      TEMPO_LIMITE_DE_TESTE_MS - 5
    )
  })

  test('gravação também termina com TimeoutError', async () => {
    const erro = await c
      .mutator(c.caminho, { method: 'POST', body: CORPO_ENVIADO })
      .catch((e: unknown) => e)

    expect(isTimeoutError(erro)).toBe(true)
  })

  test('leitura e gravação têm tempos limite próprios', async () => {
    const [leitura, gravacao] = [
      process.env[`${envDe(c.api)}_TIMEOUT_MS`],
      process.env[`${envDe(c.api)}_WRITE_TIMEOUT_MS`],
    ]
    expect(leitura).toBe(String(TEMPO_LIMITE_DE_TESTE_MS))
    expect(gravacao).toBe(String(TEMPO_LIMITE_DE_TESTE_MS))

    process.env[`${envDe(c.api)}_WRITE_TIMEOUT_MS`] = '600'
    const inicio = Date.now()
    const erroLeitura = await c
      .mutator(c.caminho, { method: 'GET' })
      .catch((e: unknown) => e)
    const duracaoLeitura = Date.now() - inicio

    const inicioGravacao = Date.now()
    const erroGravacao = await c
      .mutator(c.caminho, { method: 'PUT', body: CORPO_ENVIADO })
      .catch((e: unknown) => e)
    const duracaoGravacao = Date.now() - inicioGravacao

    expect(isTimeoutError(erroLeitura)).toBe(true)
    expect(isTimeoutError(erroGravacao)).toBe(true)
    expect(duracaoLeitura).toBeLessThan(400)
    expect(duracaoGravacao).toBeGreaterThanOrEqual(550)
  })

  test('o signal do chamador continua valendo junto com o tempo limite', async () => {
    delete process.env[`${envDe(c.api)}_TIMEOUT_MS`]
    const controller = new AbortController()
    const pendente = c
      .mutator(c.caminho, { method: 'GET', signal: controller.signal })
      .catch((e: unknown) => e)

    controller.abort()
    const erro = await pendente

    expect(isTimeoutError(erro)).toBe(false)
    expect((erro as Error).name).toBe('AbortError')
  })

  test('o tempo limite vale também com o signal do chamador', async () => {
    const controller = new AbortController()

    const erro = await c
      .mutator(c.caminho, { method: 'GET', signal: controller.signal })
      .catch((e: unknown) => e)

    expect(isTimeoutError(erro)).toBe(true)
  })

  test('o aviso do tempo limite não traz URL, token, corpo nem CPF', async () => {
    await c
      .mutator(`${c.caminho}?cpf=${CPF}`, {
        method: 'POST',
        body: CORPO_ENVIADO,
      })
      .catch(() => {})

    const texto = loggedText()
    expect(texto).toContain('backend não respondeu em')
    expect(texto).not.toContain(TOKEN)
    expect(texto).not.toContain('Bearer')
    expect(texto).not.toContain(CPF)
    expect(texto).not.toContain('21900000000')
    expect(texto).not.toContain('localhost')
  })
})

/**
 * O corpo que começa e nunca termina: o servidor manda os headers e metade do JSON e
 * segura a conexão. O tempo limite precisa cobrir também a leitura do corpo, não só a
 * espera pelos headers. Só um servidor de verdade mostra isso: o msw entrega o corpo já
 * montado e não o liga ao `signal` do `fetch`.
 */
describe.each(CASOS)('$nome: corpo que não termina', c => {
  let servidor: Server
  let porta: number

  beforeAll(async () => {
    servidor = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.write('{"parcial":')
    })
    await new Promise<void>(resolve => servidor.listen(0, '127.0.0.1', resolve))
    porta = (servidor.address() as AddressInfo).port
  })

  afterAll(async () => {
    servidor.closeAllConnections()
    await new Promise(resolve => servidor.close(resolve))
  })

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubEnv(c.envBase, `http://127.0.0.1:${porta}/`)
    vi.stubEnv(`${envDe(c.api)}_TIMEOUT_MS`, '150')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  test('estoura o tempo limite na leitura do corpo', async () => {
    const inicio = Date.now()

    const erro = await c
      .mutator(c.caminho, { method: 'GET' })
      .catch((e: unknown) => e)

    expect(isTimeoutError(erro)).toBe(true)
    expect(Date.now() - inicio).toBeLessThan(5_000)
  })
})

describe.each(CASOS)('$nome: backend que responde', c => {
  afterEach(() => {
    restauraTempoLimiteDasApis()
  })

  test('resposta rápida não é afetada pelo tempo limite e mantém o formato do client', async () => {
    server.use(
      http.get(c.url, () => HttpResponse.json({ ok: true }, { status: 200 }))
    )

    const response = await c.mutator<{
      status: number
      data: unknown
      headers: Headers
    }>(c.caminho, { method: 'GET' })

    expect(response.status).toBe(200)
    expect(response.data).toEqual({ ok: true })
    expect(response.headers.get('content-type')).toContain('application/json')
  })

  test('status de erro do backend continua chegando como resposta, não como exceção', async () => {
    server.use(
      http.get(c.url, () =>
        HttpResponse.json({ error: 'indisponível' }, { status: 503 })
      )
    )

    const response = await c.mutator<{ status: number }>(c.caminho, {
      method: 'GET',
    })

    expect(response.status).toBe(503)
  })
})

function envDe(api: ApiSemResposta): string {
  return {
    rmi: 'RMI_API',
    busca: 'BUSCA_API',
    catalogo: 'CATALOGO_API',
    agent: 'AGENT_API',
    dividaAtiva: 'DIVIDA_ATIVA_API',
    cartaServicos: 'CARTA_SERVICOS_API',
    cidadao: 'CIDADAO_API',
    chamadosPublico: 'CHAMADOS_PUBLICO_API',
  }[api]
}
