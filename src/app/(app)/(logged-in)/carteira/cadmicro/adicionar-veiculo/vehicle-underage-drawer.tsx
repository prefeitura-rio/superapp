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
      <DrawerContent className="mx-auto flex min-h-screen max-w-none flex-col rounded-t-none data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-dvh">
        <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-6">
          <div className="flex w-full max-w-4xl flex-col items-center gap-6 text-center">
            <Image
              src={cadmicroPersonIcon}
              alt=""
              width={287}
              height={360}
              className="h-auto max-h-56 w-auto max-w-72 object-contain sm:max-h-90"
              unoptimized
            />
            <h2 className="text-3xl font-medium leading-9 text-foreground">
              O cadastro de equipamentos é permitido apenas para maiores de 18
              anos
            </h2>
            <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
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
