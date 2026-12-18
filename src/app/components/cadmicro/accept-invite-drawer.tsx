'use client'

import {
  VehicleCard,
  VehicleCardSkeleton,
} from '@/app/components/wallet-cards/vehicle-card'
import { BottomSheet } from '@/components/ui/custom/bottom-sheet'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { useCadmicroVehicle } from '@/hooks/cadmicro/use-cadmicro-vehicle'

interface AcceptInviteDrawerProps {
  vehicleId: string
  inviterDisplayName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  onDecline?: () => void
  isPending: boolean
}

export function AcceptInviteDrawer({
  vehicleId,
  inviterDisplayName,
  open,
  onOpenChange,
  onConfirm,
  onDecline,
  isPending,
}: AcceptInviteDrawerProps) {
  const {
    data: vehicle,
    isLoading,
    isError,
  } = useCadmicroVehicle(vehicleId, {
    enabled: open,
  })

  const walletVehicle = vehicle
    ? {
        id: vehicle.id,
        displayName: vehicle.displayName,
        vehicleType: vehicle.vehicleType,
        registrationNumber: vehicle.registrationNumber,
        serialNumber: vehicle.serialNumber,
        category: vehicle.category,
        photoUrl: vehicle.photoUrl,
      }
    : null

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      showHandle
      title={`Convite de ${inviterDisplayName}`}
      className="max-h-[85dvh] px-4 pb-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="shrink-0 sm:flex-1">
          {isLoading && !walletVehicle && !isError ? (
            <VehicleCardSkeleton />
          ) : walletVehicle ? (
            <VehicleCard vehicle={walletVehicle} />
          ) : null}
        </div>

        <div className="flex flex-col gap-4 rounded-2xl bg-card p-4 sm:flex-1">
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
              onClick={onConfirm}
              loading={isPending}
              disabled={isPending}
            >
              Aceitar
            </CustomButton>
            <CustomButton
              size="lg"
              variant="card"
              className="flex-1 shrink"
              onClick={onDecline ?? (() => onOpenChange(false))}
              disabled={isPending}
            >
              Recusar
            </CustomButton>
          </div>
        </div>
      </div>
    </BottomSheet>
  )
}
