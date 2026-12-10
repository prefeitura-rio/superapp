import { NextResponse } from 'next/server'

// Tempo limite das chamadas aos backends. Sem ele, um backend que aceita a conexão
// e não responde deixa a página no esqueleto de carregamento até o balanceador
// cortar (30 s com streaming, 60 s sem) e nenhum `catch` das páginas e das rotas
// chega a rodar. Cada API tem o seu tempo, porque o que é "lento demais" muda:
// leituras ficam bem abaixo dos 30 s do balanceador (há páginas que fazem duas em
// sequência); gravações ganham mais folga, porque abortar a espera não desfaz o
// que o backend já processou.
//
// | API                | chave           | leitura | gravação | variáveis de ambiente                                          |
// |--------------------|-----------------|---------|----------|----------------------------------------------------------------|
// | Go API (cursos)    | `courses`       | 8 s     | 20 s     | `COURSES_API_TIMEOUT_MS`, `COURSES_API_WRITE_TIMEOUT_MS`       |
// | RMI                | `rmi`           | 8 s     | 20 s     | `RMI_API_TIMEOUT_MS`, `RMI_API_WRITE_TIMEOUT_MS`               |
// | Busca              | `busca`         | 8 s     | 20 s     | `BUSCA_API_TIMEOUT_MS`, `BUSCA_API_WRITE_TIMEOUT_MS`           |
// | Catálogo           | `catalogo`      | 8 s     | 20 s     | `CATALOGO_API_TIMEOUT_MS`, `CATALOGO_API_WRITE_TIMEOUT_MS`     |
// | Carta (MuleSoft)   | `cartaServicos` | 8 s     | 20 s     | `CARTA_SERVICOS_API_TIMEOUT_MS`, `..._WRITE_TIMEOUT_MS`        |
// | Cidadão (MuleSoft) | `cidadao`       | 8 s     | 20 s     | `CIDADAO_API_TIMEOUT_MS`, `CIDADAO_API_WRITE_TIMEOUT_MS`       |
// | Chamados público   | `chamadosPublico` | 8 s   | 20 s     | `CHAMADOS_PUBLICO_API_TIMEOUT_MS`, `..._WRITE_TIMEOUT_MS`      |
// | Dívida Ativa       | `dividaAtiva`   | 22 s    | 25 s     | `DIVIDA_ATIVA_API_TIMEOUT_MS`, `..._WRITE_TIMEOUT_MS`          |
// | Agente de IA       | `agent`         | 25 s    | 25 s     | `AGENT_API_TIMEOUT_MS`, `AGENT_API_WRITE_TIMEOUT_MS`           |
//
// Dívida Ativa e o agente são exceções ao "bem abaixo dos 30 s": as chamadas ao
// ePortal levam 10 a 16 s medidos (`docs/divida-ativa.md`) e uma resposta de LLM
// leva mais que isso; os 8 s dos demais os derrubariam sempre. A leitura da Dívida
// Ativa fica em 22 s (uma só por página, com folga sobre os 16 s medidos) e as
// gravações dos dois em 25 s: são Server Actions, que o balanceador deixa esperar
// 60 s, e a action de requerimento faz duas chamadas em sequência (simulação e
// envio), 50 s no pior caso.
const UPSTREAM_API_TIMEOUTS = {
  courses: { env: 'COURSES_API', readMs: 8_000, writeMs: 20_000 },
  rmi: { env: 'RMI_API', readMs: 8_000, writeMs: 20_000 },
  busca: { env: 'BUSCA_API', readMs: 8_000, writeMs: 20_000 },
  catalogo: { env: 'CATALOGO_API', readMs: 8_000, writeMs: 20_000 },
  cartaServicos: { env: 'CARTA_SERVICOS_API', readMs: 8_000, writeMs: 20_000 },
  cidadao: { env: 'CIDADAO_API', readMs: 8_000, writeMs: 20_000 },
  chamadosPublico: {
    env: 'CHAMADOS_PUBLICO_API',
    readMs: 8_000,
    writeMs: 20_000,
  },
  dividaAtiva: { env: 'DIVIDA_ATIVA_API', readMs: 22_000, writeMs: 25_000 },
  agent: { env: 'AGENT_API', readMs: 25_000, writeMs: 25_000 },
} as const

export type UpstreamApi = keyof typeof UPSTREAM_API_TIMEOUTS

function readPositiveInt(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

/**
 * Tempo limite, em ms, de uma chamada a um backend. Leituras (`GET`/`HEAD`) usam
 * `<API>_TIMEOUT_MS`; gravações, `<API>_WRITE_TIMEOUT_MS`. Valor ausente ou
 * inválido volta ao padrão da tabela acima.
 */
export function getUpstreamTimeoutMs(
  api: UpstreamApi,
  method?: string
): number {
  const { env, readMs, writeMs } = UPSTREAM_API_TIMEOUTS[api]
  const verb = (method ?? 'GET').toUpperCase()
  return verb === 'GET' || verb === 'HEAD'
    ? readPositiveInt(`${env}_TIMEOUT_MS`, readMs)
    : readPositiveInt(`${env}_WRITE_TIMEOUT_MS`, writeMs)
}

/**
 * Tempo limite, em ms, de uma chamada ao Go API. Leituras (`GET`/`HEAD`):
 * `COURSES_API_TIMEOUT_MS`, padrão 8 s. Gravações: `COURSES_API_WRITE_TIMEOUT_MS`,
 * padrão 20 s.
 */
export function getCoursesApiTimeoutMs(method?: string): number {
  return getUpstreamTimeoutMs('courses', method)
}

/**
 * O `signal` de uma chamada a um backend: o tempo limite vale também quando o
 * chamador passa o próprio `signal` (que continua cancelando a chamada).
 */
export function upstreamSignal(
  timeoutMs: number,
  callerSignal?: AbortSignal | null
): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  return callerSignal
    ? AbortSignal.any([callerSignal, timeoutSignal])
    : timeoutSignal
}

export interface UpstreamResponse<T> {
  status: number
  data: T
  headers: Headers
}

/**
 * A chamada que todo mutator faz: `fetch` com o tempo limite da API e a leitura do
 * corpo, no formato `{ status, data, headers }` que os clients gerados esperam. O
 * tempo limite cobre a espera pelos headers e a leitura do corpo, e vale também
 * quando o chamador passa o próprio `signal`. O estouro sai como `TimeoutError`
 * (`isTimeoutError`), depois de um aviso sem URL, token, corpo nem CPF.
 */
export async function fetchWithUpstreamTimeout<T>(
  api: UpstreamApi,
  label: string,
  requestUrl: string,
  requestInit: RequestInit,
  readBody: (response: Response) => Promise<T>
): Promise<UpstreamResponse<T>> {
  const timeoutMs = getUpstreamTimeoutMs(api, requestInit.method)

  try {
    const response = await fetch(requestUrl, {
      ...requestInit,
      signal: upstreamSignal(timeoutMs, requestInit.signal),
    })
    const data = await readBody(response)

    return { status: response.status, data, headers: response.headers }
  } catch (error) {
    if (isTimeoutError(error)) {
      console.warn(`[${label}] backend não respondeu em ${timeoutMs} ms`)
    }
    throw error
  }
}

/**
 * O tempo limite de uma chamada a um backend chega como `TimeoutError`
 * (`AbortSignal.timeout`). O `fetch` repassa o motivo do abort como veio, mas
 * quem embrulha o erro (cliente gerado, `cause`) não pode esconder o tipo.
 */
export function isTimeoutError(error: unknown): boolean {
  let current: unknown = error
  // O encadeamento por `cause` é curto: limita para nunca entrar em ciclo.
  for (let depth = 0; depth < 5 && current; depth++) {
    if (
      typeof current === 'object' &&
      (current as { name?: unknown }).name === 'TimeoutError'
    ) {
      return true
    }
    current =
      typeof current === 'object'
        ? (current as { cause?: unknown }).cause
        : undefined
  }
  return false
}

/**
 * O `error` que `upstreamTimeoutResponse` devolve e que as funções que engolem a
 * exceção (`{ ok: false, error }`) usam para dizer "o backend não respondeu",
 * para a rota responder 504 em vez de 502.
 */
export const UPSTREAM_TIMEOUT_ERROR = 'upstream_timeout'

/**
 * Resposta das rotas `/api` quando o backend não respondeu a tempo: um 504 JSON
 * da própria aplicação, antes de o balanceador cortar a conexão e devolver o
 * HTML dele. O `fallback` repete o formato vazio que a rota já devolve e
 * `headers` repete os que ela já manda (como o `Cache-Control` de rota privada).
 */
export function upstreamTimeoutResponse(
  fallback: Record<string, unknown> = {},
  headers?: HeadersInit
): NextResponse {
  return NextResponse.json(
    { ...fallback, error: UPSTREAM_TIMEOUT_ERROR },
    { status: 504, headers }
  )
}

/**
 * O status que a rota devolve quando a chamada ao backend lançou `error`: 504
 * para o tempo limite, o `fallback` (em geral 502) para qualquer outra falha.
 * Para as rotas que já têm uma mensagem de erro própria e só precisam distinguir
 * "o backend não respondeu" de "o backend falhou".
 */
export function upstreamFailureStatus(error: unknown, fallback = 502): number {
  return isTimeoutError(error) ? 504 : fallback
}
