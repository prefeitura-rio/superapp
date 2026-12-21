import { zodResolver } from '@hookform/resolvers/zod'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm, useWatch } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import {
  OTHER_BRAND_ID,
  OTHER_MODEL_ID,
} from '@/lib/cadmicro/catalog-constants'
import type {
  VehicleBrandOption,
  VehicleModelOption,
} from '@/lib/cadmicro/types'
import {
  createVehicleFormSchema,
  isStep2SlideValid,
  type VehicleFormData,
} from '../../schema'
import { SerialPhotosFields } from '../serial-photos-fields'

const MOCK_BRANDS: VehicleBrandOption[] = [
  { id: 'brand-1', name: 'AIMA' },
  { id: 'brand-2', name: 'Caloi' },
  { id: OTHER_BRAND_ID, name: 'Outro', isOther: true },
]

const MOCK_MODELS_BY_BRAND: Record<string, VehicleModelOption[]> = {
  'brand-1': [
    {
      id: 'model-1',
      brand_id: 'brand-1',
      name: 'e-Bike Blackout',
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
      name: 'E-Vibe City',
      vehicle_type: 'bicicleta_eletrica',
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

vi.mock('@/hooks/cadmicro/use-cadmicro-query-error-toast', () => ({
  useCadmicroQueryErrorToast: () => {},
}))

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
    data: ['Preto', 'Azul'],
    isError: false,
    isPending: false,
  }),
}))

vi.mock('../file-upload-field', () => ({
  FileUploadField: ({ label }: { label: string }) => <div>{label}</div>,
}))

function TestHarness({ withPhoto = false }: { withPhoto?: boolean }) {
  const form = useForm<VehicleFormData>({
    resolver: zodResolver(createVehicleFormSchema(false)),
    mode: 'onChange',
    defaultValues: {
      display_name: 'Minha bike',
      serial_number: 'SN1234',
      serial_number_photo_url:
        'https://storage.googleapis.com/bucket/serial.png',
      has_invoice: false,
      self_declaration: true,
      owner_phone: '21999999999',
      owner_email: 'teste@example.com',
      color: '',
      brand_id: '',
      brand_other: '',
      model_id: '',
      model_other: '',
      vehicle_type: undefined,
      vehicle_photo_url: withPhoto
        ? 'https://storage.googleapis.com/bucket/vehicle.png'
        : '',
    },
  })

  const values = useWatch({ control: form.control })
  const valid = isStep2SlideValid(values)

  return (
    <>
      <SerialPhotosFields form={form} />
      <output data-testid="step2-valid">{String(valid)}</output>
    </>
  )
}

function renderHarness(withPhoto = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <TestHarness withPhoto={withPhoto} />
    </QueryClientProvider>
  )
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

describe('SerialPhotosFields (criação)', () => {
  it('mantém Modelo e Tipo visualmente desabilitados enquanto Marca não for selecionada', async () => {
    const user = userEvent.setup()
    renderHarness()

    const modelControl = getActionControlByLabel('Modelo do Equipamento*')
    const typeControl = getActionControlByLabel('Tipo de Equipamento*')

    expect(modelControl).toHaveAttribute('aria-disabled', 'true')
    expect(modelControl).toHaveTextContent('Selecione a marca primeiro')
    expect(modelControl).not.toHaveAttribute('role', 'button')

    expect(typeControl).toHaveAttribute('aria-disabled', 'true')
    expect(typeControl).toHaveTextContent('Selecione marca e modelo')
    expect(typeControl).not.toHaveAttribute('role', 'button')

    await user.click(modelControl)
    expect(
      screen.queryByPlaceholderText('Encontre o modelo desejado')
    ).not.toBeInTheDocument()
  })

  it('renderiza campos na ordem Marca, Modelo, Tipo, Cor e Foto', () => {
    renderHarness()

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
  })

  it('habilita Modelo ao selecionar marca do catálogo e auto-seleciona Tipo desabilitado ao escolher modelo', async () => {
    const user = userEvent.setup()
    renderHarness(true)

    await user.click(getActionControlByLabel('Marca do Equipamento*'))
    await user.click(screen.getByText('AIMA'))

    const modelControl = getActionControlByLabel('Modelo do Equipamento*')
    const typeControl = getActionControlByLabel('Tipo de Equipamento*')

    expect(modelControl).not.toHaveAttribute('aria-disabled')
    expect(modelControl).toHaveAttribute('role', 'button')
    expect(typeControl).toHaveAttribute('aria-disabled', 'true')

    await user.click(modelControl)
    await user.click(screen.getByText('e-Bike Blackout'))

    expect(typeControl).toHaveTextContent('Bicicleta elétrica')
    expect(typeControl).toHaveAttribute('aria-disabled', 'true')
    expect(typeControl).not.toHaveAttribute('role', 'button')
  })

  it('suporta fluxo híbrido: marca do catálogo + modelo Outro exibe Nome do Modelo e habilita Tipo', async () => {
    const user = userEvent.setup()
    renderHarness(true)

    await user.click(getActionControlByLabel('Marca do Equipamento*'))
    await user.click(screen.getByText('AIMA'))

    await user.click(getActionControlByLabel('Modelo do Equipamento*'))
    await user.click(screen.getByText('Outro'))

    expect(screen.queryByLabelText('Nome da Marca*')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Nome do Modelo*')).toBeInTheDocument()

    const typeControl = getActionControlByLabel('Tipo de Equipamento*')
    expect(typeControl).not.toHaveAttribute('aria-disabled')
    expect(typeControl).toHaveAttribute('role', 'button')
    expect(typeControl).toHaveTextContent('Selecionar')

    expect(
      screen.queryByText('Informe o modelo do equipamento')
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Selecione o tipo de equipamento')
    ).not.toBeInTheDocument()
  })

  it('ao selecionar Marca = Outro, auto-seleciona Modelo = Outro, exibe Nome da Marca e Nome do Modelo e habilita Tipo sem erros prematuros', async () => {
    const user = userEvent.setup()
    renderHarness(true)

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

    // Sem erros prematuros nos campos recém-abertos/autodeclaráveis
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

    // Passo 2 só fica válido após preencher Marca, Modelo, Tipo e Cor
    expect(screen.getByTestId('step2-valid')).toHaveTextContent('false')

    await user.type(screen.getByLabelText('Nome da Marca*'), 'Xiaomi')
    await user.type(screen.getByLabelText('Nome do Modelo*'), 'M365 Pro')
    await user.click(typeControl)
    await user.click(screen.getByText('Autopropelido'))
    await user.click(getActionControlByLabel('Cor predominante*'))
    await user.click(screen.getByText('Preto'))

    expect(screen.getByTestId('step2-valid')).toHaveTextContent('true')
  })
})
