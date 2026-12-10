import { NextResponse } from 'next/server'
import { listCadmicroVehicles } from '@/lib/cadmicro/vehicle-service'
import { isTimeoutError, upstreamTimeoutResponse } from '@/lib/upstream-timeout'
import { getUserInfoFromToken } from '@/lib/user-info'

const NO_CACHE_HEADERS = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
}

export async function GET() {
  try {
    const user = await getUserInfoFromToken()
    if (!user.cpf) {
      return NextResponse.json(
        { error: 'Não autenticado' },
        { status: 401, headers: NO_CACHE_HEADERS }
      )
    }

    const vehicles = await listCadmicroVehicles(user.cpf)
    return NextResponse.json({ vehicles }, { headers: NO_CACHE_HEADERS })
  } catch (error) {
    console.error('[cadmicro] GET /api/cadmicro/vehicles', error)
    if (isTimeoutError(error)) {
      return upstreamTimeoutResponse({}, NO_CACHE_HEADERS)
    }
    return NextResponse.json(
      { error: 'Falha ao listar veículos' },
      { status: 500, headers: NO_CACHE_HEADERS }
    )
  }
}
