import type { Worker } from 'node:worker_threads'
import type { ClientsCartaServiceDetail } from '@/http-app-catalogo/models/clientsCartaServiceDetail'
import type { CartaOrgUnit } from '@/lib/carta-servicos/org-units'
import type {
  CartaPdfRenderRequest,
  CartaPdfRenderResponse,
} from './carta-pdf-worker-protocol'

/** Todos os pedidos já estão em andamento e a fila de espera está cheia. */
export class CartaPdfBusyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CartaPdfBusyError'
  }
}

/** O worker falhou, caiu ou estourou o prazo de uma geração. */
export class CartaPdfWorkerError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'CartaPdfWorkerError'
  }
}

export interface CartaPdfWorkerPoolOptions {
  /** Cria um worker novo; chamado de novo quando um cai, estoura o prazo ou ociosa. */
  createWorker: () => Worker
  /** Gerações simultâneas (um worker cada). Padrão 1: sobra CPU para a thread principal. */
  maxWorkers?: number
  /** Pedidos esperando vaga além dos em andamento; acima disso, `CartaPdfBusyError`. */
  maxQueued?: number
  /** Prazo de uma geração depois que ela começa; passou, o worker é encerrado. */
  jobTimeoutMs?: number
  /** Sem pedido por esse tempo, o worker é encerrado e a memória volta. */
  idleTimeoutMs?: number
}

export interface CartaPdfWorkerPool {
  render(
    org: CartaOrgUnit,
    services: ClientsCartaServiceDetail[]
  ): Promise<Buffer>
  /** Rejeita o que está pendente e encerra os workers. */
  close(): Promise<void>
}

interface PendingJob {
  org: CartaOrgUnit
  services: ClientsCartaServiceDetail[]
  resolve: (pdf: Buffer) => void
  reject: (error: Error) => void
}

interface ActiveJob {
  id: number
  job: PendingJob
  timeout: NodeJS.Timeout
}

interface Slot {
  worker: Worker | null
  active: ActiveJob | null
  idleTimer: NodeJS.Timeout | null
}

export const DEFAULT_MAX_WORKERS = 1
export const DEFAULT_MAX_QUEUED = 4
export const DEFAULT_JOB_TIMEOUT_MS = 90_000
export const DEFAULT_IDLE_TIMEOUT_MS = 5 * 60 * 1000

/**
 * Pool de `worker_threads` que geram o PDF da Carta fora do event loop do
 * servidor. Cada worker faz uma geração por vez; o que passa de `maxWorkers`
 * espera na fila e o que passa da fila falha na hora (`CartaPdfBusyError`), para
 * uma rajada de pedidos nunca acumular trabalho sem limite no pod.
 */
export function createCartaPdfWorkerPool(
  options: CartaPdfWorkerPoolOptions
): CartaPdfWorkerPool {
  const {
    createWorker,
    maxWorkers = DEFAULT_MAX_WORKERS,
    maxQueued = DEFAULT_MAX_QUEUED,
    jobTimeoutMs = DEFAULT_JOB_TIMEOUT_MS,
    idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
  } = options

  const slots: Slot[] = Array.from({ length: Math.max(maxWorkers, 1) }, () => ({
    worker: null,
    active: null,
    idleTimer: null,
  }))
  const queue: PendingJob[] = []
  let nextId = 1
  let closed = false

  function clearIdleTimer(slot: Slot) {
    if (slot.idleTimer) clearTimeout(slot.idleTimer)
    slot.idleTimer = null
  }

  function armIdleTimer(slot: Slot) {
    clearIdleTimer(slot)
    slot.idleTimer = setTimeout(() => {
      slot.idleTimer = null
      if (slot.active || !slot.worker) return
      const worker = slot.worker
      slot.worker = null
      void worker.terminate()
    }, idleTimeoutMs)
    slot.idleTimer.unref()
  }

  /** Tira o pedido em andamento do slot, sem decidir o destino dele. */
  function takeActive(slot: Slot): PendingJob | null {
    const active = slot.active
    if (!active) return null
    clearTimeout(active.timeout)
    slot.active = null
    return active.job
  }

  /** Descarta o worker do slot (caiu ou foi encerrado) e falha o que ele fazia. */
  function dropWorker(slot: Slot, error: CartaPdfWorkerError) {
    const worker = slot.worker
    slot.worker = null
    clearIdleTimer(slot)
    takeActive(slot)?.reject(error)
    if (worker) void worker.terminate()
    pump()
  }

  function onMessage(
    slot: Slot,
    worker: Worker,
    message: CartaPdfRenderResponse
  ) {
    if (slot.worker !== worker || slot.active?.id !== message.id) return
    const job = takeActive(slot)
    if (message.ok) {
      job?.resolve(
        Buffer.from(
          message.pdf.buffer,
          message.pdf.byteOffset,
          message.pdf.byteLength
        )
      )
    } else {
      job?.reject(
        new CartaPdfWorkerError(`Falha ao gerar o PDF: ${message.error}`)
      )
    }
    armIdleTimer(slot)
    pump()
  }

  function onWorkerGone(
    slot: Slot,
    worker: Worker,
    reason: string,
    cause?: unknown
  ) {
    // 'error' e 'exit' chegam os dois quando um worker cai; só o primeiro vale.
    if (slot.worker !== worker) return
    slot.worker = null
    clearIdleTimer(slot)
    takeActive(slot)?.reject(new CartaPdfWorkerError(reason, { cause }))
    pump()
  }

  function spawn(slot: Slot): Worker {
    const worker = createWorker()
    // O worker ocioso não pode segurar o processo vivo.
    worker.unref()
    worker.on('message', (message: CartaPdfRenderResponse) =>
      onMessage(slot, worker, message)
    )
    worker.on('error', error =>
      onWorkerGone(
        slot,
        worker,
        `O worker do PDF falhou: ${error.message}`,
        error
      )
    )
    worker.on('exit', code =>
      onWorkerGone(slot, worker, `O worker do PDF saiu com código ${code}`)
    )
    slot.worker = worker
    return worker
  }

  function start(slot: Slot, job: PendingJob) {
    clearIdleTimer(slot)
    let worker: Worker
    try {
      worker = slot.worker ?? spawn(slot)
    } catch (error) {
      job.reject(
        new CartaPdfWorkerError('Não foi possível iniciar o worker do PDF', {
          cause: error,
        })
      )
      return
    }

    const id = nextId++
    slot.active = {
      id,
      job,
      timeout: setTimeout(
        () =>
          dropWorker(
            slot,
            new CartaPdfWorkerError(
              `A geração do PDF passou de ${jobTimeoutMs} ms`
            )
          ),
        jobTimeoutMs
      ),
    }

    const request: CartaPdfRenderRequest = {
      id,
      org: job.org,
      services: job.services,
    }
    try {
      worker.postMessage(request)
    } catch (error) {
      // Dado que o structured clone não aceita: o worker está bom, só o pedido não.
      takeActive(slot)?.reject(
        new CartaPdfWorkerError('Não foi possível enviar o pedido ao worker', {
          cause: error,
        })
      )
      armIdleTimer(slot)
    }
  }

  function pump() {
    while (queue.length > 0) {
      const slot = slots.find(candidate => !candidate.active)
      if (!slot) return
      const job = queue.shift()
      if (job) start(slot, job)
    }
  }

  return {
    render(org, services) {
      return new Promise<Buffer>((resolve, reject) => {
        if (closed) {
          reject(new CartaPdfWorkerError('O pool do PDF foi encerrado'))
          return
        }
        const hasFreeSlot = slots.some(slot => !slot.active)
        if (!hasFreeSlot && queue.length >= maxQueued) {
          reject(
            new CartaPdfBusyError(
              'Geração de PDF ocupada: todos os workers e a fila estão cheios'
            )
          )
          return
        }
        queue.push({ org, services, resolve, reject })
        pump()
      })
    },

    async close() {
      closed = true
      const error = new CartaPdfWorkerError('O pool do PDF foi encerrado')
      for (const job of queue.splice(0)) job.reject(error)
      await Promise.all(
        slots.map(async slot => {
          clearIdleTimer(slot)
          takeActive(slot)?.reject(error)
          const worker = slot.worker
          slot.worker = null
          if (worker) await worker.terminate()
        })
      )
    },
  }
}
