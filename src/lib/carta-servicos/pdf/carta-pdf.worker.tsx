import { parentPort } from 'node:worker_threads'
import {
  type CartaPdfRenderRequest,
  handleCartaPdfRenderRequest,
} from './carta-pdf-worker-protocol'
import { renderCartaPdfInThread } from './render-carta-pdf-core'

/**
 * Entrada do `worker_thread` que gera o PDF da Carta de Serviços, para o event
 * loop do servidor seguir atendendo (inclusive `/api/health`) enquanto o
 * react-pdf ocupa a CPU por segundos. Quem cria e dimensiona o worker é
 * `carta-pdf-worker-pool.ts`; o desenho está em `docs/carta-de-servicos-pdf.md`.
 */
const port = parentPort
if (!port) {
  throw new Error('carta-pdf.worker só roda dentro de um worker_thread')
}

port.on('message', async (request: CartaPdfRenderRequest) => {
  const { response, transfer } = await handleCartaPdfRenderRequest(
    request,
    renderCartaPdfInThread
  )
  port.postMessage(response, transfer)
})
