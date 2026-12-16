'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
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
}

export function InvitePage({
  conductorId,
  vehicleId,
  inviterDisplayName,
}: InvitePageProps) {
  const router = useRouter()
  const respondMutation = useRespondInvitationMutation()
  const [isDeclineOpen, setIsDeclineOpen] = useState(false)

  const mockVehicle = MOCK_VEHICLES.find(v => v.id === vehicleId)
  const { data: vehicleDetail, isLoading } = useCadmicroVehicle(vehicleId, {
    enabled: !mockVehicle,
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

  const showSkeleton = isLoading && !walletVehicle

  return (
    <div className="min-h-screen w-full bg-background">
      <ProfileHeaderWrapper title="Convite de condutor" />
      <div className="mx-auto max-w-4xl pb-10">
        <Breadcrumb
          items={[
            { label: 'Página inicial', href: '/' },
            { label: 'Documentos/Veículos', href: '/carteira?mobilidade=true' },
            { label: 'Convite de condutor' },
          ]}
        />

        <div
          className="flex flex-col px-4 pt-2 sm:flex-row"
          style={{ gap: '16px' }}
        >
          {/* Card do veículo */}
          <div className="w-full sm:flex-1">
            {showSkeleton ? (
              <VehicleCardSkeleton />
            ) : walletVehicle ? (
              <VehicleCard vehicle={walletVehicle} />
            ) : null}
          </div>

          {/* Box texto + botões */}
          <div
            className="flex flex-col rounded-2xl border border-border bg-card p-4 sm:flex-1"
            style={{ gap: '16px' }}
          >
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
      </div>

      <DeclineInviteDrawer
        vehicleDisplayName={walletVehicle?.displayName ?? ''}
        open={isDeclineOpen}
        onOpenChange={setIsDeclineOpen}
        onConfirm={handleDeclineConfirm}
        isPending={isDeclining}
      />
    </div>
  )
}
