import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'
import EmpregosPage from '../page'

vi.mock('@/app/components/empregos/empregos-page-client', () => ({
  EmpregosPageClient: () => null,
}))

const RECOMENDADAS = `${TEST_ENV.COURSES_BASE_API_URL}/api/v1/empregabilidade/vagas/recomendadas`
const PUBLICAS = `${TEST_ENV.COURSES_BASE_API_URL}/api/public/empregabilidade/vagas`

/**
 * Sem login, o HTML de /servicos/trabalho sai com `Cache-Control: public` e o
 * Cloud CDN, cuja chave não inclui cookies, entrega essa cópia também a quem
 * está logado. Nada que dependa do usuário pode ir nesse HTML: renderizada no
 * servidor, a seção "Vagas com o seu perfil" sumia ao recarregar a página.
 */
describe('/servicos/trabalho — HTML que pode ir para o cache público', () => {
  let recomendadasPedidas: number

  beforeEach(() => {
    recomendadasPedidas = 0
    vi.stubEnv('FEATURE_RECOMENDACAO_VAGA', 'true')
    server.use(
      http.get(RECOMENDADAS, () => {
        recomendadasPedidas += 1
        return HttpResponse.json({ data: [], curriculo_sem_habilidades: false })
      }),
      http.get(PUBLICAS, () => HttpResponse.json({ data: [] }))
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('logado e com a flag ligada, a página não busca as vagas recomendadas', async () => {
    // O setup dos testes simula o cookie de login.
    await EmpregosPage()

    expect(recomendadasPedidas).toBe(0)
  })
})
