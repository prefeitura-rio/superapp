// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category } from '@/lib/categories'

const fetchCategories = vi.fn<() => Promise<Category[]>>()
vi.mock('@/lib/categories', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/categories')>()),
  fetchCategories: () => fetchCategories(),
}))

import { getCategoryNameBySlug } from '@/lib/services-utils'

function category(
  name: string,
  categorySlug: string,
  themeSlug?: string
): Category {
  return {
    name,
    icon: null,
    categorySlug,
    themeSlug,
    relevanciaMedia: 1,
    quantidadeServicos: 1,
  }
}

/** Catálogo da Carta de Serviços: `themeSlug` com hífen. */
const cartaCatalog = [
  category('Licenças e Alvarás', 'licencas e alvaras', 'licencas-e-alvaras'),
  category('Meio Ambiente', 'meio ambiente', 'meio-ambiente'),
  category('Fiscalização', 'fiscalizacao', 'fiscalizacao'),
]

/** Catálogo do busca-search: sem `themeSlug`. */
const buscaCatalog = [
  category('Serviços Urbanos', 'servicos urbanos'),
  category('Defesa Civil', 'defesa civil'),
]

describe('getCategoryNameBySlug', () => {
  beforeEach(() => {
    fetchCategories.mockReset()
  })

  it.each([
    ['licencas-e-alvaras', 'Licenças e Alvarás'],
    ['meio-ambiente', 'Meio Ambiente'],
    ['licencas e alvaras', 'Licenças e Alvarás'],
    ['licencas%20e%20alvaras', 'Licenças e Alvarás'],
    ['fiscalizacao', 'Fiscalização'],
  ])(
    'devolve o nome oficial para o slug %s (Carta de Serviços)',
    async (slug, name) => {
      fetchCategories.mockResolvedValue(cartaCatalog)
      await expect(getCategoryNameBySlug(slug)).resolves.toBe(name)
    }
  )

  it.each([
    ['servicos-urbanos', 'Serviços Urbanos'],
    ['defesa-civil', 'Defesa Civil'],
    ['defesa civil', 'Defesa Civil'],
  ])(
    'devolve o nome oficial para o slug %s (busca-search)',
    async (slug, name) => {
      fetchCategories.mockResolvedValue(buscaCatalog)
      await expect(getCategoryNameBySlug(slug)).resolves.toBe(name)
    }
  )

  it('cai no slug capitalizado quando a categoria não está no catálogo', async () => {
    fetchCategories.mockResolvedValue(cartaCatalog)
    await expect(getCategoryNameBySlug('inexistente')).resolves.toBe(
      'Inexistente'
    )
  })

  it('cai no slug capitalizado quando o catálogo vem vazio', async () => {
    fetchCategories.mockResolvedValue([])
    await expect(getCategoryNameBySlug('defesa-civil')).resolves.toBe(
      'Defesa-civil'
    )
  })
})
