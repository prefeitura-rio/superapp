import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { WalletContent } from '../wallet-content'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('mobilidade=true'),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-vehicles', () => ({
  useCadmicroVehicles: () => ({
    data: [],
    isLoading: false,
    isError: false,
  }),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-invitations', () => ({
  useCadmicroInvitations: () => ({ data: [], isError: false }),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-query-error-toast', () => ({
  useCadmicroQueryErrorToast: () => {},
}))

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('WalletContent — aba Veículos', () => {
  it('exibe o título CadMicro e o subtítulo do cadastro', () => {
    renderWithQuery(<WalletContent pets={[]} isSalesforceEnabled={false} />)

    expect(
      screen.getByRole('heading', { name: 'CadMicro' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('Cadastro de Microequipamentos Eletrificados')
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Documentos' })).toBeNull()
  })
})
