'use client'

import confetti from 'canvas-confetti'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { CustomButton } from '@/components/ui/custom/custom-button'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { cadmicroPersonIcon } from '@/constants/bucket/banners'

interface VehicleRegisteredDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  vehicleId: string
}

export function VehicleRegisteredDrawer({
  open,
  onOpenChange,
  vehicleId,
}: VehicleRegisteredDrawerProps) {
  const router = useRouter()

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.7 } })
    }, 1000)
    return () => clearTimeout(timer)
  }, [open])

  const handleAddConductor = () => {
    onOpenChange(false)
    router.push(`/carteira/cadmicro/${vehicleId}/adicionar-condutor`)
  }

  const handleFinish = () => {
    onOpenChange(false)
    router.push('/carteira?mobilidade=true')
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} modal dismissible={false}>
      <DrawerHeader className="sr-only">
        <DrawerTitle>Equipamento cadastrado com sucesso</DrawerTitle>
      </DrawerHeader>
      <DrawerContent className="mx-auto max-w-none rounded-t-none">
        <div className="flex min-h-svh w-full flex-col bg-background">
          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-12">
            <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
              <div className="shrink-0" style={{ width: 287, height: 360 }}>
                <Image
                  src={cadmicroPersonIcon}
                  alt=""
                  width={287}
                  height={360}
                  className="h-full w-full object-contain"
                  priority
                  unoptimized
                />
              </div>
              <h2 className="text-3xl font-medium leading-9 text-foreground">
                Equipamento cadastrado
                <br />
                com sucesso!
              </h2>
            </div>
            <div className="mt-auto grid grid-cols-1 gap-2 sm:mt-16 sm:grid-cols-2">
              <CustomButton
                size="xl"
                fullWidth
                variant="card"
                onClick={handleAddConductor}
              >
                Adicionar condutor
              </CustomButton>
              <CustomButton
                size="xl"
                fullWidth
                variant="primary"
                onClick={handleFinish}
              >
                Finalizar
              </CustomButton>
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
