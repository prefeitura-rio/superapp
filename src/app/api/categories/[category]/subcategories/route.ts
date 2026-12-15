import { NextResponse } from 'next/server'
import { isMalformedCatalogParam } from '@/lib/catalog-param'
import { fetchSubcategoriesByCategory } from '@/lib/services-utils'
import {
  isTimeoutError,
  UPSTREAM_TIMEOUT_ERROR,
  upstreamTimeoutResponse,
} from '@/lib/upstream-timeout'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ category: string }> }
) {
  // O Next já entrega o parâmetro decodificado: não decodificar de novo.
  const { category } = await params

  if (isMalformedCatalogParam(category)) {
    return NextResponse.json(
      { error: 'Invalid category parameter' },
      { status: 400 }
    )
  }

  try {
    const result = await fetchSubcategoriesByCategory(category)

    if (!result.ok) {
      if (result.error === UPSTREAM_TIMEOUT_ERROR) {
        return upstreamTimeoutResponse()
      }
      return NextResponse.json({ error: result.error }, { status: 502 })
    }

    return NextResponse.json(result.data)
  } catch (error) {
    console.error('Error fetching subcategories by category:', error)
    if (isTimeoutError(error)) return upstreamTimeoutResponse()
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
