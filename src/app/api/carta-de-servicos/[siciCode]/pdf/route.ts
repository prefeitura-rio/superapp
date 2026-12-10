import type { NextRequest } from 'next/server'
import {
  CartaFetchError,
  cartaPdfFileName,
  fetchCartaOrgUnit,
  fetchCartaOrgUnitServices,
  isValidSiciCode,
} from '@/lib/carta-servicos/org-units'
import { CartaPdfBusyError } from '@/lib/carta-servicos/pdf/carta-pdf-worker-pool'
import { getCachedCartaPdf } from '@/lib/carta-servicos/pdf/render-carta-pdf'
import { upstreamFailureStatus } from '@/lib/upstream-timeout'

// react-pdf, jsdom e fs precisam do runtime Node.
export const runtime = 'nodejs'

/** Quanto o cliente espera antes de tentar de novo quando a geração está lotada. */
const BUSY_RETRY_AFTER_SECONDS = 30

/**
 * GET /api/carta-de-servicos/{siciCode}/pdf
 *
 * Busca todas as páginas de `GET /api/public/org-units/{siciCode}/services` na
 * app-catalogo e devolve a Carta de Serviços do órgão em PDF (A4). Vai `inline`
 * para abrir no visualizador do navegador (a tela do órgão abre em aba nova); o
 * `filename` continua valendo para quem salvar de lá.
 * Decisão de gerar no servidor: `docs/carta-de-servicos-pdf.md`. A geração roda num
 * `worker_thread` (a de um órgão grande leva 10 a 13 s), então esta thread segue
 * atendendo as outras rotas e `/api/health`.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ siciCode: string }> }
) {
  const { siciCode } = await params

  if (!isValidSiciCode(siciCode)) {
    return Response.json({ error: 'Código SICI inválido' }, { status: 400 })
  }

  try {
    const org = await fetchCartaOrgUnit(siciCode)
    if (!org) {
      return Response.json({ error: 'Órgão não encontrado' }, { status: 404 })
    }

    const services = await fetchCartaOrgUnitServices(siciCode)
    if (services.length === 0) {
      return Response.json(
        { error: 'Órgão sem serviços publicados' },
        { status: 404 }
      )
    }

    const pdf = await getCachedCartaPdf(org, services)
    const fileName = cartaPdfFileName(org)

    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(pdf.byteLength),
        'Content-Disposition': `inline; filename="${fileName}"`,
        // Os dados da app-catalogo já ficam 10 min no data cache do Next.
        'Cache-Control': 'public, max-age=600, stale-while-revalidate=3600',
      },
    })
  } catch (error) {
    if (error instanceof CartaPdfBusyError) {
      console.warn('[carta-de-servicos] geração de PDF lotada', { siciCode })
      return Response.json(
        { error: 'Geração de PDF ocupada. Tente novamente em instantes.' },
        {
          status: 503,
          headers: {
            'Retry-After': String(BUSY_RETRY_AFTER_SECONDS),
            'Cache-Control': 'no-store',
          },
        }
      )
    }
    console.error('[carta-de-servicos] falha ao gerar PDF', { siciCode, error })
    const status = upstreamFailureStatus(
      error,
      error instanceof CartaFetchError ? 502 : 500
    )
    return Response.json(
      { error: 'Não foi possível gerar a Carta de Serviços' },
      { status }
    )
  }
}
