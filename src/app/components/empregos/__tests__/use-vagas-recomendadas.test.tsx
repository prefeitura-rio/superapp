import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthHeader } from '@/providers/auth-header-provider'
import { useVagasRecomendadas } from '../use-vagas-recomendadas'

vi.mock('@/providers/auth-header-provider', () => ({ useAuthHeader: vi.fn() }))

const mockAuth = vi.mocked(useAuthHeader)

const card = {
  id: 'r1',
  slug: 'designer-r1',
  titulo: 'Designer',
  empresaNome: 'Estúdio Carioca',
  badges: [],
}

function logado(isLoggedIn: boolean) {
  mockAuth.mockReturnValue({
    data: { isLoggedIn },
    isLoading: false,
    refetch: async () => {},
  } as unknown as ReturnType<typeof useAuthHeader>)
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('useVagasRecomendadas', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('logado: busca na rota privada, sem cache, e devolve os cards', async () => {
    logado(true)
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ vagas: [card] }), { status: 200 })
    )

    const { result } = renderHook(() => useVagasRecomendadas(), { wrapper })

    await waitFor(() => expect(result.current).toEqual([card]))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/user/empregos/vagas-recomendadas',
      { cache: 'no-store' }
    )
  })

  it('deslogado: não busca e devolve lista vazia', async () => {
    logado(false)

    const { result } = renderHook(() => useVagasRecomendadas(), { wrapper })

    expect(result.current).toEqual([])
    await new Promise(r => setTimeout(r, 20))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rota com erro: lista vazia, a seção some sem quebrar a página', async () => {
    logado(true)
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }))

    const { result } = renderHook(() => useVagasRecomendadas(), { wrapper })

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 20))
    expect(result.current).toEqual([])
  })
})
