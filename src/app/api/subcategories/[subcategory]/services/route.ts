import { NextResponse } from 'next/server'
import { isMalformedCatalogParam } from '@/lib/catalog-param'
import { fetchServicesBySubcategory } from '@/lib/services-utils'
import { isTimeoutError, upstreamTimeoutResponse } from '@/lib/upstream-timeout'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ subcategory: string }> }
) {
  // O Next e o `URLSearchParams` já entregam os valores decodificados: não
  // decodificar de novo.
  const { subcategory } = await params
  const { searchParams } = new URL(request.url)
  const page = Number.parseInt(searchParams.get('page') || '1', 10)
  const perPage = Number.parseInt(searchParams.get('per_page') || '50', 10)
  const category = searchParams.get('category') || undefined

  if (isMalformedCatalogParam(subcategory)) {
    return NextResponse.json(
      { error: 'Invalid subcategory parameter' },
      { status: 400 }
    )
  }
  if (category !== undefined && isMalformedCatalogParam(category)) {
    return NextResponse.json(
      { error: 'Invalid category parameter' },
      { status: 400 }
    )
  }

  try {
    const data = await fetchServicesBySubcategory(
      subcategory,
      page,
      perPage,
      category
    )

    if (!data) {
      return NextResponse.json(
        { error: 'Failed to fetch services' },
        { status: 502 }
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error fetching services by subcategory:', error)
    if (isTimeoutError(error)) return upstreamTimeoutResponse()
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
