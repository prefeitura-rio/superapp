import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  OTHER_BRAND_ID,
  OTHER_MODEL_ID,
} from '@/lib/cadmicro/catalog-constants'
import type {
  VehicleBrandOption,
  VehicleDetail,
  VehicleModelOption,
} from '@/lib/cadmicro/types'
import { VehicleEditForm } from '../vehicle-edit-form'

const mutateAsyncMock = vi.fn()
const pushMock = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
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

const MOCK_BRANDS: VehicleBrandOption[] = [
  { id: 'brand-1', name: 'Caloi' },
  { id: 'brand-2', name: 'AIMA' },
  { id: OTHER_BRAND_ID, name: 'Outro', isOther: true },
]

const MOCK_MODELS_BY_BRAND: Record<string, VehicleModelOption[]> = {
  'brand-1': [
    {
      id: 'model-1',
      brand_id: 'brand-1',
      name: 'E-Vibe City',
      vehicle_type: 'bicicleta_eletrica',
    },
    {
      id: OTHER_MODEL_ID,
      brand_id: 'brand-1',
      name: 'Outro',
      vehicle_type: 'autopropelido',
      isOther: true,
    },
  ],
  'brand-2': [
    {
      id: 'model-2',
      brand_id: 'brand-2',
      name: 'Patinete X1',
      vehicle_type: 'autopropelido',
    },
    {
      id: OTHER_MODEL_ID,
      brand_id: 'brand-2',
      name: 'Outro',
      vehicle_type: 'autopropelido',
      isOther: true,
    },
  ],
}

vi.mock('@/hooks/cadmicro/use-cadmicro-catalog', () => ({
  useCadmicroVehicleBrands: () => ({
    data: MOCK_BRANDS,
    isError: false,
    isPending: false,
  }),
  useCadmicroVehicleModels: (brandId: string | null | undefined) => ({
    data: brandId ? (MOCK_MODELS_BY_BRAND[brandId] ?? []) : [],
    isError: false,
    isPending: false,
  }),
  useCadmicroVehicleColors: () => ({
    data: ['Azul', 'Preto'],
    isError: false,
    isPending: false,
  }),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-mutations', () => ({
  useUpdateVehicleMutation: () => ({
    mutateAsync: mutateAsyncMock,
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
  serialNumber: 'SN-1234',
  serialNumberDocument: {
    fileName: 'serial.jpg',
    fileSizeLabel: '1 KB',
    fileSizeBytes: 1024,
    url: 'https://storage.googleapis.com/bucket/serial.jpg',
    verified: true,
  },
  invoiceDocument: {
    fileName: 'nf.pdf',
    fileSizeLabel: '1 KB',
    fileSizeBytes: 1024,
    url: 'https://storage.googleapis.com/bucket/nf.pdf',
    verified: true,
  },
  vehiclePhoto: {
    url: 'https://storage.googleapis.com/bucket/bike.jpg',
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

function getActionControlByLabel(label: string): HTMLElement {
  const labelEl = screen.getByText(label)
  const container = labelEl.closest('.flex.flex-col.gap-1')
  const control = container?.children[1] as HTMLElement | undefined
  if (!control) {
    throw new Error(`Controle não encontrado para o campo "${label}"`)
  }
  return control
}

describe('VehicleEditForm', () => {
  beforeEach(() => {
    mutateAsyncMock.mockReset()
    pushMock.mockReset()
  })

  it('abre o bottom sheet ao clicar no ícone do número de série, sem tooltip', async () => {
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

  it('reorganiza os campos de catálogo na ordem Marca, Modelo, Tipo, Cor e mantém Tipo desabilitado para item de catálogo', () => {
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

    const labels = [
      screen.getByText('Marca do Equipamento*'),
      screen.getByText('Modelo do Equipamento*'),
      screen.getByText('Tipo de Equipamento*'),
      screen.getByText('Cor predominante*'),
      screen.getByText('Foto do equipamento*'),
    ]

    for (let i = 0; i < labels.length - 1; i++) {
      expect(
        labels[i].compareDocumentPosition(labels[i + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    }

    const typeControl = getActionControlByLabel('Tipo de Equipamento*')
    expect(typeControl).toHaveTextContent('Bicicleta elétrica')
    expect(typeControl).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled()
  })

  it('ao mudar Marca para Outro na edição, auto-seleciona Modelo Outro, exibe Nome da Marca e Nome do Modelo, habilita Tipo e não exibe erros prematuros', async () => {
    const user = userEvent.setup()
    mutateAsyncMock.mockResolvedValue({ success: true })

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

    await user.click(getActionControlByLabel('Marca do Equipamento*'))
    await user.click(screen.getByText('Outro'))

    const modelControl = getActionControlByLabel('Modelo do Equipamento*')
    const typeControl = getActionControlByLabel('Tipo de Equipamento*')

    expect(modelControl).toHaveTextContent('Outro')
    expect(modelControl).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByLabelText('Nome da Marca*')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome do Modelo*')).toBeInTheDocument()
    expect(typeControl).not.toHaveAttribute('aria-disabled')
    expect(typeControl).toHaveAttribute('role', 'button')
    expect(typeControl).toHaveTextContent('Selecionar')

    // Não deve marcar Modelo nem Tipo como inválidos imediatamente
    expect(screen.queryByText('Selecione o modelo')).not.toBeInTheDocument()
    expect(
      screen.queryByText('Selecione o tipo de equipamento')
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Informe a marca do equipamento')
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Informe o modelo do equipamento')
    ).not.toBeInTheDocument()

    // Botão Salvar permanece desabilitado até preencher os campos obrigatórios
    const saveButton = screen.getByRole('button', { name: 'Salvar' })
    expect(saveButton).toBeDisabled()

    await user.type(screen.getByLabelText('Nome da Marca*'), 'Xiaomi')
    await user.type(screen.getByLabelText('Nome do Modelo*'), 'M365 Pro')
    await user.click(typeControl)
    await user.click(screen.getByText('Autopropelido'))

    expect(saveButton).toBeEnabled()
    await user.click(saveButton)

    expect(mutateAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({
        brand_id: null,
        brand_other: 'Xiaomi',
        model_id: null,
        model_other: 'M365 Pro',
        vehicle_type: 'autopropelido',
      })
    )
  })

  it('ao trocar de Outro de volta para marca do catálogo, oculta campos livres, habilita Modelo e desabilita Tipo', async () => {
    const user = userEvent.setup()

    renderWithQuery(
      <VehicleEditForm
        vehicle={{
          ...vehicle,
          brandId: '',
          brandOther: 'Xiaomi',
          modelId: '',
          modelOther: 'M365',
          vehicleType: 'autopropelido',
        }}
        ownerInfo={{
          name: 'Dono',
          cpf: '',
          phoneDisplay: '',
          emailDisplay: '',
        }}
      />
    )

    expect(screen.getByLabelText('Nome da Marca*')).toHaveValue('Xiaomi')
    expect(screen.getByLabelText('Nome do Modelo*')).toHaveValue('M365')
    expect(getActionControlByLabel('Modelo do Equipamento*')).toHaveAttribute(
      'aria-disabled',
      'true'
    )

    await user.click(getActionControlByLabel('Marca do Equipamento*'))
    await user.click(screen.getByText('AIMA'))

    expect(screen.queryByLabelText('Nome da Marca*')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Nome do Modelo*')).not.toBeInTheDocument()

    const modelControl = getActionControlByLabel('Modelo do Equipamento*')
    const typeControl = getActionControlByLabel('Tipo de Equipamento*')

    expect(modelControl).not.toHaveAttribute('aria-disabled')
    expect(modelControl).toHaveAttribute('role', 'button')
    expect(typeControl).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByText('Selecione o modelo')).not.toBeInTheDocument()
  })
})
