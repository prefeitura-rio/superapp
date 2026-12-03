import { act, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ModelsPrefRioService } from '@/http-busca-search/models/modelsPrefRioService'
import { PREVIEW_DATA_TYPE } from '@/lib/carta-servicos/preview-protocol'
import type { ServicePreviewResponse } from '@/lib/carta-servicos/preview-service'
import { PreviewClient } from '../preview-client'

/**
 * O preview do backoffice mostra o serviço com o mesmo cabeçalho da página publicada
 * (título de 24px e a data logo abaixo), e nunca a avaliação "Este conteúdo foi útil?".
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/servicos/preview',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))
vi.mock('@/providers/auth-status-provider', () => ({
  AuthStatusProvider: ({ children }: { children: ReactNode }) => children,
  useAuthStatus: () => ({ isLoggedIn: false, isLoading: false }),
}))

const ORIGIN = 'https://salesforce.example.com'
const NONCE = '00000000-0000-4000-8000-000000000000'
// 05/10/2026 ao meio-dia UTC: mesma data em qualquer fuso do Brasil.
const LAST_UPDATE = Date.parse('2026-10-05T15:00:00.000Z') / 1000

const service: ModelsPrefRioService = {
  autor: '',
  custo_servico: 'Gratuito',
  descricao_completa: '<p>Descrição sintética.</p>',
  nome_servico: 'Serviço sintético',
  orgao_gestor: ['Órgão Exemplo'],
  resultado_solicitacao: 'Resultado sintético.',
  resumo: 'Resumo sintético.',
  tema_geral: 'animais',
  tempo_atendimento: '5 dias',
  last_update: LAST_UPDATE,
  legislacao_relacionada: ['Lei sintética nº 1'],
}

describe('preview — o client monta o serviço', () => {
  afterEach(() => {
    window.location.hash = ''
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** Simula a Salesforce: abre com o nonce, manda o payload e o servidor devolve o serviço. */
  async function renderPreview() {
    vi.stubGlobal('opener', { postMessage: vi.fn() })
    const preview: ServicePreviewResponse = {
      service,
      orgaoGestorName: 'Órgão Exemplo',
      categorySlug: 'animais',
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify(preview), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
      )
    )
    window.location.hash = `#${NONCE}`

    const view = render(<PreviewClient allowedOrigins={[ORIGIN]} />)

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: ORIGIN,
          data: {
            type: PREVIEW_DATA_TYPE,
            nonce: NONCE,
            payload: { id: 'svc-1' },
          },
        })
      )
    })

    const title = await screen.findByRole('heading', {
      level: 1,
      name: 'Serviço sintético',
    })
    return { ...view, title }
  }

  it('título de 24px e a data logo abaixo, em primary', async () => {
    const { title } = await renderPreview()

    expect(title).toHaveClass('text-2xl')
    const date = screen.getByText(/Última atualização: 05\/10\/2026/)
    expect(date).toBeInTheDocument()
    expect(date).toHaveClass('text-xs', 'text-foreground-light')
    expect(screen.getAllByText(/Última atualização/)).toHaveLength(1)
  })

  it('a avaliação fica fora do preview, mesmo com as flags ligadas', async () => {
    vi.stubEnv('FEATURE_SALESFORCE', 'true')
    vi.stubEnv('FEATURE_AVALIACAO_SERVICO', 'true')

    await renderPreview()

    expect(
      screen.queryByRole('heading', { name: 'Este conteúdo foi útil?' })
    ).not.toBeInTheDocument()
  })
})
