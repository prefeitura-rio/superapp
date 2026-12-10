import { afterEach, describe, expect, it } from 'vitest'
import {
  getCoursesApiTimeoutMs,
  isTimeoutError,
  upstreamTimeoutResponse,
} from '../upstream-timeout'

describe('isTimeoutError', () => {
  it('reconhece o TimeoutError do AbortSignal.timeout', async () => {
    const signal = AbortSignal.timeout(5)
    await new Promise(resolve => signal.addEventListener('abort', resolve))

    expect(isTimeoutError(signal.reason)).toBe(true)
  })

  it('reconhece o TimeoutError embrulhado em cause', () => {
    const timeout = Object.assign(new Error('The operation timed out'), {
      name: 'TimeoutError',
    })

    expect(isTimeoutError(new Error('fetch failed', { cause: timeout }))).toBe(
      true
    )
  })

  it('não confunde o abort do chamador nem outros erros com tempo limite', () => {
    const abortado = Object.assign(new Error('aborted'), { name: 'AbortError' })

    expect(isTimeoutError(abortado)).toBe(false)
    expect(isTimeoutError(new TypeError('fetch failed'))).toBe(false)
    expect(isTimeoutError(null)).toBe(false)
    expect(isTimeoutError('TimeoutError')).toBe(false)
  })

  it('não entra em ciclo quando cause aponta para o próprio erro', () => {
    const ciclico = new Error('ciclo') as Error & { cause?: unknown }
    ciclico.cause = ciclico

    expect(isTimeoutError(ciclico)).toBe(false)
  })
})

describe('getCoursesApiTimeoutMs', () => {
  afterEach(() => {
    delete process.env.COURSES_API_TIMEOUT_MS
    delete process.env.COURSES_API_WRITE_TIMEOUT_MS
  })

  it('leitura fica em 8 s e bem abaixo dos 30 s do balanceador', () => {
    expect(getCoursesApiTimeoutMs()).toBe(8_000)
    expect(getCoursesApiTimeoutMs('GET')).toBe(8_000)
    expect(getCoursesApiTimeoutMs('head')).toBe(8_000)
  })

  it('gravação ganha mais folga, ainda abaixo dos 30 s', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(getCoursesApiTimeoutMs(method)).toBe(20_000)
    }
  })

  it('as variáveis de ambiente ajustam cada tempo limite', () => {
    process.env.COURSES_API_TIMEOUT_MS = '3000'
    process.env.COURSES_API_WRITE_TIMEOUT_MS = '12000'

    expect(getCoursesApiTimeoutMs('GET')).toBe(3_000)
    expect(getCoursesApiTimeoutMs('POST')).toBe(12_000)
  })

  it.each(['', '0', '-5', 'abc'])(
    'valor inválido (%j) volta ao padrão',
    valor => {
      process.env.COURSES_API_TIMEOUT_MS = valor

      expect(getCoursesApiTimeoutMs('GET')).toBe(8_000)
    }
  )
})

describe('upstreamTimeoutResponse', () => {
  it('responde 504 JSON da aplicação, com o formato vazio da rota', async () => {
    const response = upstreamTimeoutResponse({ data: [], meta: {} })

    expect(response.status).toBe(504)
    expect(response.headers.get('content-type')).toContain('application/json')
    await expect(response.json()).resolves.toEqual({
      data: [],
      meta: {},
      error: 'upstream_timeout',
    })
  })
})
