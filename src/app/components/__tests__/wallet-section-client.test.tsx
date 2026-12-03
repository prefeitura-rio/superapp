import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStatus } from '@/providers/auth-status-provider'
import WalletSectionClient from '../wallet-section-client'

/**
 * Os cartões da carteira são carregados sob demanda (next/dynamic): só quem
 * está logado baixa esse JS. Aqui o que importa é a fiação: logado com dados
 * vê a carteira; deslogado não renderiza nada nem chama a API.
 */

vi.mock('@/providers/auth-status-provider', () => ({
  useAuthStatus: vi.fn(() => ({ isLoggedIn: false, isLoading: false })),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-vehicles', () => ({
  useCadmicroVehicles: () => ({ data: [], isError: false }),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-query-error-toast', () => ({
  useCadmicroQueryErrorToast: () => {},
}))

vi.mock('../wallet-section', () => ({
  default: ({ pets }: { pets?: unknown[] }) => (
    <section data-testid="carteira-mobile">pets: {pets?.length ?? 0}</section>
  ),
}))

vi.mock('../wallet-section-swipe', () => ({
  default: ({ pets }: { pets?: unknown[] }) => (
    <section data-testid="carteira-desktop">pets: {pets?.length ?? 0}</section>
  ),
}))

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ pets: [{ id: 'pet-1' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  )
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  vi.mocked(useAuthStatus).mockReturnValue({
    isLoggedIn: false,
    isLoading: false,
  })
})

describe('WalletSectionClient', () => {
  it('deslogado: não renderiza a carteira nem chama a API', () => {
    const { container } = renderWithQuery(
      <WalletSectionClient isSalesforceEnabled={false} />
    )

    expect(container).toBeEmptyDOMElement()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('logado com dados: carrega os cartões sob demanda e mostra a carteira', async () => {
    vi.mocked(useAuthStatus).mockReturnValue({
      isLoggedIn: true,
      isLoading: false,
    })

    renderWithQuery(<WalletSectionClient isSalesforceEnabled={false} />)

    const carteira = await screen.findByTestId(
      /^carteira-(mobile|desktop)$/,
      {},
      { timeout: 3000 }
    )
    expect(carteira).toHaveTextContent('pets: 1')
    expect(fetchMock).toHaveBeenCalledWith('/api/user/wallet', {
      cache: 'no-store',
    })
  })
})
