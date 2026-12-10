import type { ModelsSearchItem } from '@/http-app-catalogo/models'

/**
 * Falha ao consultar `/api/catalog-search`: resposta que não é `ok` (`status`
 * preenchido) ou erro de rede / corpo ilegível (`status` nulo). É diferente de
 * "nenhum resultado", que é uma resposta 200 com a lista vazia.
 */
export class CatalogRequestError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null, cause?: unknown) {
    super(message, { cause })
    this.name = 'CatalogRequestError'
    this.status = status
  }
}

export async function fetchCatalogItems(
  params: URLSearchParams
): Promise<ModelsSearchItem[]> {
  let response: Response
  try {
    response = await fetch(`/api/catalog-search?${params.toString()}`)
  } catch (cause) {
    throw new CatalogRequestError('Catalog search request failed', null, cause)
  }

  if (!response.ok) {
    throw new CatalogRequestError(
      `Catalog search responded with ${response.status}`,
      response.status
    )
  }

  let data: { items?: unknown } | null
  try {
    data = (await response.json()) as { items?: unknown } | null
  } catch (cause) {
    throw new CatalogRequestError(
      'Catalog search returned an unreadable body',
      response.status,
      cause
    )
  }

  return Array.isArray(data?.items) ? (data.items as ModelsSearchItem[]) : []
}
