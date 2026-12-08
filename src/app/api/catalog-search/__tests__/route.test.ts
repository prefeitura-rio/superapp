// @vitest-environment node

import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { server } from '@/test/mocks/server'
import { GET } from '../route'

const CATALOG_BASE_URL = 'http://catalogo.test/catalogo'
const CATALOG_SEARCH_URL = `${CATALOG_BASE_URL}/api/public/search`
const MEI_ITEM = { id: 'mei-1', type: 'mei_opportunity' } as const
const COURSE_ITEM = { id: 'curso-1', type: 'course' } as const

describe('GET /api/catalog-search com o Catálogo ativo', () => {
  beforeEach(() => {
    vi.stubEnv('FEATURE_SALESFORCE', 'true')
    vi.stubEnv('BASE_API_URL_APP_CATALOGO', CATALOG_BASE_URL)

    server.use(
      http.get(CATALOG_SEARCH_URL, ({ request }) => {
        const types = new URL(request.url).searchParams.getAll('types')
        if (types.includes('mei')) {
          return HttpResponse.json(
            { error: 'invalid type: mei', detail: 'diagnóstico interno' },
            { status: 400 }
          )
        }

        const items = types.includes('mei_opportunity')
          ? [MEI_ITEM]
          : [MEI_ITEM, COURSE_ITEM]
        return HttpResponse.json({ items, total: items.length })
      })
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test.each(['types=mei&page=1', 'q=costura&types=mei&page=1'])(
    'devolve 400 com orientação pública para %s, sem repassar o erro do Catálogo',
    async query => {
      const response = await GET(
        new Request(`http://localhost/api/catalog-search?${query}`)
      )

      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({
        error: expect.stringContaining("omita 'types'"),
      })
    }
  )

  test.each([
    { query: 'types=mei_opportunity&page=1', items: [MEI_ITEM] },
    { query: 'page=1', items: [MEI_ITEM, COURSE_ITEM] },
  ])('devolve 200 com os resultados para $query', async ({ query, items }) => {
    const response = await GET(
      new Request(`http://localhost/api/catalog-search?${query}`)
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ items, total: items.length })
  })

  test('mantém resposta 5xx genérica quando o Catálogo está indisponível', async () => {
    server.use(
      http.get(CATALOG_SEARCH_URL, () =>
        HttpResponse.json({ error: 'diagnóstico interno' }, { status: 503 })
      )
    )

    const response = await GET(
      new Request('http://localhost/api/catalog-search?types=mei_opportunity')
    )

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Search failed' })
  })
})
