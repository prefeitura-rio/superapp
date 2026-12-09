// @vitest-environment node
import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type CartaPdfRenderRequest,
  type CartaPdfRenderResponse,
  handleCartaPdfRenderRequest,
} from '../carta-pdf-worker-protocol'

const request: CartaPdfRenderRequest = {
  id: 7,
  org: { siciCode: '1', name: 'Órgão', shortName: 'ORG', publishedServices: 1 },
  services: [{ slug: 'a' }],
}

describe('handleCartaPdfRenderRequest', () => {
  it('devolve o PDF numa cópia própria e transfere só o buffer dela', async () => {
    // Fatia do pool interno do Node, como um Buffer pequeno do react-pdf.
    const pooled = Buffer.from('%PDF-pequeno')
    expect(pooled.buffer.byteLength).toBeGreaterThan(pooled.byteLength)

    const { response, transfer } = await handleCartaPdfRenderRequest(
      request,
      async () => pooled
    )

    expect(response.ok).toBe(true)
    if (!response.ok) throw new Error('esperava ok')
    expect(response.id).toBe(7)
    expect(Buffer.from(response.pdf).toString()).toBe('%PDF-pequeno')
    expect(response.pdf.buffer).not.toBe(pooled.buffer)
    expect(transfer).toEqual([response.pdf.buffer])
    expect(response.pdf.buffer.byteLength).toBe(pooled.byteLength)
    // O pool da thread não foi destacado.
    expect(pooled.buffer.byteLength).toBeGreaterThan(0)
  })

  it('transforma a falha da geração em resposta de erro', async () => {
    const { response, transfer } = await handleCartaPdfRenderRequest(
      request,
      async () => {
        throw new Error('fonte inválida')
      }
    )

    expect(response).toEqual({ id: 7, ok: false, error: 'fonte inválida' })
    expect(transfer).toEqual([])
  })
})

describe('carta-pdf.worker', () => {
  const port = Object.assign(new EventEmitter(), { postMessage: vi.fn() })

  beforeEach(() => {
    vi.resetModules()
    port.removeAllListeners()
    port.postMessage.mockReset()
  })

  it('escuta o parentPort, gera pelo render na thread e responde com transferência', async () => {
    vi.doMock('node:worker_threads', () => ({ parentPort: port }))
    vi.doMock('../render-carta-pdf-core', () => ({
      renderCartaPdfInThread: async () => Buffer.from('%PDF-ok'),
    }))
    await import('../carta-pdf.worker')

    const answered = new Promise<void>(resolve =>
      port.postMessage.mockImplementation(() => resolve())
    )
    port.emit('message', request)
    await answered

    const [response, transfer] = port.postMessage.mock.calls[0] as [
      CartaPdfRenderResponse,
      ArrayBuffer[],
    ]
    expect(response.id).toBe(7)
    expect(response.ok).toBe(true)
    expect(transfer).toHaveLength(1)
  })

  it('falha ao carregar fora de um worker_thread', async () => {
    vi.doMock('node:worker_threads', () => ({ parentPort: null }))
    vi.doMock('../render-carta-pdf-core', () => ({
      renderCartaPdfInThread: async () => Buffer.from(''),
    }))

    await expect(import('../carta-pdf.worker')).rejects.toThrow('worker_thread')
  })
})
