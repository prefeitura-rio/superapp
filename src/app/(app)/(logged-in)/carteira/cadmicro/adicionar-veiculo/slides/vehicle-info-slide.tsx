'use client'

import type { UseFormReturn } from 'react-hook-form'
import { VehicleInfoFields } from '../components/vehicle-info-fields'
import type { VehicleFormData } from '../schema'

const RETURN_URL = '/carteira/cadmicro/adicionar-veiculo'

interface VehicleInfoSlideProps {
  form: UseFormReturn<VehicleFormData>
  ownerName: string
  phoneDisplay: string
  emailDisplay: string
  phoneNeedsUpdate?: boolean
  emailNeedsUpdate?: boolean
  onUploadingChange?: (isUploading: boolean) => void
  onBack?: () => void
  onContinue?: () => void
  continueDisabled?: boolean
  continueLoading?: boolean
}

export function VehicleInfoSlide({
  form,
  ownerName,
  phoneDisplay,
  emailDisplay,
  phoneNeedsUpdate = false,
  emailNeedsUpdate = false,
  onUploadingChange,
  onBack,
  onContinue,
  continueDisabled,
  continueLoading,
}: VehicleInfoSlideProps) {
  return (
    <VehicleInfoFields
      form={form}
      ownerName={ownerName}
      phoneDisplay={phoneDisplay}
      emailDisplay={emailDisplay}
      returnUrl={RETURN_URL}
      phoneNeedsUpdate={phoneNeedsUpdate}
      emailNeedsUpdate={emailNeedsUpdate}
      onUploadingChange={onUploadingChange}
      onBack={onBack}
      onContinue={onContinue}
      continueDisabled={continueDisabled}
      continueLoading={continueLoading}
    />
  )
}
