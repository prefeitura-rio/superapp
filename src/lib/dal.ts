// Data Access Layer (DAL)
// This file is used to cache the data fetching functions

import { revalidateTag, unstable_cache } from 'next/cache'
import { getAvatars, getCitizenCpfAvatar } from '@/http/avatars/avatars'
import {
  getCitizenCpf,
  getCitizenCpfFirstlogin,
  getCitizenCpfMaintenanceRequest,
  getCitizenCpfWallet,
} from '@/http/citizen/citizen'
import type {
  GetApiV1CategoriesCategorySubcategoriesParams,
  GetApiV1SubcategoriesSubcategoryServicesParams,
} from '@/http-busca-search/models'
import {
  getApiV1CategoriesCategorySubcategories,
  getApiV1SubcategoriesSubcategoryServices,
} from '@/http-busca-search/subcategories/subcategories'
import { getApiV1Categorias } from '@/http-courses/categorias/categorias'
import { getApiPublicCourses } from '@/http-courses/courses/courses'
import { getApiV1CoursesCourseIdEnrollments } from '@/http-courses/inscricoes/inscricoes'
import type { GetApiPublicCoursesParams } from '@/http-courses/models'
import { getImoveisInscricaoDividaAtiva } from '@/http-divida-ativa/divida-ativa/divida-ativa'
import {
  getDividaAtivaDatasVencimento,
  getDividaAtivaRequerimentos,
  getDividaAtivaRequerimentosIdComprovante,
  postDividaAtivaAvistaSimular,
  postDividaAtivaConsultar,
  postDividaAtivaParcelamentosSimular,
} from '@/http-divida-ativa/divida-ativa-requerimentos/divida-ativa-requerimentos'
import {
  getImoveis,
  getImoveisInscricaoCadastro,
  getImoveisInscricaoConsulta,
} from '@/http-divida-ativa/imoveis/imoveis'
import type { ConsultaFiltroRequest } from '@/http-divida-ativa/models'
import {
  mapApiToDebitos,
  mapApiToImovel,
  mapApiToMensagemErro,
  mapApiToRequerimento,
  mapFazendaToImovel,
  mensagemDaListaDeRequerimentos,
  normalizarConsultaFazenda,
  normalizarListaImoveis,
  normalizarListaRequerimentos,
  parseValorMonetario,
} from '@/lib/divida-ativa-mappers'
import {
  cdaParaApi,
  completarInscricaoImobiliaria,
  somenteDigitos,
  urlPdfDaPrefeitura,
} from '@/lib/divida-ativa-utils'
import { getHealthUnitInfo, getHealthUnitRisk } from '@/lib/health-unit'
import { addSpanEvent, withSpan } from '@/lib/telemetry'
import type {
  ConsultaDebitos,
  ConsultaRequerimentos,
  CriterioDebitos,
  DebitosDividaAtiva,
  ImovelDividaAtiva,
  ResultadoRevisaoPagamento,
  ResultadoSimulacao,
} from '@/types/divida-ativa'

/**
 * Dados de exemplo da dívida ativa no lugar de um erro da API — **só com opt-in**.
 *
 * Antes a troca era automática em dev, e uma consulta que falhava em hom aparecia na tela
 * como débitos "bonitos demais", sem nenhum sinal de erro: era impossível saber se a API
 * respondia. Agora o erro real aparece, e quem precisa navegar o fluxo sem a API liga
 * `DIVIDA_ATIVA_DEV_FIXTURES=true` no `.env`.
 */
async function fixtureDeDesenvolvimento(): Promise<ConsultaDebitos | null> {
  if (
    process.env.NODE_ENV !== 'development' ||
    process.env.DIVIDA_ATIVA_DEV_FIXTURES !== 'true'
  ) {
    return null
  }

  const { DEV_FIXTURE_DEBITOS } = await import(
    '@/lib/divida-ativa-dev-fixtures'
  )
  console.warn(
    '[DAL_DIVIDA_ATIVA] DIVIDA_ATIVA_DEV_FIXTURES ligado — usando fixture de desenvolvimento.'
  )
  return { situacao: 'ok', debitos: mapApiToDebitos(DEV_FIXTURE_DEBITOS) }
}

/** Mensagem de erro da API para o log — o texto do sistema, nunca o número consultado. */
function motivoDoErro(data: unknown): string {
  const erro =
    typeof data === 'object' && data !== null
      ? (data as { error?: unknown }).error
      : undefined
  return typeof erro === 'string' && erro !== '' ? `: ${erro}` : ''
}

// Recommended caching strategy for high traffic (500K+ users/month)
// 30-minute cache provides optimal balance of performance and data freshness
export async function getDalCitizenCpfWallet(cpf: string) {
  return withSpan('dal.getCitizenCpfWallet', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')

    const result = await getCitizenCpfWallet(cpf, {
      cache: 'no-store',
      // next: {
      //   revalidate: 600, // 10 minutes - optimal for high traffic
      //   tags: [`wallet-${cpf}`], // Tag for selective revalidation
      // },
    })

    addSpanEvent('wallet.fetched', {
      'wallet.items_count': Array.isArray(result?.data)
        ? result.data.length
        : 0,
    })

    return result
  })
}

// User info caching (user-specific data)
// 30-minute cache since user info can be updated frequently
export async function getDalCitizenCpf(cpf: string) {
  return withSpan('dal.getCitizenCpf', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)

    const result = await getCitizenCpf(cpf, {
      cache: 'force-cache',
      next: {
        revalidate: 600, // 10 minutes - optimal for high traffic
        tags: [`user-info-${cpf}`], // Tag for selective revalidation
      },
    })

    addSpanEvent('user.info.fetched')

    return result
  })
}

// First login status caching (user-specific data)
// 30-minute cache since first login status can change once per user
export async function getDalCitizenCpfFirstlogin(cpf: string) {
  return withSpan('dal.getCitizenCpfFirstlogin', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)

    const result = await getCitizenCpfFirstlogin(cpf, {
      cache: 'force-cache',
      next: {
        revalidate: 600, // 10 minutes - optimal for high traffic
        tags: [`firstlogin-${cpf}`], // Tag for selective revalidation
      },
    })

    addSpanEvent('user.firstlogin.checked')

    return result
  })
}

// Maintenance requests caching (user-specific data)
// 30-minute cache since maintenance requests can be updated frequently
export async function getDalCitizenCpfMaintenanceRequest(
  cpf: string,
  params?: { page?: number; per_page?: number }
) {
  return withSpan('dal.getCitizenCpfMaintenanceRequest', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)
    if (params?.page) span.setAttribute('pagination.page', params.page)
    if (params?.per_page)
      span.setAttribute('pagination.per_page', params.per_page)

    const result = await getCitizenCpfMaintenanceRequest(cpf, params, {
      cache: 'force-cache',
      next: {
        revalidate: 600, // 10 minutes - optimal for high traffic
        tags: [`maintenance-${cpf}`], // Tag for selective revalidation
      },
    })

    addSpanEvent('maintenance.requests.fetched', {
      'requests.count': Array.isArray(result?.data) ? result.data.length : 0,
    })

    return result
  })
}

// Course enrollment caching (user-specific data)
// 5-minute cache since enrollment status can change frequently
export async function getDalCourseEnrollment(courseId: number, cpf: string) {
  return withSpan('dal.getCourseEnrollment', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('course.id', courseId)
    span.setAttribute('cache.strategy', 'no-store')

    const result = await getApiV1CoursesCourseIdEnrollments(
      courseId,
      {
        search: cpf,
        limit: 1,
      },
      {
        cache: 'no-store',
        // next: {
        //   revalidate: 600, // 10 minutes - optimal for enrollment status changes
        //   tags: [`course-enrollment-${courseId}-${cpf}`], // Tag for selective revalidation
        // },
      }
    )

    addSpanEvent('course.enrollment.checked', {
      'enrollment.found':
        Array.isArray(result?.data) && result.data.length > 0
          ? 'true'
          : 'false',
    })

    return result
  })
}

// Health unit info caching (shared across all users)
// 1 hour cache since health unit info doesn't change frequently
export const getDalHealthUnitInfo = unstable_cache(
  async (cnes: string) => {
    return await getHealthUnitInfo(cnes)
  },
  ['health-unit-info'],
  {
    revalidate: 600, // 10 minutes
    tags: ['health-unit-info'],
  }
)

// Health unit risk caching (shared across all users)
// 5 minutes cache since risk status can change more frequently
export const getDalHealthUnitRisk = unstable_cache(
  async (cnes: string) => {
    return await getHealthUnitRisk(cnes)
  },
  ['health-unit-risk'],
  {
    revalidate: 300, // 5 minutes
    tags: ['health-unit-risk'],
  }
)

// Avatar caching functions

// Available avatars list caching (shared across all users)
// 30-minute cache since avatar list doesn't change frequently
// Using standard Next.js caching instead of unstable_cache to avoid cookie issues
export async function getDalAvatars() {
  return withSpan('dal.getAvatars', async span => {
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)

    const result = await getAvatars(
      { per_page: 100 },
      {
        cache: 'force-cache',
        next: {
          revalidate: 600, // 10 minutes
          tags: ['available-avatars'],
        },
      }
    )

    addSpanEvent('avatars.list.fetched', {
      'avatars.count': Array.isArray(result?.data) ? result.data.length : 0,
    })

    return result
  })
}

// User avatar caching (user-specific data)
// 30-minute cache since user avatar can be updated
export async function getDalCitizenCpfAvatar(cpf: string) {
  return withSpan('dal.getCitizenCpfAvatar', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)

    const result = await getCitizenCpfAvatar(cpf, {
      cache: 'force-cache',
      next: {
        revalidate: 600, // 10 minutes - optimal for user data
        tags: [`user-avatar-${cpf}`], // Tag for selective revalidation
      },
    })

    addSpanEvent('user.avatar.fetched')

    return result
  })
}

// Helper function to revalidate wallet data when needed
export async function revalidateDalCitizenCpfWallet(cpf: string) {
  // This would be called from a Server Action or API route
  // to invalidate cache when data changes
  // Example: after user updates their profile
  revalidateTag(`wallet-${cpf}`, { expire: 0 })
}

// Helper function to revalidate user info when needed
export async function revalidateDalCitizenCpf(cpf: string) {
  // This would be called from a Server Action or API route
  // to invalidate cache when user info changes
  // Example: after user updates their profile
  revalidateTag(`user-info-${cpf}`, { expire: 0 })
}

// Helper function to revalidate maintenance requests when needed
export async function revalidateDalCitizenCpfMaintenanceRequest(cpf: string) {
  // This would be called from a Server Action or API route
  // to invalidate cache when maintenance requests change
  // Example: after user creates a new maintenance request
  revalidateTag(`maintenance-${cpf}`, { expire: 0 })
}

// Helper function to revalidate first login status when needed
export async function revalidateDalCitizenCpfFirstlogin(cpf: string) {
  // This would be called from a Server Action or API route
  // to invalidate cache when first login status changes
  // Example: after user completes onboarding
  revalidateTag(`firstlogin-${cpf}`, { expire: 0 })
}

// Helper function to revalidate course enrollment when needed
export async function revalidateDalCourseEnrollment(
  courseId: number,
  cpf: string
) {
  // This would be called from a Server Action or API route
  // to invalidate cache when enrollment status changes
  // Example: after user cancels or enrolls in a course
  revalidateTag(`course-enrollment-${courseId}-${cpf}`, { expire: 0 })
}
// Helper function to revalidate available avatars when needed
export async function revalidateDalAvatars() {
  // This would be called from a Server Action or API route
  // to invalidate cache when avatar list changes
  // Example: after admin adds/removes avatars
  revalidateTag('available-avatars', { expire: 0 })
}

// Helper function to revalidate user avatar when needed
export async function revalidateDalCitizenCpfAvatar(cpf: string) {
  // This would be called from a Server Action or API route
  // to invalidate cache when user avatar changes
  // Example: after user updates their avatar
  revalidateTag(`user-avatar-${cpf}`, { expire: 0 })
}

// Categories caching (shared across all users)
// 30-minute cache since categories list doesn't change frequently
export async function getDalCategorias(params?: {
  page?: number
  pageSize?: number
  onlyWithCourses?: boolean
  daysTolerance?: number
}) {
  return withSpan('dal.getCategorias', async span => {
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)
    if (params?.page) span.setAttribute('pagination.page', params.page)
    if (params?.pageSize)
      span.setAttribute('pagination.page_size', params.pageSize)
    if (params?.onlyWithCourses !== undefined)
      span.setAttribute(
        'filter.only_with_courses',
        params.onlyWithCourses.toString()
      )
    if (params?.daysTolerance)
      span.setAttribute('filter.days_tolerance', params.daysTolerance)

    const result = await getApiV1Categorias(params, {
      cache: 'force-cache',
      next: {
        revalidate: 600, // 10 minutes - optimal for categories that don't change frequently
        tags: ['course-categories'],
      },
    })

    addSpanEvent('categories.fetched', {
      'categories.count':
        result.status === 200 && Array.isArray(result.data?.data)
          ? result.data.data.length
          : 0,
    })

    return result
  })
}

// Helper function to revalidate categories when needed
export async function revalidateDalCategorias() {
  // This would be called from a Server Action or API route
  // to invalidate cache when categories change
  // Example: after admin adds/removes/updates categories
  revalidateTag('course-categories', { expire: 0 })
}

// Courses search caching (shared across all users, but with different filters)
// 5-minute cache since courses can change frequently
export async function getDalCourses(params?: GetApiPublicCoursesParams) {
  return withSpan('dal.getCourses', async span => {
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 300)
    if (params?.page) span.setAttribute('pagination.page', params.page)
    if (params?.limit) span.setAttribute('pagination.limit', params.limit)
    if (params?.search) span.setAttribute('search.query', params.search)
    if (params?.categoria_id)
      span.setAttribute('filter.categoria_id', params.categoria_id)
    if (params?.modalidade)
      span.setAttribute('filter.modalidade', params.modalidade)

    const result = await getApiPublicCourses(params, {
      cache: 'force-cache',
      next: {
        revalidate: 300, // 5 minutes - optimal for courses that can change frequently
        tags: ['courses'],
      },
    })

    addSpanEvent('courses.fetched', {
      'courses.count':
        result.status === 200 &&
        typeof result.data === 'object' &&
        result.data !== null &&
        'data' in result.data &&
        Array.isArray(
          (result.data as { data: { courses?: unknown[] } }).data?.courses
        )
          ? (result.data as { data: { courses: unknown[] } }).data.courses
              .length
          : 0,
    })

    return result
  })
}

// Helper function to revalidate courses when needed
export async function revalidateDalCourses() {
  // This would be called from a Server Action or API route
  // to invalidate cache when courses change
  // Example: after admin creates/updates/deletes courses
  revalidateTag('courses', { expire: 0 })
}

// Subcategories caching (shared across all users)
// 10-minute cache since subcategories don't change frequently
export async function getDalCategoriesCategorySubcategories(
  category: string,
  params?: GetApiV1CategoriesCategorySubcategoriesParams
) {
  return withSpan('dal.getCategoriesCategorySubcategories', async span => {
    span.setAttribute('category', category)
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)
    if (params?.sort_by) span.setAttribute('sort_by', params.sort_by)
    if (params?.order) span.setAttribute('order', params.order)
    if (params?.include_empty !== undefined)
      span.setAttribute('include_empty', params.include_empty.toString())
    if (params?.include_inactive !== undefined)
      span.setAttribute('include_inactive', params.include_inactive.toString())

    const result = await getApiV1CategoriesCategorySubcategories(
      category,
      params,
      {
        cache: 'force-cache',
        next: {
          revalidate: 600, // 10 minutes - optimal for subcategories that don't change frequently
          tags: [`subcategories-${category}`],
        },
      }
    )

    addSpanEvent('subcategories.fetched', {
      'subcategories.count':
        result.status === 200 && Array.isArray(result.data?.subcategories)
          ? result.data.subcategories.length
          : 0,
    })

    return result
  })
}

// Helper function to revalidate subcategories when needed
export async function revalidateDalCategoriesCategorySubcategories(
  category: string
) {
  // This would be called from a Server Action or API route
  // to invalidate cache when subcategories change
  // Example: after admin adds/removes/updates subcategories
  revalidateTag(`subcategories-${category}`, { expire: 0 })
}

// Services by subcategory caching (shared across all users, but with different pagination)
// 10-minute cache since services can change but not too frequently
export async function getDalSubcategoriesSubcategoryServices(
  subcategory: string,
  params?: GetApiV1SubcategoriesSubcategoryServicesParams
) {
  return withSpan('dal.getSubcategoriesSubcategoryServices', async span => {
    span.setAttribute('subcategory', subcategory)
    span.setAttribute('cache.strategy', 'force-cache')
    span.setAttribute('cache.revalidate', 600)
    if (params?.page) span.setAttribute('pagination.page', params.page)
    if (params?.per_page)
      span.setAttribute('pagination.per_page', params.per_page)
    if (params?.include_inactive !== undefined)
      span.setAttribute('include_inactive', params.include_inactive.toString())
    if (params?.category) span.setAttribute('category', params.category)

    const result = await getApiV1SubcategoriesSubcategoryServices(
      subcategory,
      params,
      {
        cache: 'force-cache',
        next: {
          revalidate: 600, // 10 minutes - optimal for services that can change
          tags: [
            `subcategory-services-${subcategory}${params?.category ? `-${params.category}` : ''}`,
          ],
        },
      }
    )

    addSpanEvent('subcategory.services.fetched', {
      'services.count':
        result.status === 200 && Array.isArray(result.data?.services)
          ? result.data.services.length
          : 0,
    })

    return result
  })
}

// Helper function to revalidate services by subcategory when needed
export async function revalidateDalSubcategoriesSubcategoryServices(
  subcategory: string
) {
  // This would be called from a Server Action or API route
  // to invalidate cache when services change
  // Example: after admin creates/updates/deletes services
  revalidateTag(`subcategory-services-${subcategory}`, { expire: 0 })
}

// ---------------------------------------------------------------------------
// Dívida Ativa
//
// Dado patrimonial do cidadão: `cache: 'no-store'` sempre, sem tag e sem revalidate.
// O `cpf` entra apenas para mascarar o span (LGPD) — a API deriva a identidade do Bearer
// token e nenhum endpoint do módulo recebe CPF por path, query ou body.
// ---------------------------------------------------------------------------

export async function getDalDividaAtivaImoveis(
  cpf: string
): Promise<ImovelDividaAtiva[]> {
  return withSpan('dal.getDividaAtivaImoveis', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')

    const result = await getImoveis({ cache: 'no-store' })

    // `normalizarListaImoveis` em vez de `.map()` direto: a API devolve array cru, mas o
    // spec tipa objeto singular, então o tipo gerado não corresponde à realidade.
    const imoveis =
      result.status === 200
        ? normalizarListaImoveis(result.data).map(mapApiToImovel)
        : []

    addSpanEvent('divida-ativa.imoveis.fetched', {
      'imoveis.count': imoveis.length,
    })

    return imoveis
  })
}

/**
 * Consulta prévia à Fazenda: devolve o endereço de uma inscrição **sem cadastrar nada**.
 *
 * É a fonte de dados da tela "Confirme sua inscrição", e o que fechou a premissa P20.
 * Até 31/08/2026 este endpoint não existia — a única consulta disponível exigia o imóvel
 * já cadastrado, então a tela caía sempre no estado "não encontrado" para imóvel novo. A
 * API ganhou `GET /imoveis/{inscricao}/cadastro`, que consulta o `WSFazenda_Iptu` e não
 * toca no banco local: exatamente a saída A registrada em `docs/divida-ativa.md`, a que
 * preserva as três telas do desenho.
 *
 * Devolve `null` em qualquer resposta que não traga um imóvel — inscrição desconhecida,
 * 400, 401 ou falha do WS da Fazenda (503). A tela tem estado desenhado para "não
 * encontramos essa inscrição"; estourar o error boundary da rota seria pior para o
 * cidadão, que pode simplesmente digitar outro número.
 */
export async function getDalDividaAtivaCadastroFazenda(
  inscricao: string,
  cpf: string
): Promise<ImovelDividaAtiva | null> {
  return withSpan('dal.getDividaAtivaCadastroFazenda', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')

    const result = await getImoveisInscricaoCadastro(
      completarInscricaoImobiliaria(inscricao),
      {
        cache: 'no-store',
      }
    )

    addSpanEvent('divida-ativa.cadastro-fazenda.fetched', {
      'cadastro.status': result.status,
    })

    if (result.status !== 200) return null

    // A resposta pode vir como objeto ou como lista vazia — o contrato diz as duas coisas.
    const fazenda = normalizarConsultaFazenda(result.data)

    return fazenda ? mapFazendaToImovel(fazenda) : null
  })
}

/**
 * Consulta um imóvel **já cadastrado** do cidadão, com as opções do ePortal que vêm junto.
 *
 * ⚠️ **Sem chamador hoje.** Quem alimenta a tela de confirmação é
 * `getDalDividaAtivaCadastroFazenda` acima — este endpoint exige o imóvel já cadastrado
 * (404 se não estiver) e a própria descrição diz que não chama o `WSFazenda_Iptu`.
 *
 * Fica no repositório porque é o único caminho para as `opcoes` do ePortal, de que a Fase 3
 * precisa, no mesmo espírito dos tipos de Fase 3 em `src/types/divida-ativa.ts`: vocabulário
 * já verificado contra a API real, esperando a tela que vai consumi-lo. Atenção ao custo —
 * medimos 16 s de resposta, porque a chamada atravessa o ePortal.
 *
 * Devolve `null` quando a inscrição não está cadastrada, para a tela mostrar um estado em
 * vez de estourar o error boundary da rota.
 */
export async function getDalDividaAtivaConsultaInscricao(
  inscricao: string,
  cpf: string
): Promise<ImovelDividaAtiva | null> {
  return withSpan('dal.getDividaAtivaConsultaInscricao', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')

    // O segundo parâmetro é o `exercicio` da query string, que não usamos aqui.
    const result = await getImoveisInscricaoConsulta(
      completarInscricaoImobiliaria(inscricao),
      undefined,
      { cache: 'no-store' }
    )

    addSpanEvent('divida-ativa.consulta-inscricao.fetched', {
      'consulta.status': result.status,
    })

    if (result.status !== 200 || !result.data?.imovel) return null

    return mapApiToImovel(result.data.imovel)
  })
}

/**
 * Consulta os débitos de dívida ativa de um imóvel: CDAs não parceladas, guias já
 * parceladas e os totais que o legado exibia nos dois datagrids da tela T04.
 *
 * ⚠️ **Exige o imóvel cadastrado em "Meus Imóveis"** — a inscrição vai no path e a API
 * autoriza por imóvel do CPF autenticado, respondendo 404 para inscrição que o cidadão não
 * cadastrou. Quem chega com a carta da PGM na mão e não tem cadastro passa pela consulta
 * avulsa (`POST /divida-ativa/consultar`), que é somente leitura — outra função, outra tela.
 *
 * ⚠️ **Custo.** Esta chamada atravessa o ePortal; medimos 16 s na consulta por inscrição,
 * que percorre o mesmo caminho. A rota precisa de `loading.tsx` com skeleton.
 *
 * Devolve `null` para qualquer resposta que não seja 200 — inscrição não cadastrada (404),
 * 401 ou indisponibilidade do ePortal (503). "Sem débito" **não** é `null`: é uma resposta
 * 200 com listas vazias e uma `mensagem` amigável, e a tela tem estado próprio para isso.
 */
export async function getDalDividaAtivaDebitos(
  inscricao: string,
  cpf: string
): Promise<ConsultaDebitos> {
  return withSpan('dal.getDividaAtivaDebitos', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')

    const result = await getImoveisInscricaoDividaAtiva(
      completarInscricaoImobiliaria(inscricao),
      { cache: 'no-store' }
    )

    addSpanEvent('divida-ativa.debitos.fetched', {
      'debitos.status': result.status,
    })

    if (result.status !== 200) {
      // O span cobre produção, mas o tracing fica desligado em dev — e uma chamada de 16 s
      // que falha em silêncio custa caro para diagnosticar. Só o status: o número consultado
      // é dado financeiro do cidadão e não entra em log.
      console.error(
        `[DAL_DIVIDA_ATIVA] GET /imoveis/{inscricao}/divida-ativa respondeu ${result.status} ` +
          `(inscricao com ${completarInscricaoImobiliaria(inscricao).length} digitos)`
      )

      // Este endpoint exige o imóvel cadastrado, então o 404 dele é do **recurso**: a
      // inscrição não está em Meus Imóveis. É acionável pelo cidadão — cadastrar resolve —
      // ao contrário de qualquer outra falha, em que não há o que ele corrija.
      if (result.status === 404) {
        return { situacao: 'nao-cadastrado' }
      }

      return (await fixtureDeDesenvolvimento()) ?? { situacao: 'indisponivel' }
    }

    const debitos = mapApiToDebitos(result.data)

    addSpanEvent('divida-ativa.debitos.mapped', {
      'debitos.cdas': debitos.cdas.length,
      'debitos.guias': debitos.guiasParceladas.length,
      'debitos.total': debitos.totalDebitos,
    })

    return { situacao: 'ok', debitos }
  })
}

/**
 * Traduz o critério da tela para o corpo que `POST /divida-ativa/consultar` espera.
 *
 * Monta **um campo só**, e não um objeto com três opcionais: a API consulta por critério
 * único (RN-001/RN-002), e `JSON.stringify` omitiria os `undefined` de qualquer forma — mas
 * aí o "único" seria acidente de serialização em vez de garantia. Só dígitos, exceto a CDA,
 * que vai com barras para a API saber onde está o ano (`cdaParaApi`).
 */
function criterioParaFiltro(criterio: CriterioDebitos): ConsultaFiltroRequest {
  const digitos = somenteDigitos(criterio.valor)

  switch (criterio.tipo) {
    case 'inscricao':
      return { numInscricao: completarInscricaoImobiliaria(criterio.valor) }
    case 'cda':
      return { numCda: cdaParaApi(criterio.valor) }
    case 'execucao-fiscal':
      return { numExecucaoFiscal: digitos }
  }
}

/**
 * Consulta avulsa de débitos por inscrição, CDA ou execução fiscal.
 *
 * Complementa `getDalDividaAtivaDebitos`, que só serve o modo inscrição **e** exige o imóvel
 * cadastrado em Meus Imóveis: `GET /imoveis/{inscricao}/divida-ativa` leva a inscrição no
 * path, e não há onde pôr uma CDA ou uma execução fiscal. Este endpoint é somente leitura e
 * atende os três modos da tela de entrada, devolvendo a mesma `DividaAtivaConsultaResponse`
 * — por isso o mesmo mapper e o mesmo tipo de visão.
 *
 * `imovelCadastrado: false` na resposta não é erro: é a via de quem chegou com a carta da
 * PGM na mão e ainda não cadastrou o imóvel. A tela usa esse sinal para oferecer o cadastro,
 * porque requerer parcelamento exige estar cadastrado.
 *
 * ⚠️ **Custo.** Atravessa o ePortal; medimos 16 s em chamada do mesmo caminho. A rota precisa
 * de `loading.tsx` com skeleton.
 *
 * Devolve `null` só quando a API não responde 200. "Sem débito" é 200 com listas vazias e
 * `mensagem` preenchida — estado de tela, não falha.
 */
export async function getDalDividaAtivaConsultaAvulsa(
  criterio: CriterioDebitos,
  cpf: string
): Promise<ConsultaDebitos> {
  return withSpan('dal.getDividaAtivaConsultaAvulsa', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')
    // O critério identifica dado financeiro do cidadão; só o tipo entra no span, nunca o valor.
    span.setAttribute('consulta.criterio', criterio.tipo)

    const result = await postDividaAtivaConsultar(
      criterioParaFiltro(criterio),
      {
        cache: 'no-store',
      }
    )

    addSpanEvent('divida-ativa.consulta-avulsa.fetched', {
      'consulta.status': result.status,
    })

    if (result.status !== 200) {
      const motivo = motivoDoErro(result.data)
      console.error(
        `[DAL_DIVIDA_ATIVA] POST /divida-ativa/consultar respondeu ${result.status}${motivo}`
      )

      // Com a rota em homologação desde 02/10/2026, o 404 é do **recurso**: o DAM não tem
      // dívida para o número informado. O cidadão pode conferir o número; tentar de novo o
      // mesmo número não muda nada.
      if (result.status === 404) {
        return { situacao: 'nao-encontrado' }
      }

      return (await fixtureDeDesenvolvimento()) ?? { situacao: 'indisponivel' }
    }

    const debitos = mapApiToDebitos(result.data)

    addSpanEvent('divida-ativa.consulta-avulsa.mapped', {
      'debitos.cdas': debitos.cdas.length,
      'debitos.guias': debitos.guiasParceladas.length,
      'debitos.imovel-cadastrado': debitos.imovelCadastrado,
    })

    return { situacao: 'ok', debitos }
  })
}

/**
 * Datas de vencimento que o DAM aceita para a primeira parcela.
 *
 * A lista é a mesma para qualquer imóvel e qualquer CDA — o DAM não recebe nenhum dos dois
 * nesta chamada —, por isso a função não leva parâmetro. Devolve `null` quando a API não
 * responde 200, e lista vazia quando o DAM não tem data a oferecer, que a tela trata igual.
 */
export async function getDalDividaAtivaDatasVencimento(): Promise<
  string[] | null
> {
  return withSpan('dal.getDividaAtivaDatasVencimento', async span => {
    span.setAttribute('cache.strategy', 'no-store')

    const result = await getDividaAtivaDatasVencimento(
      { tipo: 'PARCELAMENTO' },
      { cache: 'no-store' }
    )

    addSpanEvent('divida-ativa.datas-vencimento.fetched', {
      'datas.status': result.status,
    })

    if (result.status !== 200) {
      console.error(
        `[DAL_DIVIDA_ATIVA] GET /divida-ativa/datas-vencimento respondeu ${result.status}`
      )
      return null
    }

    return result.data.datas ?? []
  })
}

/**
 * Revisão do pagamento: o que as CDAs escolhidas custam à vista — saldos, descontos e
 * honorários por CDA, os totais e as custas judiciais (GRERJ) por execução fiscal.
 *
 * Sem data: a API simula com a primeira data à vista do DAM, porque a revisão vem antes de o
 * cidadão escolher o vencimento do parcelamento. Não exige imóvel cadastrado.
 *
 * Os totais são os da API, não somas do front — a simulação os devolve já calculados.
 *
 * ⚠️ Atravessa o ePortal (reconsulta das CDAs + simulação): a rota precisa do `loading.tsx`.
 */
export async function getDalDividaAtivaRevisaoPagamento(
  cdas: string[],
  cpf: string
): Promise<ResultadoRevisaoPagamento> {
  return withSpan('dal.getDividaAtivaRevisaoPagamento', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')
    span.setAttribute('revisao.cdas', cdas.length)

    const result = await postDividaAtivaAvistaSimular(
      { cdas },
      { cache: 'no-store' }
    )

    addSpanEvent('divida-ativa.revisao.fetched', {
      'revisao.status': result.status,
    })

    if (result.status !== 200) {
      console.error(
        `[DAL_DIVIDA_ATIVA] POST /divida-ativa/avista/simular respondeu ${result.status}`
      )

      const mensagem = mapApiToMensagemErro(result.data, result.status)
      return mensagem
        ? { situacao: 'recusada', mensagem }
        : { situacao: 'indisponivel' }
    }

    if (result.data.mensagemErro) {
      return { situacao: 'recusada', mensagem: result.data.mensagemErro }
    }

    const itens = (result.data.itens ?? []).flatMap(item =>
      item.cdaId
        ? [
            {
              numeroCda: item.cdaId,
              natureza: item.natureza || null,
              contribuinte: item.contribuinte || null,
              saldoPrincipal: parseValorMonetario(item.saldoPrincipal),
              descontoPrincipal: parseValorMonetario(item.descontoPrincipal),
              honorarios: parseValorMonetario(item.saldoHonorarios),
              descontoHonorarios: parseValorMonetario(item.descontoHonorarios),
            },
          ]
        : []
    )

    const grerjs = (result.data.grerjs ?? []).flatMap(grerj =>
      grerj.numeroExecucaoFiscal
        ? [
            {
              execucaoFiscal: grerj.numeroExecucaoFiscal,
              valor: parseValorMonetario(grerj.valor),
            },
          ]
        : []
    )

    return {
      situacao: 'ok',
      dataVencimento: result.data.dataVencimento || null,
      valorTotal: parseValorMonetario(result.data.valorTotalAvista),
      saldoPrincipalTotal: parseValorMonetario(
        result.data.valorSaldoTotalPrincipal
      ),
      descontoPrincipalTotal: parseValorMonetario(
        result.data.valorTotalDescontoPrincipal
      ),
      honorariosTotal: parseValorMonetario(
        result.data.valorSaldoTotalHonorario
      ),
      descontoHonorariosTotal: parseValorMonetario(
        result.data.valorTotalDescontoHonorario
      ),
      itens,
      grerjs,
    }
  })
}

/**
 * Opções de parcelamento para as CDAs escolhidas, com a primeira parcela vencendo em
 * `dataVencimento`.
 *
 * A data vem **antes** das parcelas porque o DAM calcula as opções a partir dela: juros e
 * descontos mudam com o vencimento, e a API recusa a simulação sem data.
 *
 * Não exige imóvel cadastrado — a simulação é pelas CDAs, que é o que o DAM recebe. Serve
 * quem chegou pela inscrição, pela CDA ou pela execução fiscal.
 *
 * ⚠️ Atravessa o ePortal, como a consulta: a rota precisa do `loading.tsx`.
 */
export async function getDalDividaAtivaSimulacao(
  cdas: string[],
  dataVencimento: string,
  cpf: string
): Promise<ResultadoSimulacao> {
  return withSpan('dal.getDividaAtivaSimulacao', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')
    span.setAttribute('simulacao.cdas', cdas.length)

    const result = await postDividaAtivaParcelamentosSimular(
      { cdas, dataVencimento },
      { cache: 'no-store' }
    )

    addSpanEvent('divida-ativa.simulacao.fetched', {
      'simulacao.status': result.status,
    })

    if (result.status !== 200) {
      console.error(
        `[DAL_DIVIDA_ATIVA] POST /divida-ativa/parcelamentos/simular respondeu ${result.status}`
      )

      const mensagem = mapApiToMensagemErro(result.data, result.status)
      return mensagem
        ? { situacao: 'recusada', mensagem }
        : { situacao: 'indisponivel' }
    }

    // O DAM recusa algumas simulações com 200 e `mensagemErro` (ex.: valor sem parcela
    // possível). É recusa com motivo, não falha de serviço.
    if (result.data.mensagemErro) {
      return { situacao: 'recusada', mensagem: result.data.mensagemErro }
    }

    const opcoes = (result.data.opcoes ?? []).flatMap(opcao =>
      opcao.qtdeParcelas
        ? [
            {
              qtdeParcelas: opcao.qtdeParcelas,
              valor1aParcela: parseValorMonetario(opcao.valor1aParcela),
              valorJuros: parseValorMonetario(opcao.valorJuros),
              valorDescontos: parseValorMonetario(opcao.valorDescontos),
            },
          ]
        : []
    )

    addSpanEvent('divida-ativa.simulacao.mapped', {
      'simulacao.opcoes': opcoes.length,
    })

    return {
      situacao: 'ok',
      valorTotalAvista: parseValorMonetario(result.data.valorTotalAvista),
      valorGrerj: parseValorMonetario(result.data.valorTotalPagarGrerj),
      opcoes,
    }
  })
}

/**
 * Requerimentos de parcelamento do cidadão — a lista do CPF ou um protocolo.
 *
 * Um endpoint para os dois caminhos da tela de acompanhamento: sem `protocolo`, a API
 * lista os requerimentos do CPF do token (o DAM os devolve em ordem de chegada e a API
 * inverte, mais recente primeiro); com `protocolo` — o número **sem o ano** —, busca um
 * requerimento e confere se o CPF do requerente é o do token.
 *
 * ### "Não há" é 200
 *
 * Nos dois caminhos a API responde 200 mesmo sem resultado, com um item que só tem
 * `mensagemErro`: CPF sem requerimentos, protocolo inexistente ou protocolo de outro
 * CPF. É `vazio`, com a mensagem da API para a tela (regra de ouro nº 9: quem explica é
 * a API). O DAM também pode devolver `[]` cru, que é `vazio` sem mensagem.
 *
 * `indisponivel` é o 503 do DAM fora e qualquer outra resposta que não seja 200. O 400
 * carrega a recusa do DAM com texto (`{ error }`) e vale como `vazio` com essa mensagem:
 * tentar de novo o mesmo protocolo não muda nada.
 */
export async function getDalDividaAtivaRequerimentos(
  cpf: string,
  protocolo?: string
): Promise<ConsultaRequerimentos> {
  return withSpan('dal.getDividaAtivaRequerimentos', async span => {
    span.setAttribute('cpf.masked', `***${cpf.slice(-4)}`)
    span.setAttribute('cache.strategy', 'no-store')
    // O protocolo identifica um requerimento do cidadão; só a presença entra no span.
    span.setAttribute('requerimentos.por-protocolo', Boolean(protocolo))

    const result = await getDividaAtivaRequerimentos(
      protocolo ? { protocolo } : undefined,
      { cache: 'no-store' }
    )

    addSpanEvent('divida-ativa.requerimentos.fetched', {
      'requerimentos.status': result.status,
    })

    if (result.status !== 200) {
      const motivo = motivoDoErro(result.data)
      console.error(
        `[DAL_DIVIDA_ATIVA] GET /divida-ativa/requerimentos respondeu ${result.status}${motivo}`
      )

      if (result.status === 400) {
        return {
          situacao: 'vazio',
          mensagem: mapApiToMensagemErro(result.data, result.status),
        }
      }

      return { situacao: 'indisponivel' }
    }

    const lista = normalizarListaRequerimentos(result.data)
    const requerimentos = lista
      .map(mapApiToRequerimento)
      .filter((item): item is NonNullable<typeof item> => item !== null)

    addSpanEvent('divida-ativa.requerimentos.mapped', {
      'requerimentos.total': requerimentos.length,
    })

    if (requerimentos.length === 0) {
      return {
        situacao: 'vazio',
        mensagem: mensagemDaListaDeRequerimentos(lista),
      }
    }

    return { situacao: 'ok', requerimentos }
  })
}

/**
 * URL do comprovante de entrega do requerimento — o PDF que o DAM grava no repositório de
 * relatórios (`.../repositoriorelatorioscertidao/REQUERIMENTO_<uuid>.pdf`).
 *
 * Vem de `GET /divida-ativa/requerimentos/{protocolo}/comprovante`, e não da consulta por
 * protocolo: esta não traz `urlComprovante` (a API só o preenche na resposta do envio). A API
 * confere que o requerimento é do CPF do token antes de pedir o PDF ao DAM.
 *
 * Devolve `null` em qualquer falha — inclusive timeout ou erro de rede, que aqui não sobem: o
 * comprovante é um extra da tela de confirmação e não pode derrubá-la. Só passa URL `https` de
 * host da Prefeitura, porque ela vira `href`.
 *
 * ⚠️ Atravessa o ePortal (consulta do requerimento + geração do PDF): quem renderiza envolve
 * em `<Suspense>`.
 */
export async function getDalDividaAtivaComprovanteRequerimento(
  protocolo: string
): Promise<string | null> {
  return withSpan('dal.getDividaAtivaComprovanteRequerimento', async span => {
    span.setAttribute('cache.strategy', 'no-store')

    try {
      const result = await getDividaAtivaRequerimentosIdComprovante(protocolo, {
        cache: 'no-store',
      })

      addSpanEvent('divida-ativa.comprovante-requerimento.fetched', {
        'comprovante.status': result.status,
      })

      if (result.status !== 200) {
        console.error(
          `[DAL_DIVIDA_ATIVA] GET /divida-ativa/requerimentos/{id}/comprovante respondeu ${result.status}${motivoDoErro(result.data)}`
        )
        return null
      }

      return urlPdfDaPrefeitura(result.data?.url)
    } catch (error) {
      console.error(
        '[DAL_DIVIDA_ATIVA] Falha ao buscar o comprovante do requerimento:',
        error
      )
      return null
    }
  })
}
