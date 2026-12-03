import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAuthStatus } from '@/providers/auth-status-provider'
import { PendingInviteSection } from '../pending-invite-section'

/**
 * O accordion de convites (drawer, confete, accordion do Radix) é carregado
 * sob demanda: só quem está logado com o Cadmicro ligado baixa esse JS.
 */

vi.mock('@/providers/auth-status-provider', () => ({
  useAuthStatus: vi.fn(() => ({ isLoggedIn: false, isLoading: false })),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-invitations', () => ({
  useCadmicroInvitations: () => ({
    data: [{ id: 'convite-1' }],
    isError: false,
  }),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-query-error-toast', () => ({
  useCadmicroQueryErrorToast: () => {},
}))

vi.mock('@/app/components/cadmicro/pending-invite-accordion', () => ({
  PendingInviteAccordion: ({ invitations }: { invitations: unknown[] }) => (
    <div data-testid="convites-pendentes">{invitations.length} convite(s)</div>
  ),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.mocked(useAuthStatus).mockReturnValue({
    isLoggedIn: false,
    isLoading: false,
  })
})

describe('PendingInviteSection', () => {
  it('deslogado: não renderiza nada', () => {
    const { container } = render(<PendingInviteSection />)

    expect(container).toBeEmptyDOMElement()
  })

  it('logado com o Cadmicro ligado: carrega o accordion sob demanda com os convites', async () => {
    vi.mocked(useAuthStatus).mockReturnValue({
      isLoggedIn: true,
      isLoading: false,
    })

    render(<PendingInviteSection />)

    expect(
      await screen.findByTestId('convites-pendentes', {}, { timeout: 3000 })
    ).toHaveTextContent('1 convite(s)')
  })

  it('com o Cadmicro desligado: não renderiza nada mesmo logado', () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_FLAG', 'cursos,empregos')
    vi.mocked(useAuthStatus).mockReturnValue({
      isLoggedIn: true,
      isLoading: false,
    })

    const { container } = render(<PendingInviteSection />)

    expect(container).toBeEmptyDOMElement()
  })
})
