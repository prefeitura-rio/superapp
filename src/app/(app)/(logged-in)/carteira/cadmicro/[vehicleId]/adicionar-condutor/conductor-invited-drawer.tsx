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

interface ConductorInvitedDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conductorName: string
  onAddAnother: () => void
}

export function ConductorInvitedDrawer({
  open,
  onOpenChange,
  conductorName,
  onAddAnother,
}: ConductorInvitedDrawerProps) {
  const router = useRouter()

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.7 } })
    }, 1000)
    return () => clearTimeout(timer)
  }, [open])

  const handleAddAnother = () => {
    onOpenChange(false)
    onAddAnother()
  }

  const handleFinish = () => {
    onOpenChange(false)
    router.push('/carteira?mobilidade=true')
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} modal dismissible={false}>
      <DrawerHeader className="sr-only">
        <DrawerTitle>Convite para {conductorName} foi enviado</DrawerTitle>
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
              priority
              unoptimized
            />
            <div className="flex flex-col gap-2">
              <h2 className="text-3xl font-medium leading-9 text-foreground">
                Convite para {conductorName} foi enviado!
              </h2>
              <p className="text-sm font-normal leading-5 text-foreground-light">
                Agora é só aguardar. Assim que a pessoa aceitar o convite você
                será notificado.
              </p>
            </div>
            <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              <CustomButton
                size="xl"
                fullWidth
                variant="card"
                onClick={handleAddAnother}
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
