import type { ReactNode } from 'react'
import {
  getApiPublicServicesSlug,
  getApiPublicSubthemesSlugServices,
  getApiPublicThemes,
  getApiPublicThemesSlugSubthemes,
} from '@/http-app-catalogo/carta/carta'
import type { ClientsCartaServiceDetail } from '@/http-app-catalogo/models/clientsCartaServiceDetail'
import type { ModelsCartaServiceSummary } from '@/http-app-catalogo/models/modelsCartaServiceSummary'
import type { ModelsCartaSubtheme } from '@/http-app-catalogo/models/modelsCartaSubtheme'
import type { ModelsCartaTheme } from '@/http-app-catalogo/models/modelsCartaTheme'
import type { ModelsFilteredCategoryResult } from '@/http-busca-search/models/modelsFilteredCategoryResult'
import type { ModelsServiceDocument } from '@/http-busca-search/models/modelsServiceDocument'
import type { ModelsSubcategoryResponse } from '@/http-busca-search/models/modelsSubcategoryResponse'
import type { ModelsSubcategoryServicesResponse } from '@/http-busca-search/models/modelsSubcategoryServicesResponse'
import {
  mapServiceDetailToPrefRioService,
  mapServiceListItemToServiceDocument,
  mapSubthemeToSubcategory,
  mapThemeToCategory,
} from '@/lib/carta-servicos/mappers'
import { normalizeCategoryName } from '@/lib/carta-servicos/normalize-category-name'
import type {
  AppSubcategory,
  PrefRioServiceWithFlags,
} from '@/lib/carta-servicos/types'
import type { Category } from '@/lib/categories'
import { isTimeoutError, UPSTREAM_TIMEOUT_ERROR } from '@/lib/upstream-timeout'

const CACHE_10MIN = {
  next: { revalidate: 600 },
} as const

/** Temporary stand-in for GET /themes?filter_category= until catalogo exposes highlights. */
const CATEGORY_HIGHLIGHT_COUNT = 4

const SUBCATEGORIES_MAX_ATTEMPTS = 3
const SUBCATEGORIES_RETRY_BASE_MS = 50

export type SubcategoriesFetchResult =
  | {
      ok: true
      data: ModelsSubcategoryResponse
    }
  | {
      ok: false
      error: string
    }

/** Exported for tests — parses Carta payloads that may arrive as objects or JSON strings. */
export function parseCartaServicosPayload<T>(payload: unknown): T | null {
  if (payload === null || payload === undefined) {
    return null
  }

  if (typeof payload === 'string') {
    const trimmed = payload.trim()
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return null
    }

    try {
      return JSON.parse(trimmed) as T
    } catch {
      return null
    }
  }

  if (typeof payload === 'object') {
    return payload as T
  }

  return null
}

/**
 * Keep subcategories unless the API explicitly reports zero published services.
 * Missing `count`/`publishedServices` must not drop the whole list.
 */
export function keepNonEmptySubcategories<T extends { count?: number }>(
  subcategories: T[]
): T[] {
  return subcategories.filter(sub => sub.count === undefined || sub.count > 0)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getThemesFromPayload(payload: unknown): ModelsCartaTheme[] {
  const body = parseCartaServicosPayload<{ data?: ModelsCartaTheme[] }>(payload)
  if (!body || !isRecord(body) || !Array.isArray(body.data)) {
    return []
  }

  return body.data
}

function payloadPreview(payload: unknown): string {
  if (payload === null || payload === undefined) return String(payload)
  if (typeof payload === 'string') return payload.slice(0, 200)
  try {
    return JSON.stringify(payload).slice(0, 200)
  } catch {
    return Object.prototype.toString.call(payload)
  }
}

function logSubthemesFailure(details: {
  themeSlug: string
  status?: number
  attempt: number
  reason: string
  data?: unknown
}) {
  console.error(
    JSON.stringify({
      scope: 'carta-servicos.subthemes',
      themeSlug: details.themeSlug,
      status: details.status,
      attempt: details.attempt,
      reason: details.reason,
      dataType: details.data === undefined ? undefined : typeof details.data,
      dataPreview:
        details.data === undefined ? undefined : payloadPreview(details.data),
    })
  )
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

const THEMES_PER_PAGE = 100

/** Themes mapped to categories, and whether the single page read holds all. */
export interface CartaServicosCategoryCatalog {
  categories: Category[]
  complete: boolean
}

function themesPayloadIsComplete(payload: unknown, received: number): boolean {
  const body = parseCartaServicosPayload<{
    meta?: { total?: number; total_pages?: number }
  }>(payload)
  const meta = body && isRecord(body) ? body.meta : undefined
  if (typeof meta?.total === 'number') return meta.total <= received
  if (typeof meta?.total_pages === 'number') return meta.total_pages <= 1
  return received < THEMES_PER_PAGE
}

export async function fetchCartaServicosCategories(
  getIconForCategory: (name: string) => ReactNode,
  options?: RequestInit
): Promise<Category[]> {
  const catalog = await fetchCartaServicosCategoryCatalog(
    getIconForCategory,
    options
  )
  return catalog.categories
}

export async function fetchCartaServicosCategoryCatalog(
  getIconForCategory: (name: string) => ReactNode,
  options?: RequestInit
): Promise<CartaServicosCategoryCatalog> {
  const response = await getApiPublicThemes(
    { include_empty: false, per_page: THEMES_PER_PAGE },
    {
      ...CACHE_10MIN,
      next: { ...CACHE_10MIN.next, tags: ['categories'] },
      ...options,
    }
  )

  if (response.status !== 200 || !response.data) {
    throw new Error(`Failed to fetch themes: ${response.status}`)
  }

  const themes = getThemesFromPayload(response.data)

  const categories = themes
    .map(theme => mapThemeToCategory(theme, getIconForCategory))
    .filter(category => category.quantidadeServicos > 0)
    .sort((a, b) => b.quantidadeServicos - a.quantidadeServicos)

  return {
    categories,
    complete: themesPayloadIsComplete(response.data, themes.length),
  }
}

export async function resolveThemeSlug(
  categorySlugOrName: string,
  getIconForCategory: (name: string) => ReactNode
): Promise<{ themeSlug: string; categoryName: string } | null> {
  const decoded = decodeURIComponent(categorySlugOrName)
  const normalized = normalizeCategoryName(decoded)

  const categories = await fetchCartaServicosCategories(getIconForCategory)
  const match = categories.find(
    category =>
      category.categorySlug === decoded ||
      category.categorySlug === normalized ||
      category.themeSlug === decoded ||
      normalizeCategoryName(category.name) === normalized
  )

  if (!match?.themeSlug) return null

  return { themeSlug: match.themeSlug, categoryName: match.name }
}

export async function fetchCartaServicosServicesByCategory(
  categorySlug: string,
  getIconForCategory: (name: string) => ReactNode
): Promise<{ filtered_category?: ModelsFilteredCategoryResult } | null> {
  const subcategoriesResult = await fetchCartaServicosSubcategoriesByCategory(
    categorySlug,
    getIconForCategory
  )
  if (!subcategoriesResult.ok) return null

  const categoryName = subcategoriesResult.data.category
  const subcategories = (subcategoriesResult.data.subcategories ??
    []) as AppSubcategory[]
  const services: ModelsServiceDocument[] = []
  const seenSlugs = new Set<string>()

  for (const subcategory of subcategories) {
    if (services.length >= CATEGORY_HIGHLIGHT_COUNT) break
    const subcategorySlug = subcategory.slug
    if (!subcategorySlug) continue

    const page = await fetchCartaServicosServicesBySubcategory(
      subcategorySlug,
      1,
      CATEGORY_HIGHLIGHT_COUNT,
      categoryName
    )
    if (!page?.services) continue

    for (const service of page.services) {
      if (!service.slug || seenSlugs.has(service.slug)) continue
      seenSlugs.add(service.slug)
      services.push(service)
      if (services.length >= CATEGORY_HIGHLIGHT_COUNT) break
    }
  }

  return {
    filtered_category: {
      name: categoryName,
      page: 1,
      per_page: CATEGORY_HIGHLIGHT_COUNT,
      services,
      // Card count, not the category total. See docs/carta-servicos-catalogo.md.
      total_services: services.length,
    },
  }
}

async function fetchSubthemesOnce(
  themeSlug: string,
  categoryName: string,
  categorySlugOrName: string,
  attempt: number
): Promise<ModelsSubcategoryResponse> {
  const response = await getApiPublicThemesSlugSubthemes(
    themeSlug,
    { per_page: 100 },
    {
      ...CACHE_10MIN,
      next: {
        ...CACHE_10MIN.next,
        tags: ['category-subcategories', categorySlugOrName],
      },
    }
  )

  if (response.status !== 200) {
    logSubthemesFailure({
      themeSlug,
      status: response.status,
      attempt,
      reason: 'non_200',
      data: response.data,
    })
    throw new Error(`subthemes_status_${response.status}`)
  }

  const subthemesBody = parseCartaServicosPayload<{
    data?: ModelsCartaSubtheme[]
  }>(response.data)

  if (subthemesBody === null) {
    logSubthemesFailure({
      themeSlug,
      status: response.status,
      attempt,
      reason: 'parse_failed',
      data: response.data,
    })
    throw new Error('subthemes_parse_failed')
  }

  if (subthemesBody.data !== undefined && !Array.isArray(subthemesBody.data)) {
    logSubthemesFailure({
      themeSlug,
      status: response.status,
      attempt,
      reason: 'invalid_data_shape',
      data: response.data,
    })
    throw new Error('subthemes_invalid_data_shape')
  }

  const subthemes = subthemesBody.data ?? []
  const subcategories = keepNonEmptySubcategories(
    subthemes.map(subtheme =>
      mapSubthemeToSubcategory(subtheme, categoryName)
    ) as AppSubcategory[]
  ).sort((a, b) => (b.count ?? 0) - (a.count ?? 0))

  return {
    category: categoryName,
    subcategories,
    total_subcategories: subcategories.length,
  }
}

export async function fetchCartaServicosSubcategoriesByCategory(
  categorySlugOrName: string,
  getIconForCategory: (name: string) => ReactNode
): Promise<SubcategoriesFetchResult> {
  let resolved: { themeSlug: string; categoryName: string } | null

  try {
    resolved = await resolveThemeSlug(categorySlugOrName, getIconForCategory)
  } catch (error) {
    console.error(
      JSON.stringify({
        scope: 'carta-servicos.subthemes',
        reason: 'resolve_theme_failed',
        categorySlugOrName,
        error: error instanceof Error ? error.message : String(error),
      })
    )
    return {
      ok: false,
      error: isTimeoutError(error)
        ? UPSTREAM_TIMEOUT_ERROR
        : 'resolve_theme_failed',
    }
  }

  if (!resolved) {
    return {
      ok: true,
      data: {
        category: categorySlugOrName,
        subcategories: [],
        total_subcategories: 0,
      },
    }
  }

  let lastError = 'unknown'

  for (let attempt = 1; attempt <= SUBCATEGORIES_MAX_ATTEMPTS; attempt++) {
    try {
      const data = await fetchSubthemesOnce(
        resolved.themeSlug,
        resolved.categoryName,
        categorySlugOrName,
        attempt
      )
      return { ok: true, data }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      // Backend que não responde em tempo não volta em 50 ms: repetir só soma
      // esperas (3 × o tempo limite) e passa dos 30 s em que o balanceador corta.
      if (isTimeoutError(error)) {
        return { ok: false, error: UPSTREAM_TIMEOUT_ERROR }
      }
      if (attempt < SUBCATEGORIES_MAX_ATTEMPTS) {
        await delay(SUBCATEGORIES_RETRY_BASE_MS * attempt)
      }
    }
  }

  return { ok: false, error: lastError }
}

export async function fetchCartaServicosServicesBySubcategory(
  subcategorySlug: string,
  page = 1,
  perPage = 50,
  categoryName?: string
): Promise<ModelsSubcategoryServicesResponse | null> {
  const response = await getApiPublicSubthemesSlugServices(
    subcategorySlug,
    {
      page,
      per_page: perPage,
    },
    {
      ...CACHE_10MIN,
      next: {
        ...CACHE_10MIN.next,
        tags: ['subcategory-services', subcategorySlug],
      },
    }
  )

  if (response.status !== 200) return null

  const servicesBody = parseCartaServicosPayload<{
    data?: ModelsCartaServiceSummary[]
    meta?: { page?: number; per_page?: number; total?: number }
  }>(response.data)
  const items = servicesBody?.data ?? []
  const services = items.map(item =>
    mapServiceListItemToServiceDocument(item, categoryName)
  )

  return {
    subcategory: subcategorySlug,
    page: servicesBody?.meta?.page ?? page,
    per_page: servicesBody?.meta?.per_page ?? perPage,
    total_services: servicesBody?.meta?.total,
    services,
  }
}

export async function fetchCartaServicosServiceBySlug(
  slug: string,
  depth = 0
): Promise<PrefRioServiceWithFlags | null> {
  const response = await getApiPublicServicesSlug(slug, {
    ...CACHE_10MIN,
    redirect: 'manual',
    next: { ...CACHE_10MIN.next, tags: ['service', slug] },
  })

  if (response.status === 404) return null

  if (response.status === 301) {
    const redirectSlug = response.data.redirect
    if (redirectSlug && redirectSlug !== slug && depth < 3) {
      return fetchCartaServicosServiceBySlug(redirectSlug, depth + 1)
    }
    return null
  }

  if (response.status !== 200 || !response.data.data) {
    console.error(
      `Failed to fetch service ${slug}: Status ${response.status}`,
      response.data
    )
    return null
  }

  const detail: ClientsCartaServiceDetail = response.data.data
  if (!detail.slug) return null

  const mapped = mapServiceDetailToPrefRioService(detail)
  const flags = detail.flags

  return {
    ...mapped,
    articleId: detail.articleId,
    ticketFlags: flags?.activeCategoryConfigId
      ? {
          allowTicketSubmission: flags.allowTicketSubmission,
          allowsAnonymity: flags.allowsAnonymity,
          activeCategoryConfigId: flags.activeCategoryConfigId,
        }
      : undefined,
  }
}
