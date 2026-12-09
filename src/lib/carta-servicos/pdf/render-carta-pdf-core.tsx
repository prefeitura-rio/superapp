import { renderToBuffer } from '@react-pdf/renderer'
import type { ClientsCartaServiceDetail } from '@/http-app-catalogo/models/clientsCartaServiceDetail'
import type { CartaOrgUnit } from '@/lib/carta-servicos/org-units'
import { CartaPdfDocument } from './carta-pdf-document'
import { registerCartaPdfFonts } from './styles'

// biome-ignore lint/suspicious/noControlCharactersInRegex: é exatamente o que removemos
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

/**
 * O CMS às vezes manda caracteres de controle (\x0B, \x15…) colados no texto. A
 * fonte não tem glifo para eles e o react-pdf cai no Helvetica, imprimindo lixo.
 */
export function stripControlChars<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(CONTROL_CHARS, '') as T
  }
  if (Array.isArray(value)) {
    return value.map(item => stripControlChars(item)) as T
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, stripControlChars(item)])
    ) as T
  }
  return value
}

/**
 * Monta o PDF da Carta de um órgão **na thread que chamou**. Num órgão grande são
 * 10 a 13 s de CPU sem ceder o event loop, então o servidor nunca chama isto
 * direto: `renderCartaPdf` (`render-carta-pdf.tsx`) manda o trabalho para o
 * `worker_thread` de `carta-pdf.worker.tsx`, que é o único que usa esta função.
 */
export async function renderCartaPdfInThread(
  org: CartaOrgUnit,
  services: ClientsCartaServiceDetail[]
): Promise<Buffer> {
  registerCartaPdfFonts()
  return renderToBuffer(
    <CartaPdfDocument
      org={stripControlChars(org)}
      services={stripControlChars(services)}
    />
  )
}
