import { NextResponse } from 'next/server'

// Tempo limite das chamadas aos backends. Sem ele, um backend que aceita a conexão
// e não responde deixa a página no esqueleto de carregamento até o balanceador
// cortar (30 s com streaming, 60 s sem) e nenhum `catch` das páginas e das rotas
// chega a rodar. Cada API tem o seu tempo (tabela em `docs/agents/03-apis-orval.md`),
// porque o que é "lento demais" muda: leituras ficam bem abaixo dos 30 s do
// balanceador (há páginas que fazem duas em sequência); gravações ganham mais folga,
// porque abortar a espera não desfaz o que o backend já processou.
//
// Dívida Ativa e o agente são exceções ao "bem abaixo dos 30 s": as chamadas ao
// ePortal levam 10 a 16 s medidos (`docs/divida-ativa.md`) e uma resposta de LLM
// leva mais que isso; os 8 s dos demais os derrubariam sempre. A leitura da Dívida
// Ativa fica em 22 s (uma só por página, com folga sobre os 16 s medidos) e as
// gravações dos dois em 25 s: são Server Actions, que o balanceador deixa esperar
// 60 s. O envio do requerimento e a emissão da guia à vista vão além (55 s, ver
// `getDividaAtivaEmissaoTimeoutMs`): cada action faz só essa chamada. Os `POST` de
// consulta e de simulação da Dívida Ativa são leituras na prática, mas seguem o
// tempo de gravação.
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

/**
 * Padrão das emissões da Dívida Ativa que criam algo no DAM e geram PDF na mesma chamada: o
 * envio do requerimento e a emissão da guia à vista. A API reconsulta as CDAs (~16 s medidos),
 * grava no DAM e espera o relatório, o que passa dos 25 s das demais gravações. Abortar não
 * desfaz o que o DAM gravou: o cidadão recebe erro de algo que existe. Por isso a espera vai
 * até pouco antes dos 60 s em que o balanceador corta uma Server Action. Só vale para a
 * **única** chamada lenta da action.
 */
const DIVIDA_ATIVA_EMISSAO_MS = 55_000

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
 * Tempo limite, em ms, das emissões da Dívida Ativa (`DIVIDA_ATIVA_EMISSAO_MS`). Ajustável por
 * `DIVIDA_ATIVA_API_EMISSAO_TIMEOUT_MS`; não passe de 60 s, que é o corte do balanceador.
 */
export function getDividaAtivaEmissaoTimeoutMs(): number {
  return readPositiveInt(
    'DIVIDA_ATIVA_API_EMISSAO_TIMEOUT_MS',
    DIVIDA_ATIVA_EMISSAO_MS
  )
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
 *
 * `timeoutMs` substitui o tempo da tabela para uma chamada que precisa de outro (ver
 * `getDividaAtivaEmissaoTimeoutMs`).
 */
export async function fetchWithUpstreamTimeout<T>(
  api: UpstreamApi,
  label: string,
  requestUrl: string,
  requestInit: RequestInit,
  readBody: (response: Response) => Promise<T>,
  timeoutMsOverride?: number
): Promise<UpstreamResponse<T>> {
  const timeoutMs =
    timeoutMsOverride ?? getUpstreamTimeoutMs(api, requestInit.method)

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
