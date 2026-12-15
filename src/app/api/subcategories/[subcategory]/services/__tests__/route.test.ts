// @vitest-environment node
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchServicesBySubcategory = vi.fn()
vi.mock('@/lib/services-utils', () => ({
  fetchServicesBySubcategory: (...args: unknown[]) =>
    fetchServicesBySubcategory(...args),
}))

import { GET } from '../route'

/**
 * `subcategory` chega em `params` como o Next entrega (já decodificado) e `query` é
 * a query string crua da URL, que a rota lê com `URLSearchParams` (também decodifica).
 */
function call(subcategory: string, query = '') {
  return GET(
    new NextRequest(
      `http://localhost/api/subcategories/${encodeURIComponent(subcategory)}/services${query}`
    ),
    { params: Promise.resolve({ subcategory }) }
  )
}

const PAGINA = {
  subcategory: 'assistencia-social',
  page: 1,
  per_page: 50,
  total_services: 0,
  services: [],
}

describe('GET /api/subcategories/[subcategory]/services', () => {
  beforeEach(() => {
    fetchServicesBySubcategory.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it.each([
    ['um "%" solto', '%'],
    ['um "%" sem dois dígitos depois', '100%'],
    ['um "%25" literal que não é escape', '%25'],
  ])('responde 400, não 500, a %s no caminho', async (_nome, subcategory) => {
    const response = await call(subcategory)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'Invalid subcategory parameter',
    })
    expect(fetchServicesBySubcategory).not.toHaveBeenCalled()
  })

  it.each([
    ['um "%" solto', '?category=%25'],
    ['um "%" sem dois dígitos depois', '?category=100%25'],
    ['um "%" depois dos outros parâmetros', '?page=1&per_page=50&category=%25'],
  ])('responde 400, não 500, a %s em ?category=', async (_nome, query) => {
    const response = await call('assistencia-social', query)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'Invalid category parameter',
    })
    expect(fetchServicesBySubcategory).not.toHaveBeenCalled()
  })

  it('entrega ao backend os valores que o Next e a query já decodificaram, sem decodificar de novo', async () => {
    fetchServicesBySubcategory.mockResolvedValue(PAGINA)

    const response = await call(
      'Ensino Fundamental',
      `?category=${encodeURIComponent('Assistência Social')}`
    )

    expect(response.status).toBe(200)
    expect(fetchServicesBySubcategory).toHaveBeenCalledWith(
      'Ensino Fundamental',
      1,
      50,
      'Assistência Social'
    )
  })

  it.each(['assistencia-social', 'slug-inexistente'])(
    'segue respondendo 200 ao slug "%s", com e sem ?category=',
    async subcategory => {
      fetchServicesBySubcategory.mockResolvedValue(PAGINA)

      const semCategoria = await call(subcategory)
      expect(semCategoria.status).toBe(200)
      await expect(semCategoria.json()).resolves.toEqual(PAGINA)
      expect(fetchServicesBySubcategory).toHaveBeenLastCalledWith(
        subcategory,
        1,
        50,
        undefined
      )

      const comCategoria = await call(
        subcategory,
        '?page=2&per_page=10&category=cidadania'
      )
      expect(comCategoria.status).toBe(200)
      expect(fetchServicesBySubcategory).toHaveBeenLastCalledWith(
        subcategory,
        2,
        10,
        'cidadania'
      )
    }
  )

  it('trata ?category= vazio como ausente', async () => {
    fetchServicesBySubcategory.mockResolvedValue(PAGINA)

    const response = await call('assistencia-social', '?category=')

    expect(response.status).toBe(200)
    expect(fetchServicesBySubcategory).toHaveBeenCalledWith(
      'assistencia-social',
      1,
      50,
      undefined
    )
  })

  it('mantém o 502 quando o backend falha', async () => {
    fetchServicesBySubcategory.mockResolvedValue(null)

    const response = await call('assistencia-social')

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({
      error: 'Failed to fetch services',
    })
  })
})
