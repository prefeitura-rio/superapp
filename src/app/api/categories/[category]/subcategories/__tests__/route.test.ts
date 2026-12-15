// @vitest-environment node
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchSubcategoriesByCategory = vi.fn()
vi.mock('@/lib/services-utils', () => ({
  fetchSubcategoriesByCategory: (...args: unknown[]) =>
    fetchSubcategoriesByCategory(...args),
}))

import { GET } from '../route'

/**
 * `params.category` chega à rota como o Next entrega: já decodificado
 * (`/api/categories/%25/subcategories` vira `'%'`).
 */
function call(category: string) {
  return GET(
    new NextRequest(
      `http://localhost/api/categories/${encodeURIComponent(category)}/subcategories`
    ),
    { params: Promise.resolve({ category }) }
  )
}

const LISTA = {
  category: 'Cidadania',
  subcategories: [],
  total_subcategories: 0,
}

describe('GET /api/categories/[category]/subcategories', () => {
  beforeEach(() => {
    fetchSubcategoriesByCategory.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it.each([
    ['um "%" solto', '%'],
    ['um "%" sem dois dígitos depois', '100%'],
    ['um "%" no meio do texto', 'Cursos 100% gratuitos'],
    ['um "%25" literal que não é escape', '%25'],
  ])('responde 400, não 500, a %s', async (_nome, category) => {
    const response = await call(category)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'Invalid category parameter',
    })
    expect(fetchSubcategoriesByCategory).not.toHaveBeenCalled()
  })

  it('entrega ao backend o valor que o Next já decodificou, sem decodificar de novo', async () => {
    fetchSubcategoriesByCategory.mockResolvedValue({ ok: true, data: LISTA })

    // "Assistência Social" vindo de /api/categories/Assist%C3%AAncia%20Social/...
    const response = await call('Assistência Social')

    expect(response.status).toBe(200)
    expect(fetchSubcategoriesByCategory).toHaveBeenCalledWith(
      'Assistência Social'
    )
  })

  it.each(['cidadania', 'licencas-e-alvaras', 'slug-inexistente'])(
    'segue respondendo 200 ao slug "%s"',
    async category => {
      fetchSubcategoriesByCategory.mockResolvedValue({ ok: true, data: LISTA })

      const response = await call(category)

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(LISTA)
      expect(fetchSubcategoriesByCategory).toHaveBeenCalledWith(category)
    }
  )

  it('mantém o 502 quando o backend falha', async () => {
    fetchSubcategoriesByCategory.mockResolvedValue({
      ok: false,
      error: 'status_500',
    })

    const response = await call('cidadania')

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({ error: 'status_500' })
  })
})
