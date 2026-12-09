import { Worker } from 'node:worker_threads'
import type { ClientsCartaServiceDetail } from '@/http-app-catalogo/models/clientsCartaServiceDetail'
import type { CartaOrgUnit } from '@/lib/carta-servicos/org-units'
import { createCartaPdfWorkerPool } from './carta-pdf-worker-pool'

/**
 * Pool do servidor: um worker por pod gera o PDF fora do event loop. O
 * `new Worker(new URL(...))` é o formato que o bundler do Next reconhece para
 * empacotar o worker junto do build (inclusive no `output: 'standalone'`).
 */
const pool = createCartaPdfWorkerPool({
  createWorker: () =>
    new Worker(new URL('./carta-pdf.worker.tsx', import.meta.url)),
})

export function renderCartaPdfInWorker(
  org: CartaOrgUnit,
  services: ClientsCartaServiceDetail[]
): Promise<Buffer> {
  return pool.render(org, services)
}
