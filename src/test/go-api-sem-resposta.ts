import { http } from 'msw'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

/** Tempo limite curto o bastante para o teste não esperar os 8 s de produção. */
export const TEMPO_LIMITE_DE_TESTE_MS = 50

export interface ChegadaNoGoApi {
  caminho: string
  /** `performance.now()` do instante em que a chamada chegou ao dublê. */
  em: number
}

/**
 * Dublê de um Go API que aceita a conexão e nunca responde (o que o staging
 * mostrou em 10/12/2026). Qualquer caminho da base de cursos fica pendurado até
 * o cliente desistir. Devolve as chamadas que chegaram, na ordem, para o teste
 * conferir o que a página espera em paralelo e o que espera em sequência.
 */
export function goApiSemResposta(
  tempoLimiteMs: number = TEMPO_LIMITE_DE_TESTE_MS
): ChegadaNoGoApi[] {
  const chegadas: ChegadaNoGoApi[] = []
  process.env.COURSES_API_TIMEOUT_MS = String(tempoLimiteMs)
  process.env.COURSES_API_WRITE_TIMEOUT_MS = String(tempoLimiteMs)
  server.use(
    http.all(`${TEST_ENV.COURSES_BASE_API_URL}/*`, ({ request }) => {
      chegadas.push({
        caminho: new URL(request.url).pathname,
        em: performance.now(),
      })
      return new Promise<never>(() => {})
    })
  )
  return chegadas
}

export function restauraTempoLimiteDoGoApi(): void {
  delete process.env.COURSES_API_TIMEOUT_MS
  delete process.env.COURSES_API_WRITE_TIMEOUT_MS
}
