import { getApiV1Categories } from '@/http-busca-search/categories/categories'
import type { ModelsFilteredCategoryResult } from '@/http-busca-search/models/modelsFilteredCategoryResult'
import type { ModelsPrefRioService } from '@/http-busca-search/models/modelsPrefRioService'
import { getApiV1SearchId } from '@/http-busca-search/search/search'
import { getApiV1ServicesSlug } from '@/http-busca-search/services/services'
import {
  fetchCartaServicosServiceBySlug,
  fetchCartaServicosServicesByCategory,
  fetchCartaServicosServicesBySubcategory,
  fetchCartaServicosSubcategoriesByCategory,
  type SubcategoriesFetchResult,
} from '@/lib/carta-servicos/fetch'
import type { PrefRioServiceWithFlags } from '@/lib/carta-servicos/types'
import {
  getDalCategoriesCategorySubcategories,
  getDalSubcategoriesSubcategoryServices,
} from '@/lib/dal'
import { isSalesforceServicesEnabled } from '@/lib/feature-flags'
import { isTimeoutError, UPSTREAM_TIMEOUT_ERROR } from '@/lib/upstream-timeout'
import {
  fetchCategories,
  findCategoryInList,
  getIconForCategory,
} from './categories'

export async function getCategoryNameBySlug(
  categorySlug: string
): Promise<string> {
  try {
    const decodedSlug = decodeURIComponent(categorySlug)

    const categories = await fetchCategories()
    const lookup = findCategoryInList(categories, decodedSlug)
    return (
      (lookup.status === 'found' ? lookup.category.name : '') ||
      decodedSlug.charAt(0).toUpperCase() + decodedSlug.slice(1)
    )
  } catch (error) {
    console.error('Error in getCategoryNameBySlug:', error)
    try {
      const decodedSlug = decodeURIComponent(categorySlug)
      return decodedSlug.charAt(0).toUpperCase() + decodedSlug.slice(1)
    } catch {
      return categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1)
    }
  }
}

export interface ServicesByCategoryResponse {
  filtered_category?: ModelsFilteredCategoryResult
}

export async function fetchServicesByCategory(
  categorySlug: string
): Promise<ServicesByCategoryResponse | null> {
  try {
    let decodedSlug: string
    try {
      decodedSlug = decodeURIComponent(categorySlug)
    } catch {
      decodedSlug = categorySlug
    }

    if (isSalesforceServicesEnabled()) {
      return fetchCartaServicosServicesByCategory(
        decodedSlug,
        getIconForCategory
      )
    }

    const categoryName = await getCategoryNameBySlug(decodedSlug)

    const response = await getApiV1Categories(
      {
        filter_category: categoryName,
        page: 1,
        per_page: 20,
        include_inactive: false,
      },
      {
        next: {
          revalidate: 600,
          tags: ['category-services', categorySlug],
        },
      }
    )

    if (response.status !== 200) {
      throw new Error(`Failed to fetch services: ${response.status}`)
    }

    return {
      filtered_category: response.data.filtered_category,
    }
  } catch (error) {
    console.error('Error fetching services:', error)
    return null
  }
}

export async function fetchServiceById(
  id: string
): Promise<ModelsPrefRioService | null> {
  try {
    const response = await getApiV1SearchId(id, {
      next: {
        revalidate: 600,
        tags: ['service', id],
      },
    })

    if (response.status === 404) {
      return null
    }

    if (response.status !== 200) {
      console.error(
        `Failed to fetch service ${id}: Status ${response.status}`,
        response.data
      )
      return null
    }

    return response.data
  } catch (error) {
    console.error('Error fetching service:', error)
    return null
  }
}

export async function fetchServiceBySlug(
  slug: string
): Promise<PrefRioServiceWithFlags | null> {
  try {
    if (isSalesforceServicesEnabled()) {
      return fetchCartaServicosServiceBySlug(slug)
    }

    const response = await getApiV1ServicesSlug(slug, {
      next: {
        revalidate: 600,
        tags: ['service', slug],
      },
    })

    if (response.status === 404) {
      return null
    }

    if (response.status === 301) {
      console.warn(`Service slug ${slug} redirected:`, response.data)
      return null
    }

    if (response.status !== 200) {
      console.error(
        `Failed to fetch service ${slug}: Status ${response.status}`,
        response.data
      )
      return null
    }

    return response.data
  } catch (error) {
    console.error('Error fetching service:', error)
    // O backend que não responde não é "serviço inexistente": a página não pode
    // virar 404 (e ficar assim no cache de ISR) por causa de uma espera.
    if (isTimeoutError(error)) throw error
    return null
  }
}

export async function fetchSubcategoriesByCategory(
  categorySlugOrName: string
): Promise<SubcategoriesFetchResult> {
  try {
    if (isSalesforceServicesEnabled()) {
      return fetchCartaServicosSubcategoriesByCategory(
        categorySlugOrName,
        getIconForCategory
      )
    }

    const response = await getDalCategoriesCategorySubcategories(
      categorySlugOrName,
      {
        sort_by: 'count',
        order: 'desc',
        include_empty: false,
      }
    )

    if (response.status !== 200) {
      console.error(
        `Failed to fetch subcategories: ${response.status}`,
        response.data
      )
      return { ok: false, error: `status_${response.status}` }
    }

    return { ok: true, data: response.data }
  } catch (error) {
    console.error('Error fetching subcategories:', error)
    if (isTimeoutError(error)) {
      return { ok: false, error: UPSTREAM_TIMEOUT_ERROR }
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'unknown',
    }
  }
}

export async function fetchServicesBySubcategory(
  subcategorySlugOrName: string,
  page = 1,
  perPage = 50,
  category?: string
) {
  try {
    if (isSalesforceServicesEnabled()) {
      return fetchCartaServicosServicesBySubcategory(
        subcategorySlugOrName,
        page,
        perPage
      )
    }

    const response = await getDalSubcategoriesSubcategoryServices(
      subcategorySlugOrName,
      {
        page,
        per_page: perPage,
        include_inactive: false,
        category,
      }
    )

    if (response.status !== 200) {
      console.error(
        `Failed to fetch services for subcategory: ${response.status}`,
        response.data
      )
      return null
    }

    return response.data
  } catch (error) {
    console.error('Error fetching services by subcategory:', error)
    // `null` é falha do backend (a rota responde 502); o tempo limite sobe para a
    // rota responder 504, que o cliente trata como "tente de novo".
    if (isTimeoutError(error)) throw error
    return null
  }
}
