'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { FileUploadField } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/components/file-upload-field'
import { VehicleCatalogFields } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/components/vehicle-catalog-fields'
import { SelectOptionDrawerContent } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/drawers/select-option-drawer-content'
import { SerialNumberInfoDrawer } from '@/app/(app)/(logged-in)/carteira/cadmicro/adicionar-veiculo/drawers/serial-number-info-drawer'
import { ActionDiv } from '@/app/components/action-div'
import { Breadcrumb } from '@/app/components/breadcrumb'
import { ProfileHeaderWrapper } from '@/app/components/profile-header-wrapper'
import { ChevronDownIcon } from '@/assets/icons/chevron-down-icon'
import { Checkbox } from '@/components/ui/checkbox'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { CustomInput } from '@/components/ui/custom/custom-input'
import { useUpdateVehicleMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import type { VehicleDetail } from '@/lib/cadmicro/types'
import { cn, formatTitleCase } from '@/lib/utils'
import {
  toEditFormDefaults,
  toUpdateVehiclePayload,
  type VehicleEditFormData,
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

  const form = useForm<VehicleEditFormData>({
    resolver: zodResolver(vehicleEditFormSchema),
    defaultValues: toEditFormDefaults(vehicle),
    mode: 'onChange',
  })

  const { setValue, handleSubmit, formState, control } = form
  const values = useWatch({ control }) as VehicleEditFormData

  const hasInvoiceSelected = typeof values.has_invoice === 'boolean'
  const hasInvoiceLabel = hasInvoiceSelected
    ? values.has_invoice
      ? 'Sim'
      : 'Não'
    : 'Selecionar'

  const errors = formState.errors

  function set<K extends keyof VehicleEditFormData>(
    name: K,
    val: VehicleEditFormData[K]
  ) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setValue(name, val as any, { shouldValidate: true })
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
  const isFormValid = vehicleEditFormSchema.safeParse(values).success
  const isSaveDisabled = isPending || isUploadingFiles || !isFormValid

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

          {/* Linha 2: Nº de série | Foto do nº de série — box cinza só no desktop */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:rounded-2xl sm:bg-card sm:p-4">
            <CustomInput
              id="serial-number"
              label="Número de série*"
              placeholder="Escreva o número de série"
              value={values.serial_number}
              maxLength={40}
              error={errors.serial_number?.message}
              hint="Não encontrou o número de série? Entre em contato com a SEOP"
              tooltip="Onde encontrar o número de série"
              onTooltipClick={() => setSerialInfoOpen(true)}
              className="bg-background shadow-none focus:bg-background"
              onChange={e => set('serial_number', e.target.value)}
            />
            <FileUploadField
              label="Foto do número de série*"
              kind="serial"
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

          {/* Linha 3: Possui NF — box cinza só no desktop */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start sm:rounded-2xl sm:bg-card sm:p-4">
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
              className="bg-background"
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
                label="Nota Fiscal*"
                kind="invoice"
                variant="dropzone"
                description="Envie um arquivo ou foto da Nota Fiscal. São aceitos os formatos PNG, JPEG e PDF no tamanho máximo de 7mb."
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
                  Declaração de propriedade*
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

          {/* Linha 4+5: Marca | Modelo (+ Nome da Marca / Nome do Modelo) / Tipo | Cor */}
          <VehicleCatalogFields
            form={form}
            toastIdPrefix="edit"
            idPrefix="edit"
          />

          {/* Linha 6: Foto do equipamento — coluna esquerda em desktop */}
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
          <div className="mt-4 flex w-full gap-2">
            <CustomButton
              type="button"
              size="xl"
              fullWidth
              variant="card"
              className="flex-1"
              onClick={() => router.push(detailPath)}
              disabled={isPending}
            >
              Voltar
            </CustomButton>
            <CustomButton
              type="submit"
              size="xl"
              fullWidth
              variant={isSaveDisabled ? 'card' : 'primary'}
              className="flex-1"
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
