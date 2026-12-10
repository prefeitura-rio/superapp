import { NextResponse } from 'next/server'
import {
  GetApiPublicCoursesSort,
  type ModelsCurso,
} from '@/http-courses/models'
import type { CategoryFilter } from '@/lib/course-category-helpers'
import {
  getCategoryIdBySlug,
  transformCategoriesToFilters,
} from '@/lib/course-category-helpers'
import {
  COURSE_LISTING_STATUS_CSV,
  parseCoursesListPagination,
  parseCoursesListResponse,
} from '@/lib/course-utils'
import { getDalCategorias, getDalCourses } from '@/lib/dal'
import { isTimeoutError, upstreamTimeoutResponse } from '@/lib/upstream-timeout'

export interface SearchCoursesFilters {
  q?: string
  categoria?: string
  modalidade?: string
  local_curso?: string
  acessibilidade?: string
  page?: number
  limit?: number
}

export interface SearchCoursesResult {
  courses: ModelsCurso[]
  pagination?: {
    limit: number
    page: number
    total: number
    total_pages: number
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q') || undefined
    const categoria = searchParams.get('categoria') || undefined
    const modalidade = searchParams.get('modalidade') || undefined
    const local_curso = searchParams.get('local_curso') || undefined
    const acessibilidade = searchParams.get('acessibilidade') || undefined
    const page = searchParams.get('page')
      ? Number.parseInt(searchParams.get('page')!, 10)
      : undefined
    const limit = searchParams.get('limit')
      ? Number.parseInt(searchParams.get('limit')!, 10)
      : undefined

    // Get categories to map slug to ID
    let categoryFilters: CategoryFilter[] = []
    let categoriaId: number | undefined

    if (categoria) {
      try {
        const categoriesResponse = await getDalCategorias({
          page: 1,
          pageSize: 50,
          onlyWithCourses: true,
          daysTolerance: 30,
        })
        if (
          categoriesResponse.status === 200 &&
          categoriesResponse.data?.data
        ) {
          categoryFilters = transformCategoriesToFilters(
            categoriesResponse.data.data
          )
          categoriaId = getCategoryIdBySlug(categoryFilters, categoria)
        }
      } catch (error) {
        // Sem a categoria a busca devolveria cursos de todas elas: o tempo
        // limite sobe para a rota responder 504 em vez de seguir com outra espera.
        if (isTimeoutError(error)) throw error
        console.error('Error fetching categories for search:', error)
      }
    }

    // Map local_curso to neighborhood_zone
    // Map zone values to API format
    const neighborhoodZoneMap: Record<string, string> = {
      'zona-oeste': 'Zona Oeste',
      'zona-norte': 'Zona Norte',
      'zona-sul': 'Zona Sul',
      centro: 'Centro',
    }
    const neighborhood_zone = local_curso
      ? neighborhoodZoneMap[local_curso] || local_curso
      : undefined

    // Map acessibilidade to acessibilidade_id
    // Note: This is a simplified mapping. In production, you might want to
    // fetch accessibility options from the API to get the correct IDs
    const acessibilidadeMap: Record<string, number> = {
      acessivel: 1, // Assuming ID 1 for "Acessível PCD"
      exclusivo: 2, // Assuming ID 2 for "Exclusivo PCD"
    }
    const acessibilidade_id = acessibilidade
      ? acessibilidadeMap[acessibilidade]
      : undefined

    // Build API params
    const apiParams: Parameters<typeof getDalCourses>[0] = {
      page: page || 1,
      limit: limit || 100,
      status: COURSE_LISTING_STATUS_CSV,
      sort: GetApiPublicCoursesSort.availability,
      search: q,
      categoria_id: categoriaId,
      modalidade: modalidade,
      neighborhood_zone,
      acessibilidade_id,
    }

    // Remove undefined values
    Object.keys(apiParams).forEach(key => {
      const typedKey = key as keyof typeof apiParams
      if (apiParams[typedKey] === undefined) {
        delete apiParams[typedKey]
      }
    })

    const response = await getDalCourses(apiParams)

    if (response.status !== 200) {
      return NextResponse.json({ courses: [] }, { status: 200 })
    }

    const result: SearchCoursesResult = {
      courses: parseCoursesListResponse(response.data),
      pagination: parseCoursesListPagination(response.data),
    }

    return NextResponse.json(result)
  } catch (error) {
    if (isTimeoutError(error)) {
      console.error('Timeout searching courses')
      return upstreamTimeoutResponse({ courses: [] })
    }
    console.error('Error searching courses:', error)
    return NextResponse.json({ courses: [] }, { status: 200 })
  }
}
