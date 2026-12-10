import { NextResponse } from 'next/server'

// Tempo limite das chamadas ao Go API. Sem ele, um backend que não responde
// deixa a página no esqueleto de carregamento até o balanceador cortar (30 s com
// streaming, 60 s sem) e nenhum `catch` das páginas e das rotas chega a rodar.
// Leituras ficam bem abaixo dos 30 s do balanceador (`/servicos/cursos` faz duas
// em sequência); gravações ganham mais folga, porque abortar a espera não desfaz
// o que o backend já processou.
const DEFAULT_READ_TIMEOUT_MS = 8_000
const DEFAULT_WRITE_TIMEOUT_MS = 20_000

function readPositiveInt(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

/**
 * Tempo limite, em ms, de uma chamada ao Go API. Leituras (`GET`/`HEAD`):
 * `COURSES_API_TIMEOUT_MS`, padrão 8 s. Gravações: `COURSES_API_WRITE_TIMEOUT_MS`,
 * padrão 20 s.
 */
export function getCoursesApiTimeoutMs(method?: string): number {
  const verb = (method ?? 'GET').toUpperCase()
  return verb === 'GET' || verb === 'HEAD'
    ? readPositiveInt('COURSES_API_TIMEOUT_MS', DEFAULT_READ_TIMEOUT_MS)
    : readPositiveInt('COURSES_API_WRITE_TIMEOUT_MS', DEFAULT_WRITE_TIMEOUT_MS)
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
 * Resposta das rotas `/api` quando o backend não respondeu a tempo: um 504 JSON
 * da própria aplicação, antes de o balanceador cortar a conexão e devolver o
 * HTML dele. O `fallback` repete o formato vazio que a rota já devolve.
 */
export function upstreamTimeoutResponse(
  fallback: Record<string, unknown> = {}
): NextResponse {
  return NextResponse.json(
    { ...fallback, error: 'upstream_timeout' },
    { status: 504 }
  )
}
