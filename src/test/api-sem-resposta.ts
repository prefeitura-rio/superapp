import { http } from 'msw'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

/** Tempo limite curto o bastante para o teste não esperar os 8 s de produção. */
export const TEMPO_LIMITE_DE_TESTE_MS = 50

/**
 * As APIs do superapp além do Go API (que tem o dublê próprio, `go-api-sem-resposta`).
 * Cada uma leva a base do ambiente de teste e as variáveis que ajustam o tempo limite.
 */
const APIS = {
  rmi: { base: TEST_ENV.BASE_API_URL_RMI, env: 'RMI_API' },
  busca: { base: TEST_ENV.BASE_API_URL_APP_BUSCA_SEARCH, env: 'BUSCA_API' },
  catalogo: { base: TEST_ENV.BASE_API_URL_APP_CATALOGO, env: 'CATALOGO_API' },
  agent: { base: TEST_ENV.AGENT_API_BASE_URL, env: 'AGENT_API' },
  dividaAtiva: {
    base: TEST_ENV.BASE_API_URL_DIVIDA_ATIVA,
    env: 'DIVIDA_ATIVA_API',
  },
  cartaServicos: {
    base: TEST_ENV.BASE_API_URL_PREF_RIO_CARTA_SERVICOS,
    env: 'CARTA_SERVICOS_API',
  },
  cidadao: { base: TEST_ENV.BASE_API_URL_PREF_RIO_CIDADAO, env: 'CIDADAO_API' },
  chamadosPublico: {
    base: TEST_ENV.BASE_API_URL_PREF_RIO_CHAMADOS_PUBLICO,
    env: 'CHAMADOS_PUBLICO_API',
  },
} as const

export type ApiSemResposta = keyof typeof APIS

export interface ChegadaNaApi {
  caminho: string
  /** `performance.now()` do instante em que a chamada chegou ao dublê. */
  em: number
}

/**
 * Dublê de uma API que aceita a conexão e nunca responde (o que o Go API fez no
 * staging em 10/12/2026). Qualquer caminho da base da API fica pendurado até o
 * cliente desistir. Devolve as chamadas que chegaram, na ordem, para o teste
 * conferir o que a página espera em paralelo e o que espera em sequência.
 */
export function apiSemResposta(
  api: ApiSemResposta,
  tempoLimiteMs: number = TEMPO_LIMITE_DE_TESTE_MS
): ChegadaNaApi[] {
  const chegadas: ChegadaNaApi[] = []
  const { base, env } = APIS[api]
  process.env[`${env}_TIMEOUT_MS`] = String(tempoLimiteMs)
  process.env[`${env}_WRITE_TIMEOUT_MS`] = String(tempoLimiteMs)
  server.use(
    http.all(`${base.replace(/\/$/, '')}/*`, ({ request }) => {
      chegadas.push({
        caminho: new URL(request.url).pathname,
        em: performance.now(),
      })
      return new Promise<never>(() => {})
    })
  )
  return chegadas
}

export function restauraTempoLimiteDasApis(): void {
  for (const { env } of Object.values(APIS)) {
    delete process.env[`${env}_TIMEOUT_MS`]
    delete process.env[`${env}_WRITE_TIMEOUT_MS`]
  }
}
