'use client'

import type { FieldErrors, Path, UseFormReturn } from 'react-hook-form'
import { useWatch } from 'react-hook-form'
import { ActionDiv } from '@/app/components/action-div'
import { ChevronDownIcon } from '@/assets/icons/chevron-down-icon'
import { CustomInput } from '@/components/ui/custom/custom-input'
import { RadioList } from '@/components/ui/custom/radio-list'
import {
  useCadmicroVehicleBrands,
  useCadmicroVehicleColors,
  useCadmicroVehicleModels,
} from '@/hooks/cadmicro/use-cadmicro-catalog'
import { useCadmicroQueryErrorToast } from '@/hooks/cadmicro/use-cadmicro-query-error-toast'
import {
  isOtherBrand,
  isOtherModel,
  OTHER_BRAND_ID,
  OTHER_MODEL_ID,
  VEHICLE_TYPE_LABELS,
  type VehicleType,
} from '@/lib/cadmicro/catalog-constants'
import { cn } from '@/lib/utils'
import { SelectOptionDrawerContent } from '../drawers/select-option-drawer-content'
import { FileUploadField } from './file-upload-field'

const VEHICLE_TYPE_OPTIONS_WITH_DESCRIPTION = [
  {
    value: 'autopropelido' as VehicleType,
    label: (
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium leading-5 text-foreground">
          Autopropelido
        </span>
        <span className="text-sm font-normal leading-5 text-muted-foreground">
          Equipamento de mobilidade individual motorizado, como patinete
          elétrico, monociclo e hoverboard.
        </span>
      </div>
    ),
  },
  {
    value: 'bicicleta_eletrica' as VehicleType,
    label: (
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium leading-5 text-foreground">
          Bicicleta elétrica
        </span>
        <span className="text-sm font-normal leading-5 text-muted-foreground">
          Bicicleta de duas rodas com motor elétrico auxiliar, acionado somente
          ao pedalar.
        </span>
      </div>
    ),
  },
  {
    value: 'ciclomotor' as VehicleType,
    label: (
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium leading-5 text-foreground">
          Ciclomotor
        </span>
        <span className="text-sm font-normal leading-5 text-muted-foreground">
          Veículo motorizado de duas ou três rodas, com velocidade máxima de
          fabricação de 50 km/h.
        </span>
      </div>
    ),
  },
]

export interface EquipmentInfoFormValues {
  color: string
  brand_id: string
  brand_other?: string
  model_id: string
  model_other?: string
  vehicle_type?: VehicleType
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

  const brandId = useWatch({ control, name: 'brand_id' as Path<T> }) as string

  const {
    data: brandsData,
    isError: isBrandsError,
    isPending: isBrandsPending,
  } = useCadmicroVehicleBrands()
  const {
    data: modelsData,
    isError: isModelsError,
    isPending: isModelsPending,
  } = useCadmicroVehicleModels(brandId || null)
  const {
    data: colorsData,
    isError: isColorsError,
    isPending: isColorsPending,
  } = useCadmicroVehicleColors()

  useCadmicroQueryErrorToast(
    isBrandsError,
    'Não foi possível carregar as marcas',
    'cadmicro-catalog-brands-error'
  )
  useCadmicroQueryErrorToast(
    isModelsError,
    'Não foi possível carregar os modelos',
    'cadmicro-catalog-models-error'
  )
  useCadmicroQueryErrorToast(
    isColorsError,
    'Não foi possível carregar as cores',
    'cadmicro-catalog-colors-error'
  )

  const brands = brandsData ?? []
  const models = modelsData ?? []
  const colors = colorsData ?? []

  const catalogEmptyMessage = 'Nenhum resultado encontrado.'

  const brandsErrorMessage =
    !isBrandsPending && isBrandsError
      ? 'Não foi possível carregar as marcas.'
      : undefined
  const modelsErrorMessage =
    !isModelsPending && isModelsError
      ? 'Não foi possível carregar os modelos.'
      : undefined
  const colorsErrorMessage =
    !isColorsPending && isColorsError
      ? 'Não foi possível carregar as cores.'
      : undefined

  const brandsEmptyMessage =
    !isBrandsPending && !isBrandsError ? catalogEmptyMessage : undefined
  const modelsEmptyMessage =
    !isModelsPending && !isModelsError ? catalogEmptyMessage : undefined
  const colorsEmptyMessage =
    !isColorsPending && !isColorsError ? catalogEmptyMessage : undefined

  const brand = brands.find(item => item.id === values.brand_id)
  const model = models.find(item => item.id === values.model_id)
  const brandIsOther =
    isOtherBrand(values.brand_id) ||
    Boolean(brand && 'isOther' in brand && brand.isOther)
  const modelIsOther =
    isOtherModel(values.model_id) ||
    Boolean(model && 'isOther' in model && model.isOther)
  const typeIsSelectable = brandIsOther || modelIsOther

  const brandHasValue = !!values.brand_id
  const brandDisplay = brandIsOther
    ? values.brand_other?.trim() || brand?.name || 'Selecionar'
    : brand?.name || 'Selecionar'

  const modelHasValue = !!values.model_id
  const modelDisplay = !values.brand_id
    ? 'Selecione a marca primeiro'
    : modelIsOther
      ? values.model_other?.trim() || model?.name || 'Selecionar'
      : model?.name || 'Selecionar'

  const colorHasValue = !!values.color
  const colorDisplay = values.color || 'Selecionar'

  const typeHasValue = !!values.vehicle_type
  const typeDisplay = values.vehicle_type
    ? VEHICLE_TYPE_LABELS[values.vehicle_type]
    : 'Selecione marca e modelo'

  const selectContent = (text: string, hasValue: boolean) => (
    <span className={cn(!hasValue && 'text-muted-foreground')}>{text}</span>
  )

  const chevronIcon = (
    <ChevronDownIcon className="size-6 text-muted-foreground" />
  )

  const resetModelAndType = () => {
    setValue('model_id' as never, '' as never, { shouldValidate: true })
    setValue('model_other' as never, '' as never, { shouldValidate: true })
    setValue('vehicle_type' as never, undefined as never, {
      shouldValidate: true,
    })
  }

  const handleBrandSelect = (id: string) => {
    setValue('brand_id' as never, id as never, { shouldValidate: true })
    if (!isOtherBrand(id)) {
      setValue('brand_other' as never, '' as never, { shouldValidate: true })
    }
    resetModelAndType()
  }

  const handleBrandConfirmOther = (text: string) => {
    setValue('brand_other' as never, text as never, { shouldValidate: true })
  }

  const handleModelSelect = (id: string) => {
    setValue('model_id' as never, id as never, { shouldValidate: true })
    if (!isOtherModel(id)) {
      setValue('model_other' as never, '' as never, { shouldValidate: true })
    }
    if (isOtherModel(id) || isOtherBrand(values.brand_id)) {
      setValue('vehicle_type' as never, undefined as never, {
        shouldValidate: true,
      })
      return
    }
    const selectedModel = models.find(item => item.id === id)
    if (selectedModel) {
      setValue('vehicle_type' as never, selectedModel.vehicle_type as never, {
        shouldValidate: true,
      })
    }
  }

  const handleModelConfirmOther = (text: string) => {
    setValue('model_other' as never, text as never, { shouldValidate: true })
  }

  return (
    <div className="w-full px-4 pb-6">
      {/*
        Grid com subgrid nas rows: cada "linha lógica" (Cor+Marca, Modelo+Tipo, Foto)
        ocupa um grupo de rows do pai. Os campos extras (Nome da Marca, Nome do Modelo)
        ficam dentro da mesma célula e esticam apenas a sua row, sem deslocar as outras.
        Usamos grid-rows-[auto_auto_auto] e cada par de campos compartilha uma row via
        display:contents no wrapper — mas como Tailwind não tem subgrid, usamos a
        abordagem de wrapper com `contents` via style inline para cada linha.
      */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start">
        {/* Row 1: Cor (col 1) | Marca (col 2) */}
        {/* Cor predominante */}
        <ActionDiv
          label="Cor predominante*"
          content={selectContent(colorDisplay, colorHasValue)}
          disabled
          rightIcon={chevronIcon}
          drawerTitle="Cor predominante"
          error={fieldError(errors, 'color')}
          drawerContent={
            <SelectOptionDrawerContent
              name="vehicle-color"
              options={colors}
              value={values.color}
              errorMessage={colorsErrorMessage}
              emptyMessage={colorsEmptyMessage}
              onSelect={color =>
                setValue('color' as never, color as never, {
                  shouldValidate: true,
                })
              }
            />
          }
        />

        {/* Marca do Equipamento */}
        <div className="flex flex-col gap-1">
          <ActionDiv
            label="Marca do Equipamento*"
            content={selectContent(brandDisplay, brandHasValue)}
            disabled
            rightIcon={chevronIcon}
            drawerTitle="Marca do Equipamento"
            error={
              fieldError(errors, 'brand_id') || fieldError(errors, 'brand_other')
            }
            drawerContent={
              <SelectOptionDrawerContent
                name="vehicle-brand"
                options={brands.map(item => ({
                  label: item.name,
                  value: item.id,
                }))}
                value={values.brand_id}
                errorMessage={brandsErrorMessage}
                emptyMessage={brandsEmptyMessage}
                onSelect={handleBrandSelect}
                searchPlaceholder="Encontre a marca desejada"
                emptySearchMessage="Não encontramos nenhuma marca com o nome informado."
                otherOptionValue={OTHER_BRAND_ID}
              />
            }
          />
          {brandIsOther && (
            <CustomInput
              id="brand-other"
              label="Nome da Marca*"
              placeholder="Dê um nome ou apelido"
              value={values.brand_other ?? ''}
              maxLength={50}
              onChange={event =>
                handleBrandConfirmOther(event.target.value)
              }
            />
          )}
        </div>

        {/* Row 2: Modelo (col 1) | Tipo (col 2) */}
        {/* Modelo do Equipamento */}
        <div className="flex flex-col gap-1">
          {brandHasValue ? (
            <ActionDiv
              label="Modelo do Equipamento*"
              content={selectContent(modelDisplay, modelHasValue)}
              disabled
              rightIcon={chevronIcon}
              drawerTitle="Modelo do Equipamento"
              error={
                fieldError(errors, 'model_id') ||
                fieldError(errors, 'model_other')
              }
              drawerContent={
                <SelectOptionDrawerContent
                  name="vehicle-model"
                  options={models.map(item => ({
                    label: item.name,
                    value: item.id,
                  }))}
                  value={
                    brandIsOther
                      ? values.model_id || OTHER_MODEL_ID
                      : values.model_id
                  }
                  errorMessage={modelsErrorMessage}
                  emptyMessage={modelsEmptyMessage}
                  onSelect={handleModelSelect}
                  searchPlaceholder={
                    brandIsOther ? undefined : 'Encontre o modelo desejado'
                  }
                  emptySearchMessage={
                    brandIsOther
                      ? undefined
                      : 'Não encontramos nenhum modelo com o nome informado.'
                  }
                  otherOptionValue={OTHER_MODEL_ID}
                />
              }
            />
          ) : (
            <ActionDiv
              label="Modelo do Equipamento*"
              content={
                <span className="text-muted-foreground">
                  Selecione a marca primeiro
                </span>
              }
              disabled
              rightIcon={chevronIcon}
            />
          )}
          {modelIsOther && (
            <CustomInput
              id="model-other"
              label="Nome do Modelo*"
              placeholder="Dê um nome ou apelido"
              value={values.model_other ?? ''}
              maxLength={50}
              onChange={event =>
                handleModelConfirmOther(event.target.value)
              }
            />
          )}
        </div>

        {/* Tipo de Equipamento */}
        {typeIsSelectable ? (
          <ActionDiv
            label="Tipo de Equipamento*"
            content={selectContent(
              typeHasValue
                ? VEHICLE_TYPE_LABELS[values.vehicle_type as VehicleType]
                : 'Selecionar',
              typeHasValue
            )}
            disabled
            rightIcon={chevronIcon}
            drawerTitle="Tipo de Equipamento"
            error={fieldError(errors, 'vehicle_type')}
            drawerContent={
              <RadioList
                name="vehicle-type"
                options={VEHICLE_TYPE_OPTIONS_WITH_DESCRIPTION}
                value={values.vehicle_type}
                onValueChange={type =>
                  setValue('vehicle_type' as never, type as never, {
                    shouldValidate: true,
                  })
                }
              />
            }
          />
        ) : (
          <ActionDiv
            label="Tipo de Equipamento*"
            content={
              <span className={cn(!typeHasValue && 'text-muted-foreground')}>
                {typeDisplay}
              </span>
            }
            disabled
          />
        )}

        {/* Row 3: Foto (col 1 apenas) */}
        <FileUploadField
          label="Foto do equipamento*"
          kind="vehicle"
          variant="dropzone"
          description="O envio de uma foto do equipamento é obrigatório. São aceitos os formatos PNG, JPEG e PDF no tamanho máximo de 7mb."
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
