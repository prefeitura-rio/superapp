import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { VehicleCard } from '@/app/components/wallet-cards/vehicle-card'
import type { WalletVehicle } from '@/lib/cadmicro/types'

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-signed-url', () => ({
  useCadmicroSignedUrl: () => ({ url: null }),
  useInvalidateCadmicroSignedUrl: () => () => {},
}))

const vehicle: WalletVehicle = {
  id: 'v1',
  displayName: 'Bike azul',
  vehicleType: 'bicicleta_eletrica',
  registrationNumber: 'RJ-E-000001',
  serialNumber: 'SN-REAL-99',
  category: 'proprietaria',
  photoUrl: '',
}

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('VehicleCard', () => {
  it('exibe o número de série, não o registration_number', () => {
    renderWithQuery(<VehicleCard vehicle={vehicle} />)

    expect(screen.getByText('SN-REAL-99')).toBeInTheDocument()
    expect(screen.queryByText('RJ-E-000001')).toBeNull()
  })

  it('abre o número de série completo no sheet', async () => {
    const user = userEvent.setup()
    renderWithQuery(<VehicleCard vehicle={vehicle} />)

    await user.click(screen.getByRole('button', { name: /Nº de Série/ }))

    expect(screen.getAllByText('SN-REAL-99').length).toBeGreaterThan(1)
    expect(screen.queryByText('RJ-E-000001')).toBeNull()
  })

  it('não usa o registration_number quando o serial está ausente', () => {
    renderWithQuery(
      <VehicleCard vehicle={{ ...vehicle, serialNumber: undefined }} />
    )

    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.queryByText('RJ-E-000001')).toBeNull()
  })

  it('mostra o rótulo do convite quando o serial ainda não está disponível', () => {
    renderWithQuery(
      <VehicleCard
        vehicle={{ ...vehicle, serialNumber: '', category: 'condutor' }}
        emptySerialLabel="Após aceitar"
      />
    )

    expect(screen.getByText('Após aceitar')).toBeInTheDocument()
    expect(screen.queryByText('—')).toBeNull()
  })
})
