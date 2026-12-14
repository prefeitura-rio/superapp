import { afterEach, describe, expect, it } from 'vitest'
import {
  getCoursesApiTimeoutMs,
  getDividaAtivaEmissaoTimeoutMs,
  getUpstreamTimeoutMs,
  isTimeoutError,
  type UpstreamApi,
  upstreamFailureStatus,
  upstreamSignal,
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

describe('getDividaAtivaEmissaoTimeoutMs', () => {
  afterEach(() => {
    delete process.env.DIVIDA_ATIVA_API_EMISSAO_TIMEOUT_MS
  })

  // Passa dos 25 s das gravações, mas fica abaixo dos 60 s em que o balanceador corta a
  // Server Action: estourar ali devolveria a página de erro dele, sem a mensagem da action.
  it('fica entre as gravações comuns e o corte de 60 s das Server Actions', () => {
    const emissao = getDividaAtivaEmissaoTimeoutMs()

    expect(emissao).toBe(55_000)
    expect(emissao).toBeGreaterThan(getUpstreamTimeoutMs('dividaAtiva', 'POST'))
    expect(emissao).toBeLessThan(60_000)
  })

  it('respeita a variável de ambiente', () => {
    process.env.DIVIDA_ATIVA_API_EMISSAO_TIMEOUT_MS = '40000'

    expect(getDividaAtivaEmissaoTimeoutMs()).toBe(40_000)
  })

  it.each(['', '0', '-5', 'abc'])(
    'valor inválido (%j) volta ao padrão',
    valor => {
      process.env.DIVIDA_ATIVA_API_EMISSAO_TIMEOUT_MS = valor

      expect(getDividaAtivaEmissaoTimeoutMs()).toBe(55_000)
    }
  )
})

describe('getUpstreamTimeoutMs', () => {
  const APIS: {
    api: UpstreamApi
    env: string
    leitura: number
    gravacao: number
  }[] = [
    { api: 'courses', env: 'COURSES_API', leitura: 8_000, gravacao: 20_000 },
    { api: 'rmi', env: 'RMI_API', leitura: 8_000, gravacao: 20_000 },
    { api: 'busca', env: 'BUSCA_API', leitura: 8_000, gravacao: 20_000 },
    { api: 'catalogo', env: 'CATALOGO_API', leitura: 8_000, gravacao: 20_000 },
    {
      api: 'cartaServicos',
      env: 'CARTA_SERVICOS_API',
      leitura: 8_000,
      gravacao: 20_000,
    },
    { api: 'cidadao', env: 'CIDADAO_API', leitura: 8_000, gravacao: 20_000 },
    {
      api: 'chamadosPublico',
      env: 'CHAMADOS_PUBLICO_API',
      leitura: 8_000,
      gravacao: 20_000,
    },
    {
      api: 'dividaAtiva',
      env: 'DIVIDA_ATIVA_API',
      leitura: 22_000,
      gravacao: 25_000,
    },
    { api: 'agent', env: 'AGENT_API', leitura: 25_000, gravacao: 25_000 },
  ]

  afterEach(() => {
    for (const { env } of APIS) {
      delete process.env[`${env}_TIMEOUT_MS`]
      delete process.env[`${env}_WRITE_TIMEOUT_MS`]
    }
  })

  it.each(APIS)(
    '$api tem o padrão de leitura e de gravação',
    ({ api, leitura, gravacao }) => {
      expect(getUpstreamTimeoutMs(api)).toBe(leitura)
      expect(getUpstreamTimeoutMs(api, 'get')).toBe(leitura)
      expect(getUpstreamTimeoutMs(api, 'HEAD')).toBe(leitura)
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        expect(getUpstreamTimeoutMs(api, method)).toBe(gravacao)
      }
    }
  )

  it.each(APIS)('$api respeita as variáveis de ambiente', ({ api, env }) => {
    process.env[`${env}_TIMEOUT_MS`] = '3000'
    process.env[`${env}_WRITE_TIMEOUT_MS`] = '12000'

    expect(getUpstreamTimeoutMs(api, 'GET')).toBe(3_000)
    expect(getUpstreamTimeoutMs(api, 'POST')).toBe(12_000)
  })

  it.each(['', '0', '-5', 'abc'])(
    'valor inválido (%j) volta ao padrão',
    valor => {
      process.env.RMI_API_TIMEOUT_MS = valor
      process.env.RMI_API_WRITE_TIMEOUT_MS = valor

      expect(getUpstreamTimeoutMs('rmi', 'GET')).toBe(8_000)
      expect(getUpstreamTimeoutMs('rmi', 'POST')).toBe(20_000)
    }
  )

  it('nenhum padrão chega aos 30 s em que o balanceador corta a resposta', () => {
    for (const { api } of APIS) {
      expect(getUpstreamTimeoutMs(api, 'GET')).toBeLessThan(30_000)
      expect(getUpstreamTimeoutMs(api, 'POST')).toBeLessThan(30_000)
    }
  })

  it('a variável de uma API não muda o tempo de outra', () => {
    process.env.RMI_API_TIMEOUT_MS = '1000'

    expect(getUpstreamTimeoutMs('busca')).toBe(8_000)
    expect(getCoursesApiTimeoutMs()).toBe(8_000)
  })
})

describe('upstreamSignal', () => {
  it('estoura como TimeoutError quando o chamador não passa signal', async () => {
    const signal = upstreamSignal(5)
    await new Promise(resolve => signal.addEventListener('abort', resolve))

    expect(isTimeoutError(signal.reason)).toBe(true)
  })

  it('o abort do chamador continua valendo e não vira tempo limite', () => {
    const controller = new AbortController()
    const signal = upstreamSignal(60_000, controller.signal)

    controller.abort()

    expect(signal.aborted).toBe(true)
    expect(isTimeoutError(signal.reason)).toBe(false)
  })

  it('o tempo limite vale também com o signal do chamador', async () => {
    const signal = upstreamSignal(5, new AbortController().signal)
    await new Promise(resolve => signal.addEventListener('abort', resolve))

    expect(isTimeoutError(signal.reason)).toBe(true)
  })

  it('aceita signal nulo', () => {
    expect(upstreamSignal(60_000, null).aborted).toBe(false)
  })
})

describe('upstreamFailureStatus', () => {
  it('devolve 504 para o tempo limite, inclusive embrulhado em cause', () => {
    const timeout = Object.assign(new Error('timeout'), {
      name: 'TimeoutError',
    })

    expect(upstreamFailureStatus(timeout)).toBe(504)
    expect(
      upstreamFailureStatus(new Error('fetch failed', { cause: timeout }))
    ).toBe(504)
  })

  it('devolve o status de reserva para qualquer outra falha', () => {
    expect(upstreamFailureStatus(new TypeError('fetch failed'))).toBe(502)
    expect(upstreamFailureStatus(new Error('boom'), 500)).toBe(500)
    expect(upstreamFailureStatus(undefined)).toBe(502)
  })
})

describe('upstreamTimeoutResponse com headers', () => {
  it('repete os headers que a rota já manda', () => {
    const response = upstreamTimeoutResponse(
      {},
      { 'Cache-Control': 'private, no-store' }
    )

    expect(response.status).toBe(504)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
})
