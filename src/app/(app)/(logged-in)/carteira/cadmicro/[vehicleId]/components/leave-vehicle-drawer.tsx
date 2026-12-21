'use client'

import { BottomSheet } from '@/components/ui/custom/bottom-sheet'
import { CustomButton } from '@/components/ui/custom/custom-button'

interface LeaveVehicleDrawerProps {
  displayName: string
  isConductor?: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  isPending: boolean
}

export function LeaveVehicleDrawer({
  displayName,
  isConductor = false,
  open,
  onOpenChange,
  onConfirm,
  isPending,
}: LeaveVehicleDrawerProps) {
  const title = isConductor
    ? 'Você deseja encerrar o vínculo?'
    : 'Você deseja excluir seu veículo?'
  const description = isConductor
    ? `Seu vínculo com ${displayName} será encerrado e esse equipamento deixará de aparecer na sua carteira. O cadastro permanece com o proprietário.`
    : `O cadastro de ${displayName} será excluído e esse equipamento não estará mais disponível. Para usá-lo novamente será necessário um novo cadastramento.`

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      showHandle
      title={title}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium leading-5 text-card-foreground">
            {title}
          </p>
          <p className="text-sm leading-5 text-foreground-light">
            {description}
          </p>
        </div>

        <div className="flex gap-2">
          <CustomButton
            size="lg"
            variant="card"
            className="flex-1"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Voltar
          </CustomButton>
          <CustomButton
            size="lg"
            variant="primary"
            className="flex-1"
            onClick={onConfirm}
            loading={isPending}
          >
            Confirmar
          </CustomButton>
        </div>
      </div>
    </BottomSheet>
  )
}
