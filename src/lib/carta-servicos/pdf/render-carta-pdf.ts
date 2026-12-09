import type { ClientsCartaServiceDetail } from '@/http-app-catalogo/models/clientsCartaServiceDetail'
import type { CartaOrgUnit } from '@/lib/carta-servicos/org-units'
import { renderCartaPdfInWorker } from './render-in-worker'

// Não importar `render-carta-pdf-core` aqui: ele puxa react-pdf e jsdom, que só
// o worker deve carregar (na thread do servidor custam centenas de ms de CPU).

/**
 * Monta o PDF da Carta de um órgão num `worker_thread`, nunca na thread do
 * servidor: o react-pdf ocupa a CPU por 10 a 13 s nos órgãos grandes e, na thread
 * principal, o pod para de responder até `/api/health` (DEV-1040).
 */
export function renderCartaPdf(
  org: CartaOrgUnit,
  services: ClientsCartaServiceDetail[]
): Promise<Buffer> {
  return renderCartaPdfInWorker(org, services)
}

/**
 * Cache em memória do PDF pronto. Gerar a carta de um órgão grande ocupa a CPU por
 * segundos; os dados da app-catalogo já ficam 10 min no data cache, então o PDF
 * pode viver o mesmo tempo. A chave inclui uma impressão digital dos serviços: se o
 * conteúdo mudou, gera de novo. Pedidos simultâneos do mesmo PDF compartilham a
 * mesma geração.
 */
const PDF_TTL_MS = 10 * 60 * 1000
const PDF_CACHE_MAX_ENTRIES = 60

type CacheEntry = { key: string; expiresAt: number; pdf: Promise<Buffer> }
const pdfCache = new Map<string, CacheEntry>()

export function cartaPdfFingerprint(
  org: CartaOrgUnit,
  services: ClientsCartaServiceDetail[]
): string {
  const parts = services.map(
    service =>
      `${service.slug}@${service.articleVersion ?? ''}:${service.lastModifiedDate ?? ''}`
  )
  return `${org.name}|${org.shortName}|${parts.join(',')}`
}

export function getCachedCartaPdf(
  org: CartaOrgUnit,
  services: ClientsCartaServiceDetail[],
  now = Date.now()
): Promise<Buffer> {
  const key = cartaPdfFingerprint(org, services)
  const cached = pdfCache.get(org.siciCode)
  if (cached && cached.key === key && cached.expiresAt > now) {
    return cached.pdf
  }

  const pdf = renderCartaPdf(org, services)
  pdfCache.delete(org.siciCode)
  pdfCache.set(org.siciCode, { key, expiresAt: now + PDF_TTL_MS, pdf })
  // Falha não fica em cache.
  pdf.catch(() => {
    if (pdfCache.get(org.siciCode)?.pdf === pdf) pdfCache.delete(org.siciCode)
  })

  while (pdfCache.size > PDF_CACHE_MAX_ENTRIES) {
    const oldest = pdfCache.keys().next().value
    if (oldest === undefined) break
    pdfCache.delete(oldest)
  }

  return pdf
}

/** Só para testes. */
export function clearCartaPdfCache() {
  pdfCache.clear()
}
