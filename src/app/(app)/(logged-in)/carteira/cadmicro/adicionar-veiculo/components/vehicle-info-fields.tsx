'use client'

import { useState } from 'react'
import type { FieldErrors, UseFormReturn } from 'react-hook-form'
import { useWatch } from 'react-hook-form'
import { ActionDiv } from '@/app/components/action-div'
import { ChevronDownIcon } from '@/assets/icons/chevron-down-icon'
import { SquarePenIcon } from '@/assets/icons/square-pen-icon'
import { Checkbox } from '@/components/ui/checkbox'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { CustomInput } from '@/components/ui/custom/custom-input'
import { DateInput } from '@/components/ui/custom/date-input'
import { minBirthDateInputValue, todayDateInputValue } from '@/lib/birth-date'
import { formatTitleCase } from '@/lib/utils'
import { SelectOptionDrawerContent } from '../drawers/select-option-drawer-content'
import { SerialNumberInfoDrawer } from '../drawers/serial-number-info-drawer'
import { FileUploadField } from './file-upload-field'

export interface VehicleInfoFormValues {
  display_name: string
  serial_number: string
  serial_number_photo_url: string
  serial_number_photo_name?: string
  serial_number_photo_size?: number
  has_invoice: boolean | null
  invoice_photo_url?: string
  invoice_photo_name?: string
  invoice_photo_size?: number
  self_declaration: boolean
  birth_date?: string
}

interface VehicleInfoFieldsProps<T extends VehicleInfoFormValues> {
  form: UseFormReturn<T>
  ownerName: string
  phoneDisplay: string
  emailDisplay: string
  returnUrl: string
  phoneHasData?: boolean
  emailHasData?: boolean
  phoneNeedsUpdate?: boolean
  emailNeedsUpdate?: boolean
  requiresBirthDate?: boolean
  onUploadingChange?: (isUploading: boolean) => void
  onBack?: () => void
  onContinue?: () => void
  continueDisabled?: boolean
  continueLoading?: boolean
}

const HAS_INVOICE_OPTIONS = [
  { label: 'Sim', value: 'true' },
  { label: 'Não', value: 'false' },
]

function fieldError<T extends VehicleInfoFormValues>(
  errors: FieldErrors<T>,
  name: keyof VehicleInfoFormValues
) {
  return (errors as FieldErrors<VehicleInfoFormValues>)[name]?.message as
    | string
    | undefined
}

export function VehicleInfoFields<T extends VehicleInfoFormValues>({
  form,
  ownerName,
  phoneDisplay,
  emailDisplay,
  returnUrl,
  phoneHasData = false,
  emailHasData = false,
  phoneNeedsUpdate = false,
  emailNeedsUpdate = false,
  requiresBirthDate = false,
  onUploadingChange,
  onBack,
  onContinue,
  continueDisabled,
  continueLoading,
}: VehicleInfoFieldsProps<T>) {
  const { setValue, formState, control } = form
  const values = useWatch({ control }) as VehicleInfoFormValues
  const errors = formState.errors
  const [serialInfoOpen, setSerialInfoOpen] = useState(false)

  const encodedReturnUrl = encodeURIComponent(returnUrl)

  const hasInvoiceSelected = typeof values.has_invoice === 'boolean'
  const hasInvoiceLabel = hasInvoiceSelected
    ? values.has_invoice
      ? 'Sim'
      : 'Não'
    : 'Selecionar'

  const chevronIcon = (
    <ChevronDownIcon className="size-6 text-muted-foreground" />
  )

  return (
    <div className="w-full px-4 pb-6">
      {/* Grid: 1 col mobile, 2 col desktop */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Proprietário — sempre col esquerda */}
        <CustomInput
          id="owner-name"
          label="Proprietário"
          value={formatTitleCase(ownerName) || 'Informação indisponível'}
          isEditable={false}
          hint="O equipamento deve ser cadastrado apenas pelo proprietário"
        />

        {/* Nome do Equipamento — sempre col direita */}
        <CustomInput
          id="display-name"
          label="Nome do Equipamento*"
          placeholder="Dê um nome ou apelido"
          value={values.display_name}
          maxLength={50}
          error={fieldError(errors, 'display_name')}
          hint="Sugestões: Bike da Maria, Patinete do trabalho, Bicicleta elétrica"
          onChange={event =>
            setValue('display_name' as never, event.target.value as never, {
              shouldValidate: true,
            })
          }
        />

        {/* Data de nascimento — só quando o cidadão não tem data salva */}
        {requiresBirthDate && (
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label
              htmlFor="birth-date"
              className="text-sm font-normal text-primary"
            >
              Data de nascimento*
            </label>
            <DateInput
              id="birth-date"
              min={minBirthDateInputValue()}
              max={todayDateInputValue()}
              value={values.birth_date ?? ''}
              error={fieldError(errors, 'birth_date')}
              onChange={event =>
                setValue('birth_date' as never, event.target.value as never, {
                  shouldValidate: true,
                })
              }
            />
          </div>
        )}

        {/* Celular */}
        <ActionDiv
          label="Celular"
          content={
            <span
              className={!phoneHasData ? 'text-muted-foreground' : undefined}
            >
              {phoneDisplay}
            </span>
          }
          disabled={!phoneHasData}
          optionalLabel={
            phoneHasData && phoneNeedsUpdate ? 'Atualizar' : undefined
          }
          optionalLabelVariant="destructive"
          rightIcon={<SquarePenIcon className="text-foreground-light" />}
          redirectLink={`/meu-perfil/informacoes-pessoais/atualizar-telefone?returnUrl=${encodedReturnUrl}`}
        />

        {/* Email */}
        <ActionDiv
          label="Email"
          content={
            <span
              className={!emailHasData ? 'text-muted-foreground' : undefined}
            >
              {emailDisplay}
            </span>
          }
          disabled={!emailHasData}
          optionalLabel={
            emailHasData && emailNeedsUpdate ? 'Atualizar' : undefined
          }
          optionalLabelVariant="destructive"
          rightIcon={<SquarePenIcon className="text-foreground-light" />}
          redirectLink={`/meu-perfil/informacoes-pessoais/atualizar-email?returnUrl=${encodedReturnUrl}`}
        />

        {/* Nº série (esq) | Possui NF (dir) */}
        <CustomInput
          id="serial-number"
          label="Número de série*"
          placeholder="Escreva o número de série"
          value={values.serial_number}
          maxLength={40}
          error={fieldError(errors, 'serial_number')}
          hint="Não encontrou o número de série? Entre em contato com a SEOP"
          tooltip="Onde encontrar o número de série"
          onTooltipClick={() => setSerialInfoOpen(true)}
          onChange={event =>
            setValue('serial_number' as never, event.target.value as never, {
              shouldValidate: true,
            })
          }
        />

        <ActionDiv
          label="Possui a Nota Fiscal?*"
          content={
            <span
              className={
                !hasInvoiceSelected ? 'text-muted-foreground' : undefined
              }
            >
              {hasInvoiceLabel}
            </span>
          }
          disabled
          rightIcon={chevronIcon}
          drawerTitle="Possui a Nota Fiscal?"
          error={fieldError(errors, 'has_invoice')}
          drawerContent={
            <SelectOptionDrawerContent
              name="has-invoice"
              options={HAS_INVOICE_OPTIONS}
              value={
                hasInvoiceSelected ? String(values.has_invoice) : undefined
              }
              onSelect={value => {
                const hasInvoice = value === 'true'
                setValue('has_invoice' as never, hasInvoice as never, {
                  shouldValidate: true,
                })
                if (!hasInvoice) {
                  setValue('invoice_photo_url' as never, '' as never, {
                    shouldValidate: true,
                  })
                  setValue('invoice_photo_name' as never, '' as never, {
                    shouldValidate: true,
                  })
                  setValue('invoice_photo_size' as never, undefined as never, {
                    shouldValidate: true,
                  })
                }
              }}
            />
          }
        />

        {/* NF upload / declaração — col 2 desktop (sm:order-4), logo após dropdown no mobile */}
        {values.has_invoice === true && (
          <div className="sm:order-4">
            <FileUploadField
              label="Nota Fiscal"
              kind="invoice"
              variant="dropzone"
              description="Caso possua, envie um arquivo ou foto da Nota Fiscal. São aceitos os formatos PNG, JPEG e PDF no tamanho máximo de 7mb."
              buttonLabel="Enviar Nota Fiscal"
              fileName={values.invoice_photo_name}
              fileSize={values.invoice_photo_size}
              fileUrl={values.invoice_photo_url}
              error={fieldError(errors, 'invoice_photo_url')}
              onUploadingChange={onUploadingChange}
              onFileSelect={(file, objectUrl) => {
                setValue('invoice_photo_url' as never, objectUrl as never, {
                  shouldValidate: true,
                })
                setValue('invoice_photo_name' as never, file.name as never, {
                  shouldValidate: true,
                })
                setValue('invoice_photo_size' as never, file.size as never, {
                  shouldValidate: true,
                })
              }}
              onFileRemove={() => {
                setValue('invoice_photo_url' as never, '' as never, {
                  shouldValidate: true,
                })
                setValue('invoice_photo_name' as never, '' as never, {
                  shouldValidate: true,
                })
                setValue('invoice_photo_size' as never, undefined as never, {
                  shouldValidate: true,
                })
              }}
            />
          </div>
        )}

        {values.has_invoice === false && (
          <div className="flex flex-col gap-2 sm:order-4">
            <p className="text-sm font-normal leading-5 text-primary">
              Declaração de propriedade
            </p>
            <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-2 text-sm font-normal leading-5 text-foreground-light">
              <p>Declaro que:</p>
              <ul className="list-disc pl-4 flex flex-col gap-0.5">
                <li>
                  sou proprietário(a) ou possuidor(a) legítimo(a) deste veículo;
                </li>
                <li>adquiri o veículo de forma lícita;</li>
                <li>
                  desconheço qualquer origem ilícita do veículo, como furto ou
                  roubo;
                </li>
                <li>as informações deste cadastro são verdadeiras.</li>
              </ul>
              <p>
                Estou ciente de que declaração falsa pode configurar crime (art.
                299 do Código Penal) e levar ao cancelamento do cadastro, e de
                que o cadastro não comprova a propriedade do veículo.
              </p>
              <div className="flex cursor-pointer items-center gap-3 mt-2">
                <Checkbox
                  id="self-declaration"
                  checked={values.self_declaration === true}
                  onCheckedChange={checked =>
                    setValue(
                      'self_declaration' as never,
                      (checked === true) as never,
                      { shouldValidate: true }
                    )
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
              {fieldError(errors, 'self_declaration') && (
                <p className="text-sm text-destructive">
                  {fieldError(errors, 'self_declaration')}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Foto nº série — col 1 desktop (sm:order-3), após NF/declaração no mobile */}
        <div className="sm:order-3">
          <FileUploadField
            label="Foto do número de série*"
            kind="serial"
            variant="dropzone"
            description="Para realizar o cadastro, é obrigatório o envio de uma foto do número de série. São aceitos os formatos PNG, JPEG e PDF no tamanho máximo de 7mb."
            buttonLabel="Enviar número de série"
            fileName={values.serial_number_photo_name}
            fileSize={values.serial_number_photo_size}
            fileUrl={values.serial_number_photo_url}
            error={fieldError(errors, 'serial_number_photo_url')}
            onUploadingChange={onUploadingChange}
            onFileSelect={(file, objectUrl) => {
              setValue('serial_number_photo_url' as never, objectUrl as never, {
                shouldValidate: true,
              })
              setValue(
                'serial_number_photo_name' as never,
                file.name as never,
                {
                  shouldValidate: true,
                }
              )
              setValue(
                'serial_number_photo_size' as never,
                file.size as never,
                {
                  shouldValidate: true,
                }
              )
            }}
            onFileRemove={() => {
              setValue('serial_number_photo_url' as never, '' as never, {
                shouldValidate: true,
              })
              setValue('serial_number_photo_name' as never, '' as never, {
                shouldValidate: true,
              })
              setValue(
                'serial_number_photo_size' as never,
                undefined as never,
                {
                  shouldValidate: true,
                }
              )
            }}
          />
        </div>

        {values.has_invoice === null && <div className="sm:order-4" />}
      </div>

      {onBack !== undefined && onContinue !== undefined && (
        <div className="mt-4 flex gap-2">
          <CustomButton
            onClick={onBack}
            size="lg"
            fullWidth
            variant="card"
            className="flex-1 sm:flex-none sm:w-auto"
          >
            Voltar
          </CustomButton>
          <CustomButton
            onClick={onContinue}
            disabled={continueDisabled}
            loading={continueLoading}
            size="lg"
            fullWidth
            variant={continueDisabled ? 'card' : 'primary'}
            className="flex-1 sm:flex-none sm:w-auto"
          >
            Continuar
          </CustomButton>
        </div>
      )}

      <SerialNumberInfoDrawer
        open={serialInfoOpen}
        onOpenChange={setSerialInfoOpen}
      />
    </div>
  )
}
