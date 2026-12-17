'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { CustomButton } from '@/components/ui/custom/custom-button'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { cadmicroPersonIcon } from '@/constants/bucket/banners'

interface VehicleUnderageDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function VehicleUnderageDrawer({
  open,
  onOpenChange,
}: VehicleUnderageDrawerProps) {
  const router = useRouter()

  const handleViewWallet = () => {
    onOpenChange(false)
    router.push('/carteira?mobilidade=true')
  }

  const handleGoHome = () => {
    onOpenChange(false)
    router.push('/')
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} modal dismissible={false}>
      <DrawerHeader className="sr-only">
        <DrawerTitle>Cadastro não permitido</DrawerTitle>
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
                  unoptimized
                />
              </div>
              <h2 className="text-3xl font-medium leading-9 text-foreground">
                O cadastro de equipamentos é permitido apenas para maiores de 18
                anos
              </h2>
            </div>
            <div className="mt-auto grid grid-cols-1 gap-2 sm:mt-16 sm:grid-cols-2">
              <CustomButton
                size="xl"
                fullWidth
                variant="card"
                onClick={handleViewWallet}
              >
                Ver carteira
              </CustomButton>
              <CustomButton
                size="xl"
                fullWidth
                variant="primary"
                onClick={handleGoHome}
              >
                Voltar para o início
              </CustomButton>
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
