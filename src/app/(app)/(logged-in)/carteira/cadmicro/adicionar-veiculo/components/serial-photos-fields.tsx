'use client'

import type { FieldErrors, UseFormReturn } from 'react-hook-form'
import { useWatch } from 'react-hook-form'
import { FileUploadField } from './file-upload-field'
import {
  VehicleCatalogFields,
  type VehicleCatalogFormValues,
} from './vehicle-catalog-fields'

export interface EquipmentInfoFormValues extends VehicleCatalogFormValues {
  vehicle_photo_url: string
  vehicle_photo_name?: string
  vehicle_photo_size?: number
}

interface EquipmentInfoFieldsProps<T extends EquipmentInfoFormValues> {
  form: UseFormReturn<T>
  onUploadingChange?: (isUploading: boolean) => void
}

function fieldError<T extends EquipmentInfoFormValues>(
  errors: FieldErrors<T>,
  name: keyof EquipmentInfoFormValues
) {
  return (errors as FieldErrors<EquipmentInfoFormValues>)[name]?.message as
    | string
    | undefined
}

export function SerialPhotosFields<T extends EquipmentInfoFormValues>({
  form,
  onUploadingChange,
}: EquipmentInfoFieldsProps<T>) {
  const { setValue, formState, control } = form
  const values = useWatch({ control }) as EquipmentInfoFormValues
  const errors = formState.errors

  return (
    <div className="flex w-full flex-col gap-4 px-4">
      <VehicleCatalogFields form={form} toastIdPrefix="cadmicro-catalog" />

      {/* Próxima linha: Foto do equipamento (coluna esquerda em desktop) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FileUploadField
          label="Foto do equipamento*"
          kind="vehicle"
          variant="dropzone"
          description="O envio de uma foto do equipamento é obrigatório. São aceitos os formatos PNG e JPEG no tamanho máximo de 7mb."
          buttonLabel="Enviar foto"
          fileName={values.vehicle_photo_name}
          fileSize={values.vehicle_photo_size}
          fileUrl={values.vehicle_photo_url}
          error={fieldError(errors, 'vehicle_photo_url')}
          onUploadingChange={onUploadingChange}
          onFileSelect={(file, objectUrl) => {
            setValue('vehicle_photo_url' as never, objectUrl as never, {
              shouldValidate: true,
            })
            setValue('vehicle_photo_name' as never, file.name as never, {
              shouldValidate: true,
            })
            setValue('vehicle_photo_size' as never, file.size as never, {
              shouldValidate: true,
            })
          }}
          onFileRemove={() => {
            setValue('vehicle_photo_url' as never, '' as never, {
              shouldValidate: true,
            })
            setValue('vehicle_photo_name' as never, '' as never, {
              shouldValidate: true,
            })
            setValue('vehicle_photo_size' as never, undefined as never, {
              shouldValidate: true,
            })
          }}
        />
      </div>
    </div>
  )
}
