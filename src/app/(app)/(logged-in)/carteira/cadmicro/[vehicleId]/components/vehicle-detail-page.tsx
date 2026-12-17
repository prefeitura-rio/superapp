'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Breadcrumb } from '@/app/components/breadcrumb'
import { ProfileHeaderWrapper } from '@/app/components/profile-header-wrapper'
import { TrashIcon } from '@/assets/icons/trash-icon'
import { IconButton } from '@/components/ui/custom/icon-button'
import { useDeleteOrLeaveVehicleMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import { useCadmicroQueryErrorToast } from '@/hooks/cadmicro/use-cadmicro-query-error-toast'
import { useCadmicroVehicle } from '@/hooks/cadmicro/use-cadmicro-vehicle'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import { LeaveVehicleDrawer } from './leave-vehicle-drawer'
import { VehicleActionTiles } from './vehicle-action-tiles'
import { VehicleCardPhotoGallery } from './vehicle-card-photo-gallery'
import { VehicleDetailAccordion } from './vehicle-detail-accordion'

interface VehicleDetailPageProps {
  vehicle: VehicleDetail
}

export function VehicleDetailPage({
  vehicle: initialVehicle,
}: VehicleDetailPageProps) {
  const router = useRouter()
  const deleteOrLeave = useDeleteOrLeaveVehicleMutation()
  const {
    data: vehicle = initialVehicle,
    isError,
    isFetchedAfterMount,
  } = useCadmicroVehicle(initialVehicle.id, { initialData: initialVehicle })

  useCadmicroQueryErrorToast(
    isError && isFetchedAfterMount,
    'Não foi possível atualizar os dados do veículo',
    `cadmicro-vehicle-error-${initialVehicle.id}`
  )
  const isConductor = vehicle.category === 'condutor'
  const [isDeleteDrawerOpen, setIsDeleteDrawerOpen] = useState(false)
  const [cardAnimate, setCardAnimate] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setCardAnimate(true), 1000)
    return () => clearTimeout(timer)
  }, [])

  const openDeleteDrawer = () => setIsDeleteDrawerOpen(true)

  const handleDeleteConfirm = async () => {
    try {
      const result = await deleteOrLeave.mutateAsync({
        vehicleId: vehicle.id,
        isConductor,
      })

      if (!result.success) {
        toast.error(result.error || 'Não foi possível remover')
        return
      }

      setIsDeleteDrawerOpen(false)
      toast.success('Veículo removido')
      router.push('/carteira?mobilidade=true')
    } catch {
      toast.error('Não foi possível remover')
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl bg-background pb-10">
      <ProfileHeaderWrapper title={vehicle.displayName} />
      <Breadcrumb
        items={[
          { label: 'Página inicial', href: '/' },
          { label: 'Documentos/Veículos', href: '/carteira?mobilidade=true' },
          { label: 'Veículo' },
        ]}
      />
      <div className="flex flex-col gap-6 px-4 pt-2">
        {isConductor ? (
          <>
            <div className="relative rounded-2xl">
              <div className="overflow-hidden rounded-2xl">
                <VehicleCardPhotoGallery
                  vehicle={vehicle}
                  squaresAnimate={cardAnimate}
                />
              </div>
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                <div
                  className={`shine-cadmicro ${cardAnimate ? 'shine-cadmicro-active' : ''}`}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <IconButton
                icon={TrashIcon}
                aria-label="Excluir veículo"
                onClick={openDeleteDrawer}
              />
            </div>
          </>
        ) : (
          <div
            className="flex flex-col gap-4 sm:flex-row sm:items-stretch"
            style={{ gap: '16px' }}
          >
            <div className="relative" style={{ flex: '1 1 0' }}>
              <div className="overflow-hidden rounded-2xl">
                <VehicleCardPhotoGallery
                  vehicle={vehicle}
                  squaresAnimate={cardAnimate}
                />
              </div>
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                <div
                  className={`shine-cadmicro ${cardAnimate ? 'shine-cadmicro-active' : ''}`}
                />
              </div>
            </div>
            <div
              style={{
                flex: '1 1 0',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <VehicleActionTiles
                vehicleId={vehicle.id}
                onDeleteClick={openDeleteDrawer}
              />
            </div>
          </div>
        )}
        <VehicleDetailAccordion
          vehicle={vehicle}
          showAuthorizedConductors={!isConductor}
        />
      </div>

      <LeaveVehicleDrawer
        displayName={vehicle.displayName}
        open={isDeleteDrawerOpen}
        onOpenChange={open => {
          if (!deleteOrLeave.isPending) setIsDeleteDrawerOpen(open)
        }}
        onConfirm={handleDeleteConfirm}
        isPending={deleteOrLeave.isPending}
      />
    </div>
  )
}
