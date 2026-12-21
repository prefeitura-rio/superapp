import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import { LeaveVehicleDrawer } from '../leave-vehicle-drawer'
import { VehicleActionTiles } from '../vehicle-action-tiles'
import { VehicleDetailPage } from '../vehicle-detail-page'

const mutateAsync = vi.fn()
const routerPush = vi.fn()
const routerReplace = vi.fn()
const toastSuccess = vi.fn()
const toastError = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush, replace: routerReplace }),
}))

vi.mock('react-hot-toast', () => ({
  default: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}))

vi.mock('@/app/components/profile-header-wrapper', () => ({
  ProfileHeaderWrapper: () => null,
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-vehicle', () => ({
  useCadmicroVehicle: (
    _vehicleId: string,
    options?: { initialData?: VehicleDetail }
  ) => ({
    data: options?.initialData,
    isError: false,
    isFetchedAfterMount: false,
  }),
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-query-error-toast', () => ({
  useCadmicroQueryErrorToast: () => {},
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-mutations', () => ({
  useDeleteOrLeaveVehicleMutation: () => ({
    mutateAsync,
    isPending: false,
  }),
}))

vi.mock('../vehicle-card-photo-gallery', () => ({
  VehicleCardPhotoGallery: () => <div>card</div>,
}))

vi.mock('../vehicle-detail-accordion', () => ({
  VehicleDetailAccordion: () => null,
}))

function vehicleDetail(category: VehicleDetail['category']): VehicleDetail {
  return {
    id: 'veh-1',
    displayName: 'Bike azul',
    vehicleType: 'bicicleta_eletrica',
    registrationNumber: 'RJ-E-000001',
    category,
    photoUrl: '',
    conductorId: category === 'condutor' ? 'link-1' : undefined,
    owner: { name: 'Dono', cpf: '', phone: '', email: '' },
    brandModel: 'Caloi',
    brandId: '',
    brandOther: '',
    modelId: '',
    modelOther: '',
    color: 'Azul',
    serialNumber: 'SN-1',
    serialNumberDocument: {
      fileName: 'serial.jpg',
      fileSizeLabel: '1 KB',
      fileSizeBytes: 1024,
      url: '',
      verified: true,
    },
    invoiceDocument: {
      fileName: '',
      fileSizeLabel: '',
      fileSizeBytes: 0,
      url: '',
      verified: true,
    },
    vehiclePhoto: { url: '', fileName: '', fileSizeBytes: 0 },
    authorizedConductors: [],
  }
}

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('VehicleActionTiles', () => {
  it('proprietário vê editar, adicionar condutor e excluir veículo', () => {
    render(<VehicleActionTiles vehicleId="veh-1" onDeleteClick={() => {}} />)

    expect(screen.getByRole('link', { name: /Editar/ })).toHaveAttribute(
      'href',
      '/carteira/cadmicro/veh-1/editar'
    )
    expect(screen.getByRole('link', { name: /Adicionar/ })).toHaveAttribute(
      'href',
      '/carteira/cadmicro/veh-1/adicionar-condutor'
    )
    expect(screen.getByRole('button', { name: /Excluir/ })).toBeInTheDocument()
  })

  it('condutor só consegue acionar encerrar vínculo', async () => {
    const user = userEvent.setup()
    const onDeleteClick = vi.fn()

    render(
      <VehicleActionTiles
        vehicleId="veh-1"
        onDeleteClick={onDeleteClick}
        isConductor
      />
    )

    expect(screen.queryByRole('link', { name: /Editar/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Adicionar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Excluir/ })).toBeNull()

    await user.click(screen.getByRole('button', { name: /Encerrar/ }))
    expect(onDeleteClick).toHaveBeenCalledOnce()
  })
})

describe('LeaveVehicleDrawer', () => {
  it('explica exclusão do veículo para o proprietário', () => {
    render(
      <LeaveVehicleDrawer
        displayName="Bike azul"
        open
        onOpenChange={() => {}}
        onConfirm={() => {}}
        isPending={false}
      />
    )

    expect(
      screen.getAllByText('Você deseja excluir seu veículo?').length
    ).toBeGreaterThan(0)
  })

  it('explica encerramento do vínculo para o condutor', () => {
    render(
      <LeaveVehicleDrawer
        displayName="Bike azul"
        isConductor
        open
        onOpenChange={() => {}}
        onConfirm={() => {}}
        isPending={false}
      />
    )

    expect(
      screen.getAllByText('Você deseja encerrar o vínculo?').length
    ).toBeGreaterThan(0)
    expect(
      screen.getByText(/O cadastro permanece com o proprietário/)
    ).toBeInTheDocument()
  })
})

describe('VehicleDetailPage — encerrar vínculo', () => {
  beforeEach(() => {
    mutateAsync.mockReset()
    routerPush.mockReset()
    routerReplace.mockReset()
    toastSuccess.mockReset()
    toastError.mockReset()
    mutateAsync.mockResolvedValue({ success: true })
  })

  it('condutor confirma e chama leave com toast de vínculo encerrado', async () => {
    const user = userEvent.setup()
    renderWithQuery(<VehicleDetailPage vehicle={vehicleDetail('condutor')} />)

    await user.click(screen.getByRole('button', { name: /Encerrar/ }))
    expect(
      screen.getAllByText('Você deseja encerrar o vínculo?').length
    ).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(mutateAsync).toHaveBeenCalledWith({
      vehicleId: 'veh-1',
      isConductor: true,
    })
    expect(toastSuccess).toHaveBeenCalledWith('Vínculo encerrado')
    expect(routerReplace).toHaveBeenCalledWith('/carteira?mobilidade=true')
  })

  it('proprietário confirma exclusão do veículo', async () => {
    const user = userEvent.setup()
    renderWithQuery(
      <VehicleDetailPage vehicle={vehicleDetail('proprietaria')} />
    )

    await user.click(screen.getByRole('button', { name: /Excluir/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(mutateAsync).toHaveBeenCalledWith({
      vehicleId: 'veh-1',
      isConductor: false,
    })
    expect(toastSuccess).toHaveBeenCalledWith('Veículo removido')
    expect(routerReplace).toHaveBeenCalledWith('/carteira?mobilidade=true')
  })
})
