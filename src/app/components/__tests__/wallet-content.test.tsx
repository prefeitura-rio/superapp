import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WalletVehicle } from '@/lib/cadmicro/types'
import { WalletContent } from '../wallet-content'

const vehiclesState = vi.hoisted(() => ({
  data: [] as WalletVehicle[],
}))

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('mobilidade=true'),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-vehicles', () => ({
  useCadmicroVehicles: () => ({
    data: vehiclesState.data,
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

vi.mock('@/hooks/cadmicro/use-cadmicro-signed-url', () => ({
  useCadmicroSignedUrl: () => ({ url: null }),
  useInvalidateCadmicroSignedUrl: () => () => {},
}))

function vehicle(id: string, displayName: string): WalletVehicle {
  return {
    id,
    displayName,
    vehicleType: 'bicicleta_eletrica',
    registrationNumber: `RJ-E-${id}`,
    serialNumber: `SN-${id}`,
    category: 'proprietaria',
    photoUrl: '',
  }
}

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('WalletContent — aba Veículos', () => {
  beforeEach(() => {
    vehiclesState.data = []
  })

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

  it('usa grid de 1 coluna abaixo de 896px e 2 colunas no desktop', () => {
    vehiclesState.data = [vehicle('1', 'Bike azul')]

    renderWithQuery(<WalletContent pets={[]} isSalesforceEnabled={false} />)

    const grid = screen.getByRole('link', { name: /Bike azul/ }).parentElement
    expect(grid).toHaveClass('grid', 'grid-cols-1', 'min-[896px]:grid-cols-2')
    expect(grid?.children).toHaveLength(1)
    expect(screen.getByText('Bike azul')).toHaveClass('line-clamp-2')
  })

  it('com dois cartões, cada um ocupa uma coluna do grid', () => {
    vehiclesState.data = [vehicle('1', 'Bike azul'), vehicle('2', 'Patinete')]

    renderWithQuery(<WalletContent pets={[]} isSalesforceEnabled={false} />)

    const grid = screen.getByRole('link', { name: /Bike azul/ }).parentElement
    expect(grid).toHaveClass('min-[896px]:grid-cols-2')
    expect(grid?.children).toHaveLength(2)
  })
})
