'use client'

import { Fragment, useState } from 'react'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { VehicleType } from '@/lib/cadmicro/catalog-constants'

const VEHICLE_TYPE_OPTIONS: {
  value: VehicleType
  label: string
  description: string
}[] = [
  {
    value: 'autopropelido',
    label: 'Autopropelido',
    description:
      'Equipamento de mobilidade individual motorizado, como patinete elétrico, monociclo e hoverboard.',
  },
  {
    value: 'bicicleta_eletrica',
    label: 'Bicicleta elétrica',
    description:
      'Bicicleta de duas rodas com motor elétrico auxiliar, acionado somente ao pedalar.',
  },
  {
    value: 'ciclomotor',
    label: 'Ciclomotor',
    description:
      'Veículo motorizado de duas ou três rodas, com velocidade máxima de fabricação de 50 km/h.',
  },
]

interface VehicleTypeDrawerContentProps {
  value?: VehicleType
  onSelect: (value: VehicleType) => void
  onClose?: () => void
  name?: string
}

export function VehicleTypeDrawerContent({
  value,
  onSelect,
  onClose,
  name = 'vehicle-type',
}: VehicleTypeDrawerContentProps) {
  const [draftValue, setDraftValue] = useState(value)

  const handleChange = (nextValue: string) => {
    const vehicleType = nextValue as VehicleType
    setDraftValue(vehicleType)
    onSelect(vehicleType)
    onClose?.()
  }

  return (
    <RadioGroup
      className="flex w-full flex-col gap-4"
      value={draftValue}
      onValueChange={handleChange}
    >
      {VEHICLE_TYPE_OPTIONS.map((option, index) => (
        <Fragment key={option.value}>
          {index > 0 && (
            <div role="separator" className="h-px w-full shrink-0 bg-border" />
          )}
          <label
            htmlFor={`${name}-${option.value}`}
            className="flex w-full cursor-pointer items-center justify-between gap-4"
          >
            <span className="flex min-w-0 flex-1 flex-col text-base font-normal leading-6">
              <span className="text-popover-foreground">{option.label}</span>
              <span className="text-foreground-light">
                {option.description}
              </span>
            </span>
            <RadioGroupItem
              id={`${name}-${option.value}`}
              value={option.value}
            />
          </label>
        </Fragment>
      ))}
    </RadioGroup>
  )
}
