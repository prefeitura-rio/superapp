'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { FileUploadField } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/components/file-upload-field'
import { SelectOptionDrawerContent } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/drawers/select-option-drawer-content'
import { SerialNumberInfoDrawer } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/drawers/serial-number-info-drawer'
import type { VehicleFormData } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/schema'
import { ActionDiv } from '@/app/components/action-div'
import { Breadcrumb } from '@/app/components/breadcrumb'
import { ProfileHeaderWrapper } from '@/app/components/profile-header-wrapper'
import { ChevronDownIcon } from '@/assets/icons/chevron-down-icon'
import { Checkbox } from '@/components/ui/checkbox'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { CustomInput } from '@/components/ui/custom/custom-input'
import {
  useCadmicroVehicleBrands,
  useCadmicroVehicleColors,
  useCadmicroVehicleModels,
} from '@/hooks/cadmicro/use-cadmicro-catalog'
import { useUpdateVehicleMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import { useCadmicroQueryErrorToast } from '@/hooks/cadmicro/use-cadmicro-query-error-toast'
import {
  isOtherBrand,
  isOtherModel,
  OTHER_BRAND_ID,
  OTHER_MODEL_ID,
  VEHICLE_TYPE_LABELS,
  type VehicleType,
} from '@/lib/cadmicro/catalog-constants'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import { cn, formatTitleCase } from '@/lib/utils'
import {
  toEditFormDefaults,
  toUpdateVehiclePayload,
  vehicleEditFormSchema,
} from './schema'

interface OwnerInfo {
  name: string
  cpf: string
  phoneDisplay: string
  emailDisplay: string
  phoneNeedsUpdate?: boolean
  emailNeedsUpdate?: boolean
}

interface VehicleEditFormProps {
  vehicle: VehicleDetail
  ownerInfo: OwnerInfo
}

const chevronIcon = <ChevronDownIcon className="size-6 text-muted-foreground" />

export function VehicleEditForm({ vehicle, ownerInfo }: VehicleEditFormProps) {
  const router = useRouter()
  const updateMutation = useUpdateVehicleMutation(vehicle.id)
  const [isUploadingFiles, setIsUploadingFiles] = useState(false)
  const [serialInfoOpen, setSerialInfoOpen] = useState(false)
  const detailPath = `/carteira/cadmicro/${vehicle.id}`

  const form = useForm<VehicleFormData>({
    resolver: zodResolver(vehicleEditFormSchema),
    defaultValues: toEditFormDefaults(vehicle),
    mode: 'onChange',
  })

  const { setValue, handleSubmit, formState, control } = form
  const values = useWatch({ control }) as VehicleFormData

  // Catalog
  const brandId = values.brand_id ?? ''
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
    'edit-brands-error'
  )
  useCadmicroQueryErrorToast(
    isModelsError,
    'Não foi possível carregar os modelos',
    'edit-models-error'
  )
  useCadmicroQueryErrorToast(
    isColorsError,
    'Não foi possível carregar as cores',
    'edit-colors-error'
  )

  const brands = brandsData ?? []
  const models = modelsData ?? []
  const colors = colorsData ?? []

  const brand = brands.find(b => b.id === values.brand_id)
  const model = models.find(m => m.id === values.model_id)
  const brandIsOther =
    isOtherBrand(values.brand_id ?? '') || Boolean(brand?.isOther)
  const modelIsOther =
    isOtherModel(values.model_id ?? '') || Boolean(model?.isOther)
  const typeIsSelectable = brandIsOther || modelIsOther

  const brandDisplay = brandIsOther
    ? values.brand_other?.trim() || 'Selecionar'
    : brand?.name || 'Selecionar'
  const modelDisplay = !values.brand_id
    ? 'Selecione a marca primeiro'
    : modelIsOther
      ? values.model_other?.trim() || 'Selecionar'
      : model?.name || 'Selecionar'
  const colorDisplay = values.color || 'Selecionar'
  const typeDisplay = values.vehicle_type
    ? VEHICLE_TYPE_LABELS[values.vehicle_type]
    : typeIsSelectable
      ? 'Selecionar'
      : 'Selecione marca e modelo'

  const hasInvoiceSelected = typeof values.has_invoice === 'boolean'
  const hasInvoiceLabel = hasInvoiceSelected
    ? values.has_invoice
      ? 'Sim'
      : 'Não'
    : 'Selecionar'

  const errors = formState.errors

  function set<K extends keyof VehicleFormData>(
    name: K,
    val: VehicleFormData[K]
  ) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setValue(name, val as any, { shouldValidate: true })
  }

  const resetModelAndType = () => {
    set('model_id', '')
    set('model_other', '')
    set('vehicle_type', undefined)
  }

  const onSubmit = handleSubmit(async data => {
    try {
      const result = await updateMutation.mutateAsync(
        toUpdateVehiclePayload(data)
      )
      if (!result.success) {
        toast.error(result.error || 'Não foi possível salvar')
        return
      }
      toast.success('Equipamento atualizado')
      router.push(detailPath)
    } catch {
      toast.error('Não foi possível salvar')
    }
  })

  const isPending = updateMutation.isPending
  const isSaveDisabled = isPending || isUploadingFiles || !formState.isValid

  const catalogEmptyMsg = 'Nenhum resultado encontrado.'
  const brandsErrorMsg =
    !isBrandsPending && isBrandsError
      ? 'Não foi possível carregar as marcas.'
      : undefined
  const modelsErrorMsg =
    !isModelsPending && isModelsError
      ? 'Não foi possível carregar os modelos.'
      : undefined
  const colorsErrorMsg =
    !isColorsPending && isColorsError
      ? 'Não foi possível carregar as cores.'
      : undefined
  const brandsEmptyMsg =
    !isBrandsPending && !isBrandsError ? catalogEmptyMsg : undefined
  const modelsEmptyMsg =
    !isModelsPending && !isModelsError ? catalogEmptyMsg : undefined
  const colorsEmptyMsg =
    !isColorsPending && !isColorsError ? catalogEmptyMsg : undefined

  return (
    <div className="min-h-screen w-full bg-background">
      <ProfileHeaderWrapper title="Editar Equipamento" />
      <div className="mx-auto max-w-4xl pb-10">
        <Breadcrumb
          items={[
            { label: 'Página inicial', href: '/' },
            { label: 'Documentos/Veículos', href: '/carteira?mobilidade=true' },
            { label: 'Veículo', href: detailPath },
            { label: 'Editar Equipamento' },
          ]}
        />

        <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4 pt-2">
          <h1 className="text-2xl font-semibold leading-8 text-foreground">
            Editar Equipamento
          </h1>

          {/* Linha 1: Nome | Proprietário */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <CustomInput
                id="display-name"
                label="Nome do Equipamento*"
                placeholder="Dê um nome ou apelido"
                value={values.display_name}
                maxLength={50}
                error={errors.display_name?.message}
                onChange={e => set('display_name', e.target.value)}
              />
            </div>
            <CustomInput
              id="owner-name"
              label="Proprietário"
              value={
                formatTitleCase(ownerInfo.name) || 'Informação indisponível'
              }
              isEditable={false}
              hint="O equipamento deve ser cadastrado apenas pelo proprietário"
            />
          </div>

          {/* Linha 2: Nº de série | Foto do nº de série — box cinza */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl bg-card p-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <CustomInput
                id="serial-number"
                label="Número de série"
                isRequired
                placeholder="Escreva o número de série"
                value={values.serial_number}
                maxLength={40}
                error={errors.serial_number?.message}
                tooltip="Onde encontrar o número de série"
                onChange={e => set('serial_number', e.target.value)}
              />
              <p className="text-xs font-normal leading-4 text-muted-foreground">
                Não encontrou o número de série? Entre em contato com a SEOP
              </p>
            </div>
            <FileUploadField
              label="Foto do número de série*"
              kind="serial"
              showInfoIcon
              onInfoClick={() => setSerialInfoOpen(true)}
              variant="dropzone"
              description="Para realizar o cadastro, é obrigatório o envio de uma foto do número de série. São aceitos os formatos PNG, JPEG e PDF no tamanho máximo de 7mb."
              buttonLabel="Enviar número de série"
              fileName={values.serial_number_photo_name}
              fileSize={values.serial_number_photo_size}
              fileUrl={values.serial_number_photo_url}
              error={errors.serial_number_photo_url?.message}
              onUploadingChange={setIsUploadingFiles}
              onFileSelect={(file, objectUrl) => {
                set('serial_number_photo_url', objectUrl)
                set('serial_number_photo_name', file.name)
                set('serial_number_photo_size', file.size)
              }}
              onFileRemove={() => {
                set('serial_number_photo_url', '')
                set('serial_number_photo_name', '')
                set('serial_number_photo_size', undefined)
              }}
            />
          </div>

          {/* Linha 3: Possui NF | Upload NF ou Declaração — box cinza */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl bg-card p-4 sm:grid-cols-2">
            {/* Coluna esquerda: dropdown */}
            <ActionDiv
              label="Possui a Nota Fiscal?*"
              content={
                <span
                  className={cn(!hasInvoiceSelected && 'text-muted-foreground')}
                >
                  {hasInvoiceLabel}
                </span>
              }
              disabled
              rightIcon={chevronIcon}
              drawerTitle="Possui a Nota Fiscal?"
              error={errors.has_invoice?.message as string | undefined}
              drawerContent={
                <SelectOptionDrawerContent
                  name="has-invoice"
                  options={[
                    { label: 'Sim', value: 'true' },
                    { label: 'Não', value: 'false' },
                  ]}
                  value={
                    hasInvoiceSelected ? String(values.has_invoice) : undefined
                  }
                  onSelect={value => {
                    const hasInvoice = value === 'true'
                    set('has_invoice', hasInvoice)
                    if (!hasInvoice) {
                      set('invoice_photo_url', '')
                      set('invoice_photo_name', '')
                      set('invoice_photo_size', undefined)
                    }
                  }}
                />
              }
            />

            {/* Coluna direita: upload NF ou declaração */}
            {values.has_invoice === true && (
              <FileUploadField
                label="Nota Fiscal"
                kind="invoice"
                variant="dropzone"
                description="Caso possua, envie um arquivo ou foto da Nota Fiscal. São aceitos os formatos PNG, JPEG e PDF no tamanho máximo de 7mb."
                buttonLabel="Enviar Nota Fiscal"
                fileName={values.invoice_photo_name}
                fileSize={values.invoice_photo_size}
                fileUrl={values.invoice_photo_url}
                error={errors.invoice_photo_url?.message}
                onUploadingChange={setIsUploadingFiles}
                onFileSelect={(file, objectUrl) => {
                  set('invoice_photo_url', objectUrl)
                  set('invoice_photo_name', file.name)
                  set('invoice_photo_size', file.size)
                }}
                onFileRemove={() => {
                  set('invoice_photo_url', '')
                  set('invoice_photo_name', '')
                  set('invoice_photo_size', undefined)
                }}
              />
            )}

            {values.has_invoice === false && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-normal leading-5 text-primary">
                  Declaração de propriedade
                </p>
                <div className="rounded-xl border border-border bg-background p-4 flex flex-col gap-2 text-sm font-normal leading-5 text-foreground-light">
                  <p>Declaro que:</p>
                  <ul className="list-disc pl-4 flex flex-col gap-0.5">
                    <li>
                      sou proprietário(a) ou possuidor(a) legítimo(a) deste
                      veículo;
                    </li>
                    <li>adquiri o veículo de forma lícita;</li>
                    <li>
                      desconheço qualquer origem ilícita do veículo, como furto
                      ou roubo;
                    </li>
                    <li>as informações deste cadastro são verdadeiras.</li>
                  </ul>
                  <p>
                    Estou ciente de que declaração falsa pode configurar crime
                    (art. 299 do Código Penal) e levar ao cancelamento do
                    cadastro, e de que o cadastro não comprova a propriedade do
                    veículo.
                  </p>
                  <div className="flex cursor-pointer items-center gap-3 mt-2">
                    <Checkbox
                      id="self-declaration"
                      checked={values.self_declaration === true}
                      onCheckedChange={checked =>
                        set('self_declaration', checked === true)
                      }
                      className="border-foreground-light"
                    />
                    <label
                      htmlFor="self-declaration"
                      className="cursor-pointer text-sm font-normal leading-5 text-foreground"
                    >
                      Li e concordo com a declaração acima
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Linha 4+5: Cor | Marca / Modelo | Tipo */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start">
            {/* Cor predominante */}
            <ActionDiv
              label="Cor predominante*"
              content={
                <span className={cn(!values.color && 'text-muted-foreground')}>
                  {colorDisplay}
                </span>
              }
              disabled
              rightIcon={chevronIcon}
              drawerTitle="Cor predominante"
              error={errors.color?.message}
              drawerContent={
                <SelectOptionDrawerContent
                  name="vehicle-color"
                  options={colors}
                  value={values.color}
                  errorMessage={colorsErrorMsg}
                  emptyMessage={colorsEmptyMsg}
                  onSelect={color => set('color', color)}
                />
              }
            />

            {/* Marca do Equipamento */}
            <div className="flex flex-col gap-1">
              <ActionDiv
                label="Marca do Equipamento*"
                content={
                  <span
                    className={cn(!values.brand_id && 'text-muted-foreground')}
                  >
                    {brandDisplay}
                  </span>
                }
                disabled
                rightIcon={chevronIcon}
                drawerTitle="Marca do Equipamento"
                error={errors.brand_id?.message || errors.brand_other?.message}
                drawerContent={
                  <SelectOptionDrawerContent
                    name="vehicle-brand"
                    options={brands.map(b => ({ label: b.name, value: b.id }))}
                    value={values.brand_id}
                    errorMessage={brandsErrorMsg}
                    emptyMessage={brandsEmptyMsg}
                    onSelect={id => {
                      set('brand_id', id)
                      if (!isOtherBrand(id)) set('brand_other', '')
                      resetModelAndType()
                    }}
                    searchPlaceholder="Encontre a marca desejada"
                    emptySearchMessage="Não encontramos nenhuma marca com o nome informado."
                    otherOptionValue={OTHER_BRAND_ID}
                  />
                }
              />
              {brandIsOther && (
                <CustomInput
                  id="edit-brand-other"
                  label="Nome da Marca*"
                  placeholder="Dê um nome ou apelido"
                  value={values.brand_other ?? ''}
                  maxLength={50}
                  onChange={event => set('brand_other', event.target.value)}
                />
              )}
            </div>

            {/* Modelo do Equipamento */}
            <div className="flex flex-col gap-1">
              {brandId ? (
                <ActionDiv
                  label="Modelo do Equipamento*"
                  content={
                    <span
                      className={cn(
                        !values.model_id && 'text-muted-foreground'
                      )}
                    >
                      {modelDisplay}
                    </span>
                  }
                  disabled
                  rightIcon={chevronIcon}
                  drawerTitle="Modelo do Equipamento"
                  error={
                    errors.model_id?.message || errors.model_other?.message
                  }
                  drawerContent={
                    <SelectOptionDrawerContent
                      name="vehicle-model"
                      options={models.map(m => ({
                        label: m.name,
                        value: m.id,
                      }))}
                      value={
                        brandIsOther
                          ? values.model_id || OTHER_MODEL_ID
                          : values.model_id
                      }
                      errorMessage={modelsErrorMsg}
                      emptyMessage={modelsEmptyMsg}
                      onSelect={id => {
                        set('model_id', id)
                        if (!isOtherModel(id)) set('model_other', '')
                        if (isOtherModel(id) || brandIsOther) {
                          set('vehicle_type', undefined)
                          return
                        }
                        const m = models.find(x => x.id === id)
                        if (m) set('vehicle_type', m.vehicle_type)
                      }}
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
                  id="edit-model-other"
                  label="Nome do Modelo*"
                  placeholder="Dê um nome ou apelido"
                  value={values.model_other ?? ''}
                  maxLength={50}
                  onChange={event => set('model_other', event.target.value)}
                />
              )}
            </div>

            <ActionDiv
              label="Tipo de Equipamento*"
              content={
                <span
                  className={cn(
                    (!values.vehicle_type || !typeIsSelectable) &&
                      'text-muted-foreground'
                  )}
                >
                  {typeDisplay}
                </span>
              }
              disabled={!typeIsSelectable}
              className={cn(!typeIsSelectable && 'bg-card cursor-not-allowed')}
              rightIcon={typeIsSelectable ? chevronIcon : undefined}
              drawerTitle="Tipo de Equipamento"
              error={errors.vehicle_type?.message}
              drawerContent={
                typeIsSelectable ? (
                  <SelectOptionDrawerContent
                    name="vehicle-type"
                    options={[
                      { label: 'Autopropelido', value: 'autopropelido' },
                      {
                        label: 'Bicicleta elétrica',
                        value: 'bicicleta_eletrica',
                      },
                      { label: 'Ciclomotor', value: 'ciclomotor' },
                    ]}
                    value={values.vehicle_type}
                    onSelect={type => set('vehicle_type', type as VehicleType)}
                  />
                ) : undefined
              }
            />
          </div>

          {/* Linha 6: Foto do equipamento — coluna esquerda em desktop */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FileUploadField
              label="Foto do equipamento*"
              kind="vehicle"
              variant="dropzone"
              description="O envio de uma foto do equipamento é obrigatório. São aceitos os formatos PNG, JPEG e PDF no tamanho máximo de 7mb."
              buttonLabel="Enviar foto"
              fileName={values.vehicle_photo_name}
              fileSize={values.vehicle_photo_size}
              fileUrl={values.vehicle_photo_url}
              error={errors.vehicle_photo_url?.message}
              onUploadingChange={setIsUploadingFiles}
              onFileSelect={(file, objectUrl) => {
                set('vehicle_photo_url', objectUrl)
                set('vehicle_photo_name', file.name)
                set('vehicle_photo_size', file.size)
              }}
              onFileRemove={() => {
                set('vehicle_photo_url', '')
                set('vehicle_photo_name', '')
                set('vehicle_photo_size', undefined)
              }}
            />
          </div>

          {/* Botões */}
          <div className="flex gap-2">
            <CustomButton
              type="button"
              size="xl"
              variant="card"
              className="flex-1 shrink"
              onClick={() => router.push(detailPath)}
              disabled={isPending}
            >
              Voltar
            </CustomButton>
            <CustomButton
              type="submit"
              size="xl"
              variant="primary"
              className="flex-1 shrink"
              loading={isPending}
              disabled={isSaveDisabled}
            >
              Salvar
            </CustomButton>
          </div>
        </form>
      </div>

      <SerialNumberInfoDrawer
        open={serialInfoOpen}
        onOpenChange={setSerialInfoOpen}
      />
    </div>
  )
}
