'use client'

import { BottomSheet } from '@/components/ui/custom/bottom-sheet'

interface SerialNumberInfoDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SerialNumberInfoDrawer({
  open,
  onOpenChange,
}: SerialNumberInfoDrawerProps) {
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Onde encontrar o número de série?"
      showHandle
      contentClassName="bg-popover pt-8 pb-8"
    >
      <div className="flex flex-col gap-2">
        <h2 className="text-base font-medium leading-5 text-card-foreground">
          Onde encontrar o número de série?
        </h2>
        <div className="flex flex-col gap-5 text-sm font-normal leading-5 text-foreground-light">
          <p>
            O número de série normalmente fica gravado no quadro ou chassi do
            equipamento. Pode também constar numa etiqueta do fabricante.
          </p>
          <ul className="list-disc pl-5">
            <li>
              Bicicletas elétricas: na parte de baixo do quadro, perto dos
              pedais, ou na caixa de direção.
            </li>
            <li>
              Patinetes e autopropelidos: na base, na coluna do guidão ou no
              chassi.
            </li>
          </ul>
          <p>A foto deve mostrar o número completo e estar nítida.</p>
        </div>
      </div>
    </BottomSheet>
  )
}
