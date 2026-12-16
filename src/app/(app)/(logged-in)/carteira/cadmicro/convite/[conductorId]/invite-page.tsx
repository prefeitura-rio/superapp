'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Breadcrumb } from '@/app/components/breadcrumb'
import { MOCK_VEHICLES } from '@/app/components/cadmicro/__DELETAR__mock-data'
import { DeclineInviteDrawer } from '@/app/components/cadmicro/decline-invite-drawer'
import { ProfileHeaderWrapper } from '@/app/components/profile-header-wrapper'
import {
  VehicleCard,
  VehicleCardSkeleton,
} from '@/app/components/wallet-cards/vehicle-card'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { useRespondInvitationMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import { useCadmicroVehicle } from '@/hooks/cadmicro/use-cadmicro-vehicle'

interface InvitePageProps {
  conductorId: string
  vehicleId: string
  inviterDisplayName: string
  isUnderage?: boolean
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-background">
      <ProfileHeaderWrapper title="Convite de condutor" />
      <div className="mx-auto max-w-4xl pb-10">
        <Breadcrumb
          items={[
            { label: 'Página inicial', href: '/' },
            {
              label: 'Documentos/Veículos',
              href: '/carteira?mobilidade=true',
            },
            { label: 'Convite de condutor' },
          ]}
        />
        {children}
      </div>
    </div>
  )
}

function UnderageBlockedView({
  inviterDisplayName,
  onDismiss,
  isDismissing,
}: {
  inviterDisplayName: string
  onDismiss: () => void
  isDismissing: boolean
}) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="text-2xl font-semibold leading-8 text-foreground">
        Você não pode conduzir esse equipamento ainda
      </h1>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
          <p className="text-base font-medium leading-6 text-foreground">
            Por que isso aconteceu?
          </p>
          <p className="text-sm font-normal leading-5 text-foreground-light">
            {inviterDisplayName} tentou adicionar você como condutor, mas o
            cadastro de condutores de micromobilidade é permitido apenas para
            maiores de 16 anos.
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
          <p className="text-base font-medium leading-6 text-foreground">
            O que fazer?
          </p>
          <p className="text-sm font-normal leading-5 text-foreground-light">
            Assim que completar 16 anos, peça para {inviterDisplayName}{' '}
            adicionar você novamente.
          </p>
        </div>
      </div>

      <div className="mt-auto grid grid-cols-1 gap-2 sm:mt-16 sm:grid-cols-2">
        <CustomButton
          size="lg"
          variant="card"
          fullWidth
          onClick={() => window.location.assign('/')}
        >
          Voltar para o início
        </CustomButton>
        <CustomButton
          size="lg"
          variant="primary"
          fullWidth
          onClick={onDismiss}
          loading={isDismissing}
          disabled={isDismissing}
        >
          Encerrar convite
        </CustomButton>
      </div>
    </div>
  )
}

export function InvitePage({
  conductorId,
  vehicleId,
  inviterDisplayName,
  isUnderage = false,
}: InvitePageProps) {
  const router = useRouter()
  const respondMutation = useRespondInvitationMutation()
  const [isDeclineOpen, setIsDeclineOpen] = useState(false)
  const [cardAnimate, setCardAnimate] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setCardAnimate(true), 1000)
    return () => clearTimeout(timer)
  }, [])

  // DELETAR — mock local para teste sem API
  const mockVehicle = MOCK_VEHICLES.find(v => v.id === vehicleId)

  const { data: vehicleDetail, isLoading } = useCadmicroVehicle(vehicleId, {
    enabled: !isUnderage && !mockVehicle,
  })

  const walletVehicle =
    mockVehicle ??
    (vehicleDetail
      ? {
          id: vehicleDetail.id,
          displayName: vehicleDetail.displayName,
          vehicleType: vehicleDetail.vehicleType,
          registrationNumber: vehicleDetail.registrationNumber,
          category: vehicleDetail.category,
          photoUrl: vehicleDetail.photoUrl,
        }
      : null)

  const isAccepting =
    respondMutation.isPending &&
    respondMutation.variables?.status === 'accepted'
  const isDeclining =
    respondMutation.isPending &&
    respondMutation.variables?.status === 'rejected'

  async function handleAccept() {
    try {
      const result = await respondMutation.mutateAsync({
        conductorId,
        status: 'accepted',
        vehicleId,
      })
      if (!result.success) {
        toast.error(result.error || 'Não foi possível aceitar o convite')
        return
      }
      router.push('/carteira?mobilidade=true')
    } catch {
      toast.error('Não foi possível aceitar o convite')
    }
  }

  async function handleDeclineConfirm() {
    try {
      const result = await respondMutation.mutateAsync({
        conductorId,
        status: 'rejected',
        vehicleId,
      })
      if (!result.success) {
        toast.error(result.error || 'Não foi possível recusar o convite')
        return
      }
      setIsDeclineOpen(false)
      router.push('/carteira?mobilidade=true')
    } catch {
      toast.error('Não foi possível recusar o convite')
    }
  }

  async function handleDismissUnderage() {
    try {
      const result = await respondMutation.mutateAsync({
        conductorId,
        status: 'rejected',
        vehicleId,
      })
      if (!result.success) {
        toast.error(result.error || 'Não foi possível encerrar o convite')
        return
      }
      router.push('/')
    } catch {
      toast.error('Não foi possível encerrar o convite')
    }
  }

  if (isUnderage) {
    return (
      <div className="flex min-h-svh w-full flex-col bg-background">
        <ProfileHeaderWrapper title="Convite de condutor" />
        <div className="flex flex-1 flex-col mx-auto w-full max-w-4xl pb-10">
          <Breadcrumb
            items={[
              { label: 'Página inicial', href: '/' },
              {
                label: 'Documentos/Veículos',
                href: '/carteira?mobilidade=true',
              },
              { label: 'Convite de condutor' },
            ]}
          />
          <div className="flex flex-1 flex-col px-4 pt-2">
            <UnderageBlockedView
              inviterDisplayName={inviterDisplayName}
              onDismiss={handleDismissUnderage}
              isDismissing={isDeclining}
            />
          </div>
        </div>
      </div>
    )
  }

  const showSkeleton = isLoading && !walletVehicle

  return (
    <PageShell>
      <div className="flex flex-col gap-4 px-4 pt-2 sm:flex-row">
        {/* Card do veículo */}
        <div className="relative w-full sm:flex-1">
          <div className="overflow-hidden rounded-2xl">
            {showSkeleton ? (
              <VehicleCardSkeleton />
            ) : walletVehicle ? (
              <VehicleCard
                vehicle={walletVehicle}
                squaresAnimate={cardAnimate}
              />
            ) : null}
          </div>
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <div
              className={`shine-cadmicro ${cardAnimate ? 'shine-cadmicro-active' : ''}`}
            />
          </div>
        </div>

        {/* Box texto + botões */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-1">
          <p className="text-sm font-normal leading-5 text-foreground">
            Você recebeu um convite de{' '}
            <span className="font-medium">{inviterDisplayName}</span> para ser
            condutor de um equipamento
          </p>
          <div className="flex flex-col gap-2">
            <CustomButton
              size="lg"
              variant="primary"
              className="flex-1 shrink"
              onClick={handleAccept}
              loading={isAccepting}
              disabled={respondMutation.isPending}
            >
              Aceitar
            </CustomButton>
            <CustomButton
              size="lg"
              variant="secondary"
              className="flex-1 shrink"
              onClick={() => setIsDeclineOpen(true)}
              disabled={respondMutation.isPending}
            >
              Recusar
            </CustomButton>
          </div>
        </div>
      </div>

      <DeclineInviteDrawer
        vehicleDisplayName={walletVehicle?.displayName ?? ''}
        open={isDeclineOpen}
        onOpenChange={setIsDeclineOpen}
        onConfirm={handleDeclineConfirm}
        isPending={isDeclining}
      />
    </PageShell>
  )
}
