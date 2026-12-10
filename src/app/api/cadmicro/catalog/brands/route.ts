import { NextResponse } from 'next/server'
import { listCadmicroVehicleBrands } from '@/lib/cadmicro/catalog-service'
import { isTimeoutError, upstreamTimeoutResponse } from '@/lib/upstream-timeout'

const NO_CACHE_HEADERS = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
}

export async function GET() {
  try {
    const brands = await listCadmicroVehicleBrands()
    return NextResponse.json({ brands }, { headers: NO_CACHE_HEADERS })
  } catch (error) {
    console.error('[cadmicro] GET /api/cadmicro/catalog/brands', error)
    if (isTimeoutError(error)) {
      return upstreamTimeoutResponse({}, NO_CACHE_HEADERS)
    }
    return NextResponse.json(
      { error: 'Falha ao listar marcas' },
      { status: 500, headers: NO_CACHE_HEADERS }
    )
  }
}
