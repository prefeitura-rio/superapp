import { HttpResponse, http } from 'msw'
import { cookies } from 'next/headers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getVagasParaVoce,
  LIMITE_VAGAS_PARA_VOCE,
} from '@/lib/vagas-para-voce.server'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

const RECOMENDADAS = `${TEST_ENV.COURSES_BASE_API_URL}/api/v1/empregabilidade/vagas/recomendadas`

// Vaga pública sintética, no formato que o Go API devolve em `data`.
function vaga(id: string, titulo: string, compatibilidade: number) {
  return {
    id,
    slug: `${titulo.toLowerCase().replace(/\s+/g, '-')}-${id.slice(0, 6)}`,
    titulo,
    status: 'publicado_ativo',
    bairro: 'Centro',
    regime_contratacao: { descricao: 'CLT' },
    contratante: { cnpj: '11222333000181', nome_fantasia: 'ESTÚDIO CARIOCA' },
    created_at: '2026-12-05T09:00:00Z',
    compatibilidade,
  }
}

describe('getVagasParaVoce', () => {
  let pedidos: Request[]

  beforeEach(() => {
    pedidos = []
    vi.stubEnv('FEATURE_RECOMENDACAO_VAGA', 'true')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  function responde(status: number, corpo: unknown) {
    server.use(
      http.get(RECOMENDADAS, ({ request }) => {
        pedidos.push(request)
        return HttpResponse.json(corpo as Record<string, unknown>, { status })
      })
    )
  }

  it('FEATURE_RECOMENDACAO_VAGA desligada: não chama a API e devolve lista vazia', async () => {
    vi.stubEnv('FEATURE_RECOMENDACAO_VAGA', undefined)
    responde(200, {
      data: [vaga('a', 'Não deveria vir', 100)],
      curriculo_sem_habilidades: false,
    })

    await expect(getVagasParaVoce()).resolves.toEqual([])
    expect(pedidos).toHaveLength(0)
  })

  it('logado: devolve os cards na ordem da API, com o token e o limite da seção', async () => {
    responde(200, {
      data: [
        vaga(
          '2ccdb050-3408-4f0f-ae20-c904d8cbb667',
          'Designer de interface',
          100
        ),
        vaga('3a8ea1ab-a67d-48d3-8ef1-5f3414285454', 'Designer gráfico', 75),
      ],
      curriculo_sem_habilidades: false,
    })

    const vagas = await getVagasParaVoce()

    expect(vagas.map(v => v.titulo)).toEqual([
      'Designer de interface',
      'Designer gráfico',
    ])
    expect(vagas[0]).toMatchObject({
      id: '2ccdb050-3408-4f0f-ae20-c904d8cbb667',
      slug: 'designer-de-interface-2ccdb0',
      empresaNome: 'Estúdio Carioca',
    })
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0].headers.get('authorization')).toBe(
      'Bearer mock-access-token'
    )
    expect(new URL(pedidos[0].url).searchParams.get('limite')).toBe(
      String(LIMITE_VAGAS_PARA_VOCE)
    )
  })

  it('o percentual de compatibilidade não vai para o card', async () => {
    responde(200, {
      data: [vaga('2ccdb050-3408-4f0f-ae20-c904d8cbb667', 'Designer', 100)],
      curriculo_sem_habilidades: false,
    })

    const [card] = await getVagasParaVoce()

    expect(card).not.toHaveProperty('compatibilidade')
    expect(JSON.stringify(card)).not.toContain('100')
  })

  it('deslogado: não chama a API e devolve lista vazia', async () => {
    vi.mocked(cookies).mockImplementationOnce(
      () => ({ get: () => undefined }) as unknown as ReturnType<typeof cookies>
    )
    responde(200, { data: [vaga('a', 'Não deveria vir', 100)] })

    await expect(getVagasParaVoce()).resolves.toEqual([])
    expect(pedidos).toHaveLength(0)
  })

  it('currículo sem habilidades: lista vazia', async () => {
    responde(200, { data: [], curriculo_sem_habilidades: true })

    await expect(getVagasParaVoce()).resolves.toEqual([])
  })

  it('nenhuma vaga compatível: lista vazia', async () => {
    responde(200, { data: [], curriculo_sem_habilidades: false })

    await expect(getVagasParaVoce()).resolves.toEqual([])
  })

  it.each([
    [401, { error: 'Token de autenticação inválido ou expirado' }],
    [500, { error: 'erro interno' }],
    [503, { error: 'Serviço indisponível' }],
  ])(
    'a API responde %i: lista vazia, sem quebrar a página',
    async (status, corpo) => {
      responde(status, corpo)

      await expect(getVagasParaVoce()).resolves.toEqual([])
    }
  )

  it('falha de rede: lista vazia e registra o erro', async () => {
    server.use(http.get(RECOMENDADAS, () => HttpResponse.error()))

    await expect(getVagasParaVoce()).resolves.toEqual([])
    expect(console.error).toHaveBeenCalledWith(
      'Erro ao buscar as vagas recomendadas:',
      expect.anything()
    )
  })
})
