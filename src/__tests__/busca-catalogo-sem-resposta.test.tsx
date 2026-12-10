import { notFound } from 'next/navigation'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Home from '@/app/(app)/(logged-in-out)/(home)/page'
import CartaDeServicosPage from '@/app/(app)/(logged-in-out)/carta-de-servicos/(main)/page'
import ServicesPage from '@/app/(app)/(logged-in-out)/servicos/(main)/page'
import CategoryListingLayout from '@/app/(app)/(logged-in-out)/servicos/categoria/[category-slug]/(main)/layout'
import CategoryPage from '@/app/(app)/(logged-in-out)/servicos/categoria/[category-slug]/(main)/page'
import ServicePage from '@/app/(app)/(logged-in-out)/servicos/categoria/[category-slug]/[...service-params]/(service-detail)/page'
import { GET as cartaPdf } from '@/app/api/carta-de-servicos/[siciCode]/pdf/route'
import { GET as catalogSearch } from '@/app/api/catalog-search/route'
import { GET as subcategoriesByCategory } from '@/app/api/categories/[category]/subcategories/route'
import { GET as search } from '@/app/api/search/route'
import { GET as servicesBySubcategory } from '@/app/api/subcategories/[subcategory]/services/route'
import { CategoryGrid } from '@/app/components/category-grid'
import { CategorySubcategoriesAccordion } from '@/app/components/category-subcategories-accordion'
import HomeCategoriesGrid from '@/app/components/home-categories-grid'
import MostAccessedServiceCards from '@/app/components/most-accessed-services-cards'
import { GET as llmsTxt } from '@/app/llms.txt/route'
import { aditionalCategoriesFull } from '@/constants/aditional-services'
import { MOST_ACCESSED_SERVICES } from '@/constants/most-accessed-services'
import { isTimeoutError } from '@/lib/upstream-timeout'
import {
  type ApiSemResposta,
  apiSemResposta,
  restauraTempoLimiteDasApis,
} from '@/test/api-sem-resposta'
import { propsDe } from '@/test/find-element'

/**
 * DEV-1156 — a Busca e o Catálogo aceitando a conexão e nunca respondendo.
 * Antes, páginas e rotas esperavam o corte do balanceador (30 s com streaming, 60 s
 * sem); agora cada chamada aborta no tempo limite e o `catch` que já existe roda.
 *
 * `FEATURE_SALESFORCE` escolhe o backend da navegação de serviços: desligada, a
 * Busca; ligada, o Catálogo. Cada caso roda contra o backend que a flag escolhe.
 */

// Folga larga para um tempo limite de 50 ms; o defeito original passava de 30 s.
const LIMITE_DO_TESTE_MS = 5_000

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => null,
}))
vi.mock('next/navigation', async importOriginal => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))

const CASOS: {
  flag: 'false' | 'true'
  api: ApiSemResposta
  nome: string
  /**
   * Quantos tempos limites a página de categoria leva com as leituras em paralelo, mais
   * um: em sequência seriam um a mais que o teto, e o teto fica no meio, com a mesma
   * folga dos dois lados. Busca: o nome (1) corre junto da lista de serviços (nome de
   * novo e a Busca = 2): 2 em paralelo, 4 em sequência, teto 3. Catálogo: cada leitura
   * falha na primeira chamada: 1 em paralelo, 3 em sequência, teto 2.
   */
  tetoDaCategoria: number
}[] = [
  {
    flag: 'false',
    api: 'busca',
    nome: 'Busca (FEATURE_SALESFORCE desligada)',
    tetoDaCategoria: 3,
  },
  {
    flag: 'true',
    api: 'catalogo',
    nome: 'Catálogo (FEATURE_SALESFORCE ligada)',
    tetoDaCategoria: 2,
  },
]

function get(path: string): NextRequest {
  return new NextRequest(`http://localhost${path}`)
}

async function medir<T>(acao: () => Promise<T>) {
  const inicio = Date.now()
  const resultado = await acao()
  return { resultado, duracaoMs: Date.now() - inicio }
}

describe.each(CASOS)(
  '$nome sem responder',
  ({ flag, api, tetoDaCategoria }) => {
    beforeEach(() => {
      vi.stubEnv('FEATURE_SALESFORCE', flag)
      vi.mocked(notFound).mockClear()
      apiSemResposta(api)
      vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
    })

    afterEach(() => {
      restauraTempoLimiteDasApis()
      vi.unstubAllEnvs()
      vi.restoreAllMocks()
    })

    describe('rotas /api: 504 JSON da aplicação, não o 502 HTML do balanceador', () => {
      it('/api/catalog-search', async () => {
        const { resultado: response, duracaoMs } = await medir(() =>
          catalogSearch(get('/api/catalog-search?q=iptu&page=1'))
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(response.status).toBe(504)
        expect(response.headers.get('content-type')).toContain(
          'application/json'
        )
        await expect(response.json()).resolves.toEqual({
          items: [],
          error: 'upstream_timeout',
        })
      })

      it('/api/categories/[category]/subcategories', async () => {
        const { resultado: response, duracaoMs } = await medir(() =>
          subcategoriesByCategory(get('/api/categories/saude/subcategories'), {
            params: Promise.resolve({ category: 'saude' }),
          })
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(response.status).toBe(504)
        expect(response.headers.get('content-type')).toContain(
          'application/json'
        )
        await expect(response.json()).resolves.toEqual({
          error: 'upstream_timeout',
        })
      })

      it('/api/subcategories/[subcategory]/services', async () => {
        const { resultado: response, duracaoMs } = await medir(() =>
          servicesBySubcategory(get('/api/subcategories/vacinas/services'), {
            params: Promise.resolve({ subcategory: 'vacinas' }),
          })
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(response.status).toBe(504)
        await expect(response.json()).resolves.toEqual({
          error: 'upstream_timeout',
        })
      })

      it('/api/carta-de-servicos/[siciCode]/pdf (lê o Catálogo mesmo com a flag desligada)', async () => {
        apiSemResposta('catalogo')

        const { resultado: response, duracaoMs } = await medir(() =>
          cartaPdf(get('/api/carta-de-servicos/123/pdf'), {
            params: Promise.resolve({ siciCode: '123' }),
          })
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(response.status).toBe(504)
        await expect(response.json()).resolves.toEqual({
          error: 'Não foi possível gerar a Carta de Serviços',
        })
      })

      it('/llms.txt segue sem as categorias, em vez de esperar', async () => {
        const { resultado: response, duracaoMs } = await medir(() =>
          llmsTxt(get('/llms.txt'))
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(response.status).toBe(200)
      })
    })

    describe('páginas: saem do esqueleto e mostram o que o catch já prevê', () => {
      it('home: categorias vazias e os mais acessados da constante', async () => {
        const { resultado: pagina, duracaoMs } = await medir(() => Home())

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        const grade = propsDe<{ categories: unknown[] }>(
          pagina,
          HomeCategoriesGrid
        )
        expect(grade?.categories).toHaveLength(aditionalCategoriesFull.length)
        const maisAcessados = propsDe<{ services: unknown[] }>(
          pagina,
          MostAccessedServiceCards
        )
        expect(maisAcessados?.services).toEqual(MOST_ACCESSED_SERVICES)
      })

      it('/servicos: categorias vazias e os mais acessados da constante', async () => {
        const { resultado: pagina, duracaoMs } = await medir(() =>
          ServicesPage()
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(
          propsDe<{ categories: unknown[] }>(pagina, CategoryGrid)?.categories
        ).toEqual([])
        expect(
          propsDe<{ services: unknown[] }>(pagina, MostAccessedServiceCards)
            ?.services
        ).toEqual(MOST_ACCESSED_SERVICES)
      })

      it('/servicos/categoria/[slug]: lê nome, serviços e subcategorias juntos e entrega o acordeão para o cliente tentar de novo', async () => {
        const tempoLimiteMs = 400
        const chegadas = apiSemResposta(api, tempoLimiteMs)

        const { resultado: pagina, duracaoMs } = await medir(() =>
          CategoryPage({
            params: Promise.resolve({ 'category-slug': 'saude' }),
          })
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        // Em sequência, as leituras somariam um tempo limite a mais que o teto.
        expect(duracaoMs).toBeLessThan(tempoLimiteMs * tetoDaCategoria)
        expect(chegadas.length).toBeGreaterThanOrEqual(2)
        expect(
          propsDe<{ shouldRefetch: boolean; subcategories: unknown[] }>(
            pagina,
            CategorySubcategoriesAccordion
          )
        ).toMatchObject({ shouldRefetch: true, subcategories: [] })
      })

      it('/servicos/categoria/[slug], layout: sem o catálogo não responde 404', async () => {
        const filhos = <p>conteúdo</p>

        const { resultado, duracaoMs } = await medir(() =>
          CategoryListingLayout({
            children: filhos,
            params: Promise.resolve({ 'category-slug': 'saude' }),
          })
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(resultado).toBe(filhos)
        expect(notFound).not.toHaveBeenCalled()
      })

      it('/servicos/categoria/[slug]/[serviço]: o tempo limite sobe, não vira 404 em cache de ISR', async () => {
        const { resultado: erro, duracaoMs } = await medir(() =>
          ServicePage({
            params: Promise.resolve({
              'category-slug': 'saude',
              'service-params': ['vacina-da-gripe'],
            }),
          }).catch((e: unknown) => e)
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(isTimeoutError(erro)).toBe(true)
        expect(notFound).not.toHaveBeenCalled()
      })
    })
  }
)

describe('Busca sem responder: rotas que só usam a Busca', () => {
  beforeEach(() => {
    apiSemResposta('busca')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    vi.restoreAllMocks()
  })

  it('/api/search responde 504 JSON da aplicação', async () => {
    const { resultado: response, duracaoMs } = await medir(() =>
      search(new Request('http://localhost/api/search?q=iptu'))
    )

    expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
    expect(response.status).toBe(504)
    expect(response.headers.get('content-type')).toContain('application/json')
    await expect(response.json()).resolves.toEqual({
      error: 'upstream_timeout',
    })
  })
})

describe('Catálogo sem responder: telas que leem a Carta direto', () => {
  beforeEach(() => {
    apiSemResposta('catalogo')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    vi.restoreAllMocks()
  })

  it('/carta-de-servicos mostra o aviso de que não carregou a lista', async () => {
    const { resultado: pagina, duracaoMs } = await medir(() =>
      CartaDeServicosPage()
    )

    expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
    const { render, screen } = await import('@testing-library/react')
    render(pagina)
    expect(
      screen.getByText(/Não foi possível carregar a lista de órgãos/)
    ).toBeInTheDocument()
  })
})
