import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import { VehicleEditForm } from '../vehicle-edit-form'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('@/app/components/profile-header-wrapper', () => ({
  ProfileHeaderWrapper: () => null,
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-query-error-toast', () => ({
  useCadmicroQueryErrorToast: () => {},
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-catalog', () => ({
  useCadmicroVehicleBrands: () => ({
    data: [],
    isError: false,
    isPending: false,
  }),
  useCadmicroVehicleModels: () => ({
    data: [],
    isError: false,
    isPending: false,
  }),
  useCadmicroVehicleColors: () => ({
    data: [],
    isError: false,
    isPending: false,
  }),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-mutations', () => ({
  useUpdateVehicleMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}))

vi.mock(
  '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/components/file-upload-field',
  () => ({
    FileUploadField: ({ label }: { label: string }) => <div>{label}</div>,
  })
)

const vehicle: VehicleDetail = {
  id: 'veh-1',
  displayName: 'Bike azul',
  vehicleType: 'bicicleta_eletrica',
  registrationNumber: 'RJ-E-000001',
  category: 'proprietaria',
  photoUrl: '',
  owner: { name: 'Dono', cpf: '', phone: '', email: '' },
  brandModel: 'Caloi',
  brandId: 'brand-1',
  brandOther: '',
  modelId: 'model-1',
  modelOther: '',
  color: 'Azul',
  serialNumber: 'SN-1',
  serialNumberDocument: {
    fileName: 'serial.jpg',
    fileSizeLabel: '1 KB',
    fileSizeBytes: 1024,
    url: 'gs://bucket/serial.jpg',
    verified: true,
  },
  invoiceDocument: {
    fileName: 'nf.pdf',
    fileSizeLabel: '1 KB',
    fileSizeBytes: 1024,
    url: 'gs://bucket/nf.pdf',
    verified: true,
  },
  vehiclePhoto: {
    url: 'gs://bucket/bike.jpg',
    fileName: 'bike.jpg',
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

describe('VehicleEditForm serial number info', () => {
  it('abre o bottom sheet ao clicar no ícone, sem tooltip', async () => {
    const user = userEvent.setup()
    renderWithQuery(
      <VehicleEditForm
        vehicle={vehicle}
        ownerInfo={{
          name: 'Dono',
          cpf: '',
          phoneDisplay: '',
          emailDisplay: '',
        }}
      />
    )

    const infoButton = screen.getByRole('button', {
      name: 'Onde encontrar o número de série',
    })

    await user.hover(infoButton)
    expect(
      screen.queryByText(
        'O número de série normalmente fica gravado no quadro ou chassi do equipamento. Pode também constar numa etiqueta do fabricante.'
      )
    ).toBeNull()

    await user.click(infoButton)

    expect(
      screen.getAllByRole('heading', {
        name: 'Onde encontrar o número de série?',
      }).length
    ).toBeGreaterThan(0)
    expect(
      screen.getByText(
        'O número de série normalmente fica gravado no quadro ou chassi do equipamento. Pode também constar numa etiqueta do fabricante.'
      )
    ).toBeInTheDocument()
  })
})
