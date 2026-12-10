import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CatalogRequestError,
  fetchCatalogItems,
} from '@/app/(app)/(logged-in-out)/busca/utils/fetch-catalog-items'

const fetchMock = vi.fn<(input: string) => Promise<Response>>()

function stubFetch(handler: () => Promise<Response>) {
  fetchMock.mockReset()
  fetchMock.mockImplementation(handler)
  vi.stubGlobal('fetch', fetchMock)
}

describe('fetchCatalogItems', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('devolve os itens de uma resposta 200', async () => {
    stubFetch(async () =>
      Response.json({ items: [{ id: 'a', type: 'service', title: 'IPTU' }] })
    )

    await expect(
      fetchCatalogItems(new URLSearchParams({ q: 'iptu' }))
    ).resolves.toEqual([{ id: 'a', type: 'service', title: 'IPTU' }])
    expect(fetchMock).toHaveBeenCalledWith('/api/catalog-search?q=iptu')
  })

  it.each([
    ['sem o campo items', {}],
    ['com items nulo', { items: null }],
    ['com items vazio', { items: [] }],
  ])('resposta 200 %s é lista vazia, não falha', async (_label, body) => {
    stubFetch(async () => Response.json(body))

    await expect(
      fetchCatalogItems(new URLSearchParams({ q: 'iptu' }))
    ).resolves.toEqual([])
  })

  it.each([400, 500, 502, 503])(
    'resposta %i lança CatalogRequestError com o status',
    async status => {
      stubFetch(async () =>
        Response.json({ error: 'Search failed' }, { status })
      )

      const failure = await fetchCatalogItems(
        new URLSearchParams({ q: 'iptu' })
      ).catch((error: unknown) => error)

      expect(failure).toBeInstanceOf(CatalogRequestError)
      expect((failure as CatalogRequestError).status).toBe(status)
    }
  )

  it('erro de rede lança CatalogRequestError sem status e guarda a causa', async () => {
    const cause = new TypeError('Failed to fetch')
    stubFetch(async () => {
      throw cause
    })

    const failure = await fetchCatalogItems(
      new URLSearchParams({ q: 'iptu' })
    ).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(CatalogRequestError)
    expect((failure as CatalogRequestError).status).toBeNull()
    expect((failure as CatalogRequestError).cause).toBe(cause)
  })

  it('corpo 200 ilegível lança CatalogRequestError', async () => {
    stubFetch(async () => new Response('<html>erro do proxy</html>'))

    await expect(
      fetchCatalogItems(new URLSearchParams({ q: 'iptu' }))
    ).rejects.toBeInstanceOf(CatalogRequestError)
  })
})
