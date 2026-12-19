import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import { VehicleCardPhotoGallery } from '../vehicle-card-photo-gallery'

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}))

const vehicle: VehicleDetail = {
  id: 'veh-1',
  displayName: 'Bike azul',
  vehicleType: 'bicicleta_eletrica',
  registrationNumber: 'RJ-E-000001',
  serialNumber: 'SN-123',
  category: 'proprietaria',
  photoUrl: 'https://example.com/vehicle.jpg',
  owner: { name: 'Dono', cpf: '', phone: '', email: '' },
  brandModel: 'Caloi',
  brandId: '',
  brandOther: '',
  modelId: '',
  modelOther: '',
  color: 'Azul',
  serialNumberDocument: {
    fileName: 'serial.jpg',
    fileSizeLabel: '1 KB',
    fileSizeBytes: 1024,
    url: 'https://example.com/serial.jpg',
    verified: true,
  },
  invoiceDocument: {
    fileName: '',
    fileSizeLabel: '',
    fileSizeBytes: 0,
    url: '',
    verified: true,
  },
  vehiclePhoto: {
    url: 'https://example.com/vehicle.jpg',
    fileName: 'vehicle.jpg',
    fileSizeBytes: 1024,
  },
  authorizedConductors: [],
}

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('VehicleCardPhotoGallery', () => {
  it('não aninha button dentro de button', () => {
    const { container } = renderWithQuery(
      <VehicleCardPhotoGallery vehicle={vehicle} />
    )

    expect(
      screen.getByRole('button', { name: 'Ver fotos do veículo' })
    ).toBeInTheDocument()

    for (const button of container.querySelectorAll('button')) {
      expect(button.parentElement?.closest('button')).toBeNull()
    }
  })

  it('abre o sheet do número de série sem depender da galeria', async () => {
    const user = userEvent.setup()
    renderWithQuery(<VehicleCardPhotoGallery vehicle={vehicle} />)

    await user.click(screen.getByRole('button', { name: /Nº de Série/ }))

    expect(screen.getAllByText('Número de Série').length).toBeGreaterThan(0)
    expect(screen.getAllByText('SN-123').length).toBeGreaterThan(1)
  })
})
