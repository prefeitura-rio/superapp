import type { ClientsCartaServiceDetail } from '@/http-app-catalogo/models/clientsCartaServiceDetail'
import type { CartaOrgUnit } from '@/lib/carta-servicos/org-units'

/**
 * Mensagens entre o servidor e o `worker_thread` que gera o PDF da Carta. Só
 * trafegam dados que o structured clone aceita (JSON da app-catalogo e bytes).
 */

export interface CartaPdfRenderRequest {
  id: number
  org: CartaOrgUnit
  services: ClientsCartaServiceDetail[]
}

export type CartaPdfRenderResponse =
  | { id: number; ok: true; pdf: Uint8Array }
  | { id: number; ok: false; error: string }

type RenderFn = (
  org: CartaOrgUnit,
  services: ClientsCartaServiceDetail[]
) => Promise<Uint8Array>

/**
 * Atende um pedido no lado do worker. O PDF volta numa cópia própria do buffer:
 * o `Buffer` do react-pdf pode ser uma fatia do pool interno do Node, e
 * transferir o `ArrayBuffer` dele destacaria o pool inteiro da thread.
 */
export async function handleCartaPdfRenderRequest(
  request: CartaPdfRenderRequest,
  render: RenderFn
): Promise<{ response: CartaPdfRenderResponse; transfer: ArrayBuffer[] }> {
  try {
    const rendered = await render(request.org, request.services)
    const pdf = new Uint8Array(rendered.byteLength)
    pdf.set(rendered)
    return {
      response: { id: request.id, ok: true, pdf },
      transfer: [pdf.buffer as ArrayBuffer],
    }
  } catch (error) {
    return {
      response: {
        id: request.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      transfer: [],
    }
  }
}
