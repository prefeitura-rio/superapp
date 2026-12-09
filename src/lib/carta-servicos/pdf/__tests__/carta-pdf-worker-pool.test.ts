// @vitest-environment node
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CartaPdfBusyError,
  CartaPdfWorkerError,
  type CartaPdfWorkerPool,
  createCartaPdfWorkerPool,
} from '../carta-pdf-worker-pool'

const FIXTURE = fileURLToPath(
  new URL('./fixtures/pool-fixture-worker.mjs', import.meta.url)
)

const org = (name: string) => ({
  siciCode: '1',
  name,
  shortName: 'X',
  publishedServices: 1,
})
const services = [{ slug: 'a' }, { slug: 'b' }]

const counters = new Int32Array(new SharedArrayBuffer(8))
let created = 0
const pools: CartaPdfWorkerPool[] = []

function makePool(
  options: Partial<Parameters<typeof createCartaPdfWorkerPool>[0]> = {}
) {
  const pool = createCartaPdfWorkerPool({
    createWorker: () => {
      created++
      return new Worker(FIXTURE, {
        workerData: { counters: counters.buffer },
      })
    },
    ...options,
  })
  pools.push(pool)
  return pool
}

afterEach(async () => {
  await Promise.all(pools.splice(0).map(pool => pool.close()))
  created = 0
  counters.fill(0)
})

describe('createCartaPdfWorkerPool', () => {
  it('devolve os bytes que o worker gerou, como Buffer', async () => {
    const pdf = await makePool().render(org('ok'), services)

    expect(Buffer.isBuffer(pdf)).toBe(true)
    expect(pdf.toString()).toBe('%PDF-2')
  })

  it('reaproveita o mesmo worker nas gerações seguintes', async () => {
    const pool = makePool()
    await pool.render(org('ok'), services)
    await pool.render(org('ok'), services)

    expect(created).toBe(1)
  })

  it('o event loop continua livre enquanto o worker usa a CPU', async () => {
    const pool = makePool()
    // Aquece o worker: a carga dos módulos não entra na medição.
    await pool.render(org('ok'), services)

    let lastTick = Date.now()
    let maxGap = 0
    const ticker = setInterval(() => {
      const now = Date.now()
      maxGap = Math.max(maxGap, now - lastTick)
      lastTick = now
    }, 10)

    const startedAt = Date.now()
    await pool.render(org('busy:600'), services)
    const elapsed = Date.now() - startedAt
    clearInterval(ticker)

    expect(elapsed).toBeGreaterThanOrEqual(590)
    // Na thread do servidor o laço de 600 ms deixaria um buraco de ~600 ms.
    expect(maxGap).toBeLessThan(300)
  })

  it('com 1 worker, as gerações andam uma por vez', async () => {
    const pool = makePool({ maxWorkers: 1, maxQueued: 5 })
    const results = await Promise.all(
      Array.from({ length: 3 }, () => pool.render(org('sleep:60'), services))
    )

    expect(results).toHaveLength(3)
    expect(Atomics.load(counters, 1)).toBe(1)
    expect(created).toBe(1)
  })

  it('com 2 workers, duas gerações andam juntas e não mais que isso', async () => {
    const pool = makePool({ maxWorkers: 2, maxQueued: 5 })
    await Promise.all(
      Array.from({ length: 4 }, () => pool.render(org('sleep:300'), services))
    )

    expect(Atomics.load(counters, 1)).toBe(2)
    expect(created).toBe(2)
  })

  it('recusa na hora, com CartaPdfBusyError, quando a fila enche', async () => {
    const pool = makePool({ maxWorkers: 1, maxQueued: 1 })
    const running = pool.render(org('sleep:300'), services)
    const queued = pool.render(org('ok'), services)

    await expect(pool.render(org('ok'), services)).rejects.toBeInstanceOf(
      CartaPdfBusyError
    )
    // O que já estava aceito termina normalmente.
    await expect(running).resolves.toBeInstanceOf(Buffer)
    await expect(queued).resolves.toBeInstanceOf(Buffer)
  })

  it('erro de geração rejeita o pedido e mantém o worker', async () => {
    const pool = makePool()
    await expect(pool.render(org('fail'), services)).rejects.toThrow(
      'Falha ao gerar o PDF: boom'
    )
    await expect(pool.render(org('ok'), services)).resolves.toBeInstanceOf(
      Buffer
    )
    expect(created).toBe(1)
  })

  it('worker que sai no meio rejeita o pedido e o seguinte usa um novo', async () => {
    const pool = makePool()
    await expect(pool.render(org('crash'), services)).rejects.toThrow(
      CartaPdfWorkerError
    )
    await expect(pool.render(org('ok'), services)).resolves.toBeInstanceOf(
      Buffer
    )
    expect(created).toBe(2)
  })

  it('exceção não tratada no worker rejeita o pedido e o seguinte usa um novo', async () => {
    const pool = makePool()
    await expect(pool.render(org('throw'), services)).rejects.toThrow(
      /explodiu no worker/
    )
    await expect(pool.render(org('ok'), services)).resolves.toBeInstanceOf(
      Buffer
    )
    expect(created).toBe(2)
  })

  // O prazo conta desde o envio do pedido, inclusive a partida do worker novo; com a
  // máquina cheia (testes em paralelo) o worker que atende o 'ok' pode levar
  // centenas de ms para subir, então o prazo de teste não pode ser curto.
  it('worker sem memória cai sozinho e o pod segue: o seguinte usa um novo', async () => {
    let attempts = 0
    const pool = createCartaPdfWorkerPool({
      createWorker: () => {
        attempts++
        return new Worker(FIXTURE, {
          resourceLimits: { maxOldGenerationSizeMb: attempts === 1 ? 24 : 256 },
        })
      },
    })
    pools.push(pool)

    await expect(pool.render(org('oom'), services)).rejects.toThrow(
      CartaPdfWorkerError
    )
    await expect(pool.render(org('ok'), services)).resolves.toBeInstanceOf(
      Buffer
    )
    expect(attempts).toBe(2)
  })

  it('geração que passa do prazo é abortada e o worker é trocado', async () => {
    const pool = makePool({ jobTimeoutMs: 800 })
    await expect(pool.render(org('hang'), services)).rejects.toThrow(
      /passou de 800 ms/
    )
    await expect(pool.render(org('ok'), services)).resolves.toBeInstanceOf(
      Buffer
    )
    expect(created).toBe(2)
  })

  it('o pedido da fila segue depois que o anterior estoura o prazo', async () => {
    const pool = makePool({ jobTimeoutMs: 800, maxQueued: 2 })
    const hung = pool.render(org('hang'), services)
    const next = pool.render(org('ok'), services)

    await expect(hung).rejects.toBeInstanceOf(CartaPdfWorkerError)
    await expect(next).resolves.toBeInstanceOf(Buffer)
  })

  it('worker ocioso é encerrado e o próximo pedido cria outro', async () => {
    const pool = makePool({ idleTimeoutMs: 80 })
    await pool.render(org('ok'), services)
    await new Promise(resolve => setTimeout(resolve, 250))
    await pool.render(org('ok'), services)

    expect(created).toBe(2)
  })

  it('falha ao criar o worker rejeita o pedido sem travar o pool', async () => {
    let attempts = 0
    const pool = createCartaPdfWorkerPool({
      createWorker: () => {
        attempts++
        if (attempts === 1) throw new Error('sem worker')
        return new Worker(FIXTURE)
      },
    })
    pools.push(pool)

    await expect(pool.render(org('ok'), services)).rejects.toThrow(
      'Não foi possível iniciar o worker do PDF'
    )
    await expect(pool.render(org('ok'), services)).resolves.toBeInstanceOf(
      Buffer
    )
  })

  it('dado que o structured clone recusa rejeita só aquele pedido', async () => {
    const pool = makePool()
    const unclonable = { ...org('ok'), fn: () => 1 }

    await expect(pool.render(unclonable, services)).rejects.toThrow(
      'Não foi possível enviar o pedido ao worker'
    )
    await expect(pool.render(org('ok'), services)).resolves.toBeInstanceOf(
      Buffer
    )
    expect(created).toBe(1)
  })

  it('close() rejeita o que está pendente e recusa pedidos novos', async () => {
    const pool = makePool({ maxQueued: 2 })
    const running = pool.render(org('hang'), services)
    const queued = pool.render(org('ok'), services)
    const runningResult = expect(running).rejects.toThrow('encerrado')
    const queuedResult = expect(queued).rejects.toThrow('encerrado')
    // Dá tempo de o pedido chegar ao worker antes de encerrar.
    await new Promise(resolve => setTimeout(resolve, 50))

    await pool.close()

    await runningResult
    await queuedResult
    await expect(pool.render(org('ok'), services)).rejects.toThrow('encerrado')
  })
})
