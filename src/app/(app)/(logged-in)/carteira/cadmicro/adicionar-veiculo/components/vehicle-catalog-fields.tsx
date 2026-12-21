'use client'

import type { FieldErrors, Path, UseFormReturn } from 'react-hook-form'
import { useWatch } from 'react-hook-form'
import { ActionDiv } from '@/app/components/action-div'
import { ChevronDownIcon } from '@/assets/icons/chevron-down-icon'
import { CustomInput } from '@/components/ui/custom/custom-input'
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
import { VehicleTypeDrawerContent } from '../drawers/vehicle-type-drawer-content'

export interface VehicleCatalogFormValues {
  color: string
  brand_id: string
  brand_other?: string
  model_id: string
  model_other?: string
  vehicle_type?: VehicleType
}

interface VehicleCatalogFieldsProps<T extends VehicleCatalogFormValues> {
  form: UseFormReturn<T>
  toastIdPrefix: string
  idPrefix?: string
}

function fieldError<T extends VehicleCatalogFormValues>(
  errors: FieldErrors<T>,
  name: keyof VehicleCatalogFormValues
) {
  return (errors as FieldErrors<VehicleCatalogFormValues>)[name]?.message as
    | string
    | undefined
}

const chevronIcon = <ChevronDownIcon className="size-6 text-muted-foreground" />

export function VehicleCatalogFields<T extends VehicleCatalogFormValues>({
  form,
  toastIdPrefix,
  idPrefix = '',
}: VehicleCatalogFieldsProps<T>) {
  const { setValue, clearErrors, formState, control } = form
  const values = useWatch({ control }) as VehicleCatalogFormValues
  const errors = formState.errors

  const brandId =
    (useWatch({ control, name: 'brand_id' as Path<T> }) as string) ?? ''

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
    `${toastIdPrefix}-brands-error`
  )
  useCadmicroQueryErrorToast(
    isModelsError,
    'Não foi possível carregar os modelos',
    `${toastIdPrefix}-models-error`
  )
  useCadmicroQueryErrorToast(
    isColorsError,
    'Não foi possível carregar as cores',
    `${toastIdPrefix}-colors-error`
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

  const brandHasValue = Boolean(values.brand_id)
  const modelHasValue = Boolean(values.model_id)
  const typeHasValue = Boolean(values.vehicle_type)
  const colorHasValue = Boolean(values.color)

  const modelIsSelectable = brandHasValue && !brandIsOther
  const typeIsSelectable = brandIsOther || modelIsOther

  const brandDisplay = brandIsOther
    ? brand?.name || 'Outro'
    : brand?.name || 'Selecionar'

  const modelDisplay = !brandHasValue
    ? 'Selecione a marca primeiro'
    : modelIsOther
      ? model?.name || 'Outro'
      : model?.name || 'Selecionar'

  const typeDisplay = values.vehicle_type
    ? VEHICLE_TYPE_LABELS[values.vehicle_type]
    : typeIsSelectable
      ? 'Selecionar'
      : 'Selecione marca e modelo'

  const colorDisplay = values.color || 'Selecionar'

  const selectContent = (
    text: string,
    hasValue: boolean,
    isDisabled = false
  ) => (
    <span
      className={cn(
        isDisabled
          ? 'text-foreground-light'
          : !hasValue && 'text-muted-foreground'
      )}
    >
      {text}
    </span>
  )

  const setField = <K extends keyof VehicleCatalogFormValues>(
    name: K,
    value: VehicleCatalogFormValues[K],
    options?: { shouldValidate?: boolean; shouldDirty?: boolean }
  ) => {
    setValue(name as unknown as Path<T>, value as never, options)
  }

  const handleBrandSelect = (id: string) => {
    if (id === values.brand_id) return

    const selectedBrand = brands.find(item => item.id === id)
    const nextBrandIsOther = isOtherBrand(id) || Boolean(selectedBrand?.isOther)

    setField('brand_other', '', { shouldValidate: false })
    setField('model_id', nextBrandIsOther ? OTHER_MODEL_ID : '', {
      shouldValidate: false,
    })
    setField('model_other', '', { shouldValidate: false })
    setField('vehicle_type', undefined, { shouldValidate: false })
    clearErrors([
      'brand_other' as Path<T>,
      'model_id' as Path<T>,
      'model_other' as Path<T>,
      'vehicle_type' as Path<T>,
    ])
    setField('brand_id', id, { shouldValidate: true, shouldDirty: true })
  }

  const handleModelSelect = (id: string) => {
    if (id === values.model_id) return

    const selectedModel = models.find(item => item.id === id)
    const nextModelIsOther = isOtherModel(id) || Boolean(selectedModel?.isOther)

    setField('model_other', '', { shouldValidate: false })
    if (nextModelIsOther || brandIsOther) {
      setField('vehicle_type', undefined, { shouldValidate: false })
    } else {
      setField('vehicle_type', selectedModel?.vehicle_type, {
        shouldValidate: false,
      })
    }
    clearErrors(['model_other' as Path<T>, 'vehicle_type' as Path<T>])
    setField('model_id', id, { shouldValidate: true, shouldDirty: true })
  }

  const brandOtherInputId = idPrefix ? `${idPrefix}-brand-other` : 'brand-other'
  const modelOtherInputId = idPrefix ? `${idPrefix}-model-other` : 'model-other'

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start">
      {/* Linha 1 esquerda: Marca do Equipamento + Nome da Marca (se Outro) */}
      <div className="flex flex-col gap-4">
        <ActionDiv
          label="Marca do Equipamento*"
          content={selectContent(brandDisplay, brandHasValue)}
          disabled
          rightIcon={chevronIcon}
          drawerTitle="Marca do Equipamento"
          error={fieldError(errors, 'brand_id')}
          drawerContent={
            <SelectOptionDrawerContent
              key={values.brand_id || 'brand-empty'}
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
            id={brandOtherInputId}
            label="Nome da Marca*"
            placeholder="Informe a marca do equipamento"
            value={values.brand_other ?? ''}
            maxLength={50}
            error={fieldError(errors, 'brand_other')}
            onChange={event =>
              setField('brand_other', event.target.value, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
        )}
      </div>

      {/* Linha 1 direita: Modelo do Equipamento + Nome do Modelo (se Outro) */}
      <div className="flex flex-col gap-4">
        <ActionDiv
          label="Modelo do Equipamento*"
          content={selectContent(
            modelDisplay,
            modelHasValue,
            !modelIsSelectable
          )}
          disabled
          isDisabled={!modelIsSelectable}
          rightIcon={modelIsSelectable ? chevronIcon : undefined}
          drawerTitle="Modelo do Equipamento"
          error={fieldError(errors, 'model_id')}
          drawerContent={
            modelIsSelectable ? (
              <SelectOptionDrawerContent
                key={`${values.brand_id || 'no-brand'}-${values.model_id || 'model-empty'}`}
                name="vehicle-model"
                options={models.map(item => ({
                  label: item.name,
                  value: item.id,
                }))}
                value={values.model_id}
                errorMessage={modelsErrorMessage}
                emptyMessage={modelsEmptyMessage}
                onSelect={handleModelSelect}
                searchPlaceholder="Encontre o modelo desejado"
                emptySearchMessage="Não encontramos nenhum modelo com o nome informado."
                otherOptionValue={OTHER_MODEL_ID}
              />
            ) : undefined
          }
        />
        {modelIsOther && (
          <CustomInput
            id={modelOtherInputId}
            label="Nome do Modelo*"
            placeholder="Informe o modelo do equipamento"
            value={values.model_other ?? ''}
            maxLength={50}
            error={fieldError(errors, 'model_other')}
            onChange={event =>
              setField('model_other', event.target.value, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
        )}
      </div>

      {/* Próxima linha: Tipo de Equipamento (esquerda) | Cor predominante (direita) */}
      <ActionDiv
        label="Tipo de Equipamento*"
        content={selectContent(typeDisplay, typeHasValue, !typeIsSelectable)}
        disabled
        isDisabled={!typeIsSelectable}
        rightIcon={typeIsSelectable ? chevronIcon : undefined}
        drawerTitle="Tipo de Equipamento"
        error={fieldError(errors, 'vehicle_type')}
        drawerContent={
          typeIsSelectable ? (
            <VehicleTypeDrawerContent
              key={values.vehicle_type || 'type-empty'}
              name="vehicle-type"
              value={values.vehicle_type}
              onSelect={type =>
                setField('vehicle_type', type, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            />
          ) : undefined
        }
      />

      <ActionDiv
        label="Cor predominante*"
        content={selectContent(colorDisplay, colorHasValue)}
        disabled
        rightIcon={chevronIcon}
        drawerTitle="Cor predominante"
        error={fieldError(errors, 'color')}
        drawerContent={
          <SelectOptionDrawerContent
            key={values.color || 'color-empty'}
            name="vehicle-color"
            options={colors}
            value={values.color}
            errorMessage={colorsErrorMessage}
            emptyMessage={colorsEmptyMessage}
            onSelect={color =>
              setField('color', color, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
        }
      />
    </div>
  )
}
