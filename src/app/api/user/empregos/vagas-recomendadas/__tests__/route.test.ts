import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getVagasParaVoce } from '@/lib/vagas-para-voce.server'
import { GET } from '../route'

vi.mock('@/lib/vagas-para-voce.server', () => ({ getVagasParaVoce: vi.fn() }))

const mockVagas = vi.mocked(getVagasParaVoce)

describe('GET /api/user/empregos/vagas-recomendadas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('devolve os cards das vagas recomendadas', async () => {
    mockVagas.mockResolvedValue([
      {
        id: 'r1',
        slug: 'designer-r1',
        titulo: 'Designer',
        empresaNome: 'Estúdio Carioca',
        badges: [],
      },
    ])

    const response = await GET()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      vagas: [
        {
          id: 'r1',
          slug: 'designer-r1',
          titulo: 'Designer',
          empresaNome: 'Estúdio Carioca',
          badges: [],
        },
      ],
    })
  })

  it('a resposta é por usuário: não pode ir para cache compartilhado', async () => {
    mockVagas.mockResolvedValue([])

    const response = await GET()

    const cacheControl = response.headers.get('Cache-Control') ?? ''
    expect(cacheControl).toContain('private')
    expect(cacheControl).toContain('no-store')
    expect(cacheControl).not.toContain('public')
  })

  it('sem recomendadas (deslogado, sem habilidades, API fora), lista vazia', async () => {
    mockVagas.mockResolvedValue([])

    await expect((await GET()).json()).resolves.toEqual({ vagas: [] })
  })
})
