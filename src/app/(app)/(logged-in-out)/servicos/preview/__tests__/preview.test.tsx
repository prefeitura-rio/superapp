import type { ModelsPrefRioService } from '@/http-busca-search/models/modelsPrefRioService'
import { PREVIEW_DATA_TYPE } from '@/lib/carta-servicos/preview-protocol'
import type { ServicePreviewResponse } from '@/lib/carta-servicos/preview-service'
import { act, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ServicePreviewPage from '../page'
import { PreviewClient } from '../preview-client'

/**
 * O preview do backoffice mostra o serviço com o mesmo layout da página publicada:
 * com `FEATURE_AVALIACAO_SERVICO` (e `FEATURE_SALESFORCE`), o cabeçalho novo (título
 * de 24px e a data logo abaixo); desligada, o layout anterior. A avaliação nunca
 * aparece no preview.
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

describe('preview — a página lê a flag no servidor', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  function renderedProps() {
    return ServicePreviewPage().props as {
      allowedOrigins: string[]
      isServiceUpdateEnabled: boolean
    }
  }

  it('com FEATURE_SALESFORCE e FEATURE_AVALIACAO_SERVICO, repassa o layout novo', () => {
    vi.stubEnv('FEATURE_SALESFORCE', 'true')
    vi.stubEnv('FEATURE_AVALIACAO_SERVICO', 'true')

    expect(renderedProps().isServiceUpdateEnabled).toBe(true)
  })

  it('sem FEATURE_AVALIACAO_SERVICO, repassa o layout anterior', () => {
    vi.stubEnv('FEATURE_SALESFORCE', 'true')
    vi.stubEnv('FEATURE_AVALIACAO_SERVICO', 'false')

    expect(renderedProps().isServiceUpdateEnabled).toBe(false)
  })

  it('sem FEATURE_SALESFORCE (produção hoje), repassa o layout anterior', () => {
    vi.stubEnv('FEATURE_SALESFORCE', 'false')
    vi.stubEnv('FEATURE_AVALIACAO_SERVICO', 'true')

    expect(renderedProps().isServiceUpdateEnabled).toBe(false)
  })

  it('continua repassando as origens da Salesforce', () => {
    vi.stubEnv('SALESFORCE_PREVIEW_ORIGINS', ORIGIN)

    expect(renderedProps().allowedOrigins).toEqual([ORIGIN])
  })
})

describe('preview — o client monta o serviço com o layout recebido', () => {
  afterEach(() => {
    window.location.hash = ''
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** Simula a Salesforce: abre com o nonce, manda o payload e o servidor devolve o serviço. */
  async function renderPreview(isServiceUpdateEnabled?: boolean) {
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

    const view = render(
      <PreviewClient
        allowedOrigins={[ORIGIN]}
        {...(isServiceUpdateEnabled === undefined
          ? {}
          : { isServiceUpdateEnabled })}
      />
    )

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

  it('com a flag ligada: título de 24px e a data logo abaixo, em primary', async () => {
    const { title } = await renderPreview(true)

    expect(title).toHaveClass('text-2xl')
    expect(title.nextElementSibling).toHaveTextContent(
      /^Última atualização: 05\/10\/2026$/
    )
    expect(title.nextElementSibling).toHaveClass('text-primary')
    expect(screen.getAllByText(/Última atualização/)).toHaveLength(1)
  })

  it('com a flag ligada, a avaliação continua fora do preview', async () => {
    await renderPreview(true)

    expect(
      screen.queryByRole('heading', { name: 'Este conteúdo foi útil?' })
    ).not.toBeInTheDocument()
  })

  it('com a flag desligada: título de 36px e a data no fim, com o relógio', async () => {
    const { title, container } = await renderPreview(false)

    expect(title).toHaveClass('text-4xl')
    expect(title.nextElementSibling).not.toHaveTextContent(/Última atualização/)
    const main = container.querySelector('main') as HTMLElement
    await waitFor(() =>
      expect(main.lastElementChild).toHaveTextContent(
        /^Última atualização: 05\/10\/2026$/
      )
    )
    expect(main.lastElementChild?.querySelector('svg')).not.toBeNull()
  })

  it('sem a prop, assume o layout anterior', async () => {
    const { title } = await renderPreview()

    expect(title).toHaveClass('text-4xl')
  })
})
