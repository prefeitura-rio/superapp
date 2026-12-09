// Worker de teste que fala o mesmo protocolo de `carta-pdf.worker.tsx`, mas faz o
// que o nome do órgão pedir: assim o pool é testado com threads de verdade, sem
// o react-pdf. `workerData.counters` (Int32Array compartilhado) conta quantas
// gerações rodam ao mesmo tempo: [0] agora, [1] máximo já visto.
import { parentPort, workerData } from 'node:worker_threads'

const counters = workerData?.counters
  ? new Int32Array(workerData.counters)
  : null

function enter() {
  if (!counters) return
  const now = Atomics.add(counters, 0, 1) + 1
  let max = Atomics.load(counters, 1)
  while (now > max) {
    const seen = Atomics.compareExchange(counters, 1, max, now)
    if (seen === max) break
    max = seen
  }
}

function leave() {
  if (counters) Atomics.sub(counters, 0, 1)
}

const answer = (id, text) => {
  const pdf = new TextEncoder().encode(text)
  parentPort.postMessage({ id, ok: true, pdf }, [pdf.buffer])
}

parentPort.on('message', request => {
  const { id, org, services } = request
  const [mode, arg] = org.name.split(':')
  enter()
  switch (mode) {
    case 'ok':
      leave()
      return answer(id, `%PDF-${services.length}`)
    case 'busy': {
      // CPU pura, como o react-pdf: nada cede o event loop do worker.
      const end = Date.now() + Number(arg)
      while (Date.now() < end) {}
      leave()
      return answer(id, '%PDF-busy')
    }
    case 'sleep':
      return setTimeout(() => {
        leave()
        answer(id, '%PDF-sleep')
      }, Number(arg))
    case 'fail':
      leave()
      return parentPort.postMessage({ id, ok: false, error: 'boom' })
    case 'crash':
      return process.exit(3)
    case 'throw':
      throw new Error('explodiu no worker')
    case 'oom': {
      // Estoura o `resourceLimits` do worker: o Node encerra só a thread dele.
      const hog = []
      while (true) hog.push(new Array(100_000).fill('x'.repeat(100)))
    }
    case 'hang':
      return undefined
    default:
      leave()
      return parentPort.postMessage({ id, ok: false, error: `modo ${mode}` })
  }
})
