import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OnboardingWrapperClient } from '../onboarding-wrapper-client'

/**
 * O onboarding (carrossel com Swiper) é carregado sob demanda: só aparece no
 * primeiro login. Nos demais casos a página segue normal.
 */

vi.mock('@/actions/first-login', () => ({
  setFirstLoginFalse: vi.fn(),
}))

vi.mock('../on-boarding', () => ({
  default: ({ userInfo }: { userInfo: { name: string } }) => (
    <div data-testid="onboarding">Bem-vindo, {userInfo.name}</div>
  ),
}))

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

function stubOnboardingStatus(body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    )
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('OnboardingWrapperClient', () => {
  it('primeiro login: carrega o onboarding sob demanda no lugar da página', async () => {
    stubOnboardingStatus({
      firstLogin: true,
      userInfo: { cpf: '00000000000', name: 'Maria' },
    })

    renderWithQuery(
      <OnboardingWrapperClient>
        <p>conteúdo da página</p>
      </OnboardingWrapperClient>
    )

    expect(
      await screen.findByTestId('onboarding', {}, { timeout: 3000 })
    ).toHaveTextContent('Bem-vindo, Maria')
    expect(screen.queryByText('conteúdo da página')).not.toBeInTheDocument()
  })

  it('sem primeiro login: mostra a página e não carrega o onboarding', async () => {
    stubOnboardingStatus({ firstLogin: false, userInfo: null })

    renderWithQuery(
      <OnboardingWrapperClient>
        <p>conteúdo da página</p>
      </OnboardingWrapperClient>
    )

    expect(await screen.findByText('conteúdo da página')).toBeInTheDocument()
    expect(screen.queryByTestId('onboarding')).not.toBeInTheDocument()
  })
})
