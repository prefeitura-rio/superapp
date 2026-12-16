import { render, screen } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CoursesPage from '@/app/(app)/(logged-in-out)/servicos/(servicos)/cursos/(main)/page'
import CoursesCategoryPage from '@/app/(app)/(logged-in-out)/servicos/(servicos)/cursos/categoria/[slug]/page'
import MeiPage from '@/app/(app)/(logged-in-out)/servicos/(servicos)/mei/(main)/page'
import EmpregosPage from '@/app/(app)/(logged-in-out)/servicos/(servicos)/trabalho/(main)/page'
import { GET as getCategories } from '@/app/api/courses/categories/route'
import { GET as searchCourses } from '@/app/api/courses/search/route'
import { GET as getEmpresas } from '@/app/api/empregos/empresas/route'
import { GET as getLookup } from '@/app/api/empregos/lookup/route'
import { GET as getVagas } from '@/app/api/empregos/vagas/route'
import {
  goApiSemResposta,
  restauraTempoLimiteDoGoApi,
} from '@/test/go-api-sem-resposta'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

/**
 * DEV-1152 — com o Go API aceitando a conexão e nunca respondendo, as páginas
 * ficavam no esqueleto de carregamento até o balanceador cortar (30 s com
 * streaming, 60 s sem), e as rotas /api devolviam o 502 HTML dele. O dublê abaixo
 * não responde a nada: páginas e rotas precisam terminar sozinhas.
 */

// Folga larga para um tempo limite de 50 ms; o defeito original passava de 30 s.
const LIMITE_DO_TESTE_MS = 5_000

vi.mock('@/lib/mei-utils.server', () => ({
  // CNPJ sintético: leva a página de MEI até a leitura das propostas no Go API.
  getUserLegalEntity: vi.fn(async () => ({
    entity: {},
    cnpj: '00.000.000/0001-91',
  })),
}))
vi.mock('@/app/components/courses/courses-client', () => ({
  default: ({
    initialCoursesPage,
    categoryFilters,
  }: {
    initialCoursesPage: { courses: unknown[] }
    categoryFilters: unknown[]
  }) => (
    <p data-testid="cursos">
      {initialCoursesPage.courses.length} cursos, {categoryFilters.length}{' '}
      categorias
    </p>
  ),
}))
vi.mock('@/app/components/empregos/empregos-page-client', () => ({
  EmpregosPageClient: ({
    recentVagas,
    vagasParaVoce,
  }: {
    recentVagas: unknown[]
    vagasParaVoce: unknown[]
  }) => (
    <>
      <p data-testid="vagas">{recentVagas.length} vagas</p>
      <p data-testid="vagas-para-voce">{vagasParaVoce.length} recomendadas</p>
    </>
  ),
}))
vi.mock('@/app/components/mei', () => ({
  MeiPageClient: ({
    opportunities,
    userProposals,
  }: {
    opportunities: unknown[]
    userProposals: unknown[]
  }) => (
    <p data-testid="mei">
      {opportunities.length} oportunidades, {userProposals.length} propostas
    </p>
  ),
}))
vi.mock('@/app/components/oportunidades/oportunidades-sub-header', () => ({
  OportunidadesSubHeader: () => null,
}))
vi.mock('@/components/ui/custom/theme-aware-video', () => ({
  ThemeAwareVideo: () => null,
}))

function get(path: string): NextRequest {
  return new NextRequest(`http://localhost${path}`)
}

async function medir<T>(acao: () => Promise<T>) {
  const inicio = Date.now()
  const resultado = await acao()
  return { resultado, duracaoMs: Date.now() - inicio }
}

describe('Go API sem responder', () => {
  beforeEach(() => {
    goApiSemResposta()
    // Liga a recomendação para o teste de paralelismo em /servicos/trabalho
    // ainda exercitar as duas leituras (recentes + recomendadas).
    vi.stubEnv('FEATURE_RECOMENDACAO_VAGA', 'true')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDoGoApi()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  describe('rotas /api: 504 JSON da aplicação, não o 502 HTML do balanceador', () => {
    it('/api/courses/search', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        searchCourses(get('/api/courses/search?page=1&limit=20'))
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      expect(response.headers.get('content-type')).toContain('application/json')
      await expect(response.json()).resolves.toEqual({
        courses: [],
        error: 'upstream_timeout',
      })
    })

    it('/api/courses/search com categoria não segue para uma segunda espera', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        searchCourses(get('/api/courses/search?categoria=ia'))
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
    })

    it('/api/courses/categories', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getCategories()
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toEqual({
        error: 'upstream_timeout',
      })
    })

    it('/api/empregos/vagas', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getVagas(get('/api/empregos/vagas?status=publicado_ativo&pageSize=8'))
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toEqual({
        data: [],
        meta: {},
        error: 'upstream_timeout',
      })
    })

    it('/api/empregos/vagas com filtro, que resolve os lookups por fetch direto', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getVagas(get('/api/empregos/vagas?regime_descricao=CLT'))
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toMatchObject({
        data: [],
        error: 'upstream_timeout',
      })
    })

    it('/api/empregos/empresas', async () => {
      const { resultado: response, duracaoMs } = await medir(() =>
        getEmpresas(get('/api/empregos/empresas?page=1'))
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toEqual({
        data: [],
        meta: {},
        error: 'upstream_timeout',
      })
    })

    it('/api/empregos/lookup', async () => {
      const { resultado: response, duracaoMs } = await medir(() => getLookup())

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toEqual({
        regimes: [],
        modelos: [],
        error: 'upstream_timeout',
      })
    })
  })

  describe('/api/empregos/vagas com os lookups já conhecidos', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('com o cache de regimes vencido e o Go API mudo, segue com o que já sabe', async () => {
      const COURSES = TEST_ENV.COURSES_BASE_API_URL
      let regimeEnviado: string | null = null
      server.use(
        http.get(`${COURSES}/api/v1/empregabilidade/regimes-contratacao`, () =>
          HttpResponse.json({ data: [{ id: 'regime-clt', descricao: 'CLT' }] })
        ),
        http.get(
          `${COURSES}/api/public/empregabilidade/vagas`,
          ({ request }) => {
            regimeEnviado = new URL(request.url).searchParams.get(
              'id_regime_contratacao'
            )
            return HttpResponse.json({ data: [], meta: {} })
          }
        )
      )
      vi.resetModules()
      const { GET } = await import('@/app/api/empregos/vagas/route')
      const requisicao = () =>
        new NextRequest(
          'http://localhost/api/empregos/vagas?regime_descricao=CLT'
        )

      expect((await GET(requisicao())).status).toBe(200)

      // Passam os 10 min de TTL e o lookup deixa de responder.
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60 * 1000 })
      regimeEnviado = null
      server.use(
        http.get(
          `${COURSES}/api/v1/empregabilidade/regimes-contratacao`,
          () => new Promise<never>(() => {})
        )
      )
      process.env.COURSES_API_TIMEOUT_MS = '50'

      const response = await GET(requisicao())

      expect(response.status).toBe(200)
      expect(regimeEnviado).toBe('regime-clt')
    })
  })

  describe('páginas: saem do esqueleto e mostram a lista vazia', () => {
    it('/servicos/trabalho', async () => {
      const { resultado: pagina, duracaoMs } = await medir(() => EmpregosPage())

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      render(pagina)
      expect(screen.getByTestId('vagas')).toHaveTextContent('0 vagas')
      // Logado (o setup simula o cookie), as recomendadas também desistem no
      // tempo limite e a seção "Vagas com o seu perfil" fica vazia.
      expect(screen.getByTestId('vagas-para-voce')).toHaveTextContent(
        '0 recomendadas'
      )
    })

    it('/servicos/trabalho lê vagas recentes e recomendadas juntas, não uma depois da outra', async () => {
      const tempoLimiteMs = 400
      goApiSemResposta(tempoLimiteMs)

      const { duracaoMs } = await medir(() => EmpregosPage())

      // Em sequência seriam dois tempos limite; em paralelo, um só.
      expect(duracaoMs).toBeLessThan(tempoLimiteMs * 2)
    })

    it('/servicos/cursos lê categorias e cursos juntos, não uma depois da outra', async () => {
      const tempoLimiteMs = 400
      const chegadas = goApiSemResposta(tempoLimiteMs)

      const { resultado: pagina, duracaoMs } = await medir(() => CoursesPage())

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      // Em sequência, uma leitura só começaria depois do tempo limite da outra.
      expect(duracaoMs).toBeLessThan(tempoLimiteMs * 1.8)
      expect(chegadas.map(c => c.caminho).sort()).toEqual([
        '/api/public/courses',
        '/api/v1/categorias',
      ])
      render(pagina)
      expect(screen.getByTestId('cursos')).toHaveTextContent(
        '0 cursos, 0 categorias'
      )
    })

    it('/servicos/cursos/categoria/[slug]', async () => {
      const { resultado: pagina, duracaoMs } = await medir(() =>
        CoursesCategoryPage({ params: Promise.resolve({ slug: 'ia' }) })
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      render(pagina)
      expect(
        screen.getByText('Ops... nenhum curso encontrado para esta categoria')
      ).toBeInTheDocument()
    })

    it('/servicos/mei, logado, lê oportunidades e propostas juntas', async () => {
      const tempoLimiteMs = 400
      const chegadas = goApiSemResposta(tempoLimiteMs)

      const { resultado: pagina, duracaoMs } = await medir(() => MeiPage())

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      // Em sequência, a segunda leitura só começaria depois do tempo limite da primeira.
      expect(duracaoMs).toBeLessThan(tempoLimiteMs * 1.8)
      expect(chegadas.map(c => c.caminho).sort()).toEqual([
        '/api/v1/oportunidades-mei',
        '/api/v1/propostas-mei/por-empresa',
      ])
      render(pagina)
      expect(screen.getByTestId('mei')).toHaveTextContent(
        '0 oportunidades, 0 propostas'
      )
    })
  })
})
