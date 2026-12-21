'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { ActionDiv } from '@/app/components/action-div'
import { Breadcrumb } from '@/app/components/breadcrumb'
import { ProfileHeaderWrapper } from '@/app/components/profile-header-wrapper'
import { SquarePenIcon } from '@/assets/icons/square-pen-icon'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { CustomInput } from '@/components/ui/custom/custom-input'
import { useInviteConductorMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import { applyMask } from '@/lib/input-mask'
import { ConductorInvitedDrawer } from './conductor-invited-drawer'
import {
  type ConductorInviteFormData,
  conductorInviteFormSchema,
  toInviteConductorPayload,
} from './schema'

interface ConductorInviteContactInfo {
  phoneDisplay: string
  emailDisplay: string
  phoneHasData?: boolean
  emailHasData?: boolean
  phoneNeedsUpdate?: boolean
  emailNeedsUpdate?: boolean
}

interface ConductorInviteFlowProps {
  vehicleId: string
  contact: ConductorInviteContactInfo
}

export function ConductorInviteFlow({
  vehicleId,
  contact,
}: ConductorInviteFlowProps) {
  const router = useRouter()
  const detailPath = `/carteira/cadmicro/${vehicleId}`
  const invitePath = `/carteira/cadmicro/${vehicleId}/adicionar-condutor`
  const encodedReturnUrl = encodeURIComponent(invitePath)
  const inviteMutation = useInviteConductorMutation(vehicleId)
  const [invitedName, setInvitedName] = useState<string | null>(null)
  const contactNeedsUpdate =
    Boolean(contact.phoneNeedsUpdate) || Boolean(contact.emailNeedsUpdate)

  const form = useForm<ConductorInviteFormData>({
    resolver: zodResolver(conductorInviteFormSchema),
    mode: 'onChange',
    defaultValues: { name: '', cpf: '', phone: '', email: '' },
  })

  const {
    control,
    register,
    formState: { isValid, errors },
    getValues,
    reset,
  } = form

  const isPending = inviteMutation.isPending
  const isSubmitDisabled = !isValid || isPending || contactNeedsUpdate

  const handleSubmit = useCallback(async () => {
    if (contactNeedsUpdate) {
      toast.error('Atualize seu celular e e-mail para continuar o convite')
      return
    }
    const isFormValid = await form.trigger()
    if (!isFormValid) return
    const data = getValues()
    const payload = toInviteConductorPayload(data, vehicleId)
    try {
      const result = await inviteMutation.mutateAsync(payload)
      if (!result.success) {
        toast.error(result.error || 'Não foi possível enviar o convite')
        return
      }
      setInvitedName(data.name.trim())
    } catch {
      toast.error('Não foi possível enviar o convite')
    }
  }, [contactNeedsUpdate, form, getValues, inviteMutation, vehicleId])

  const handleAddAnother = useCallback(() => {
    reset({ name: '', cpf: '', phone: '', email: '' })
    setInvitedName(null)
  }, [reset])

  const crumbs = [
    { label: 'Página inicial', href: '/' },
    { label: 'Documentos/Veículos', href: '/carteira?mobilidade=true' },
    { label: 'Veículo', href: detailPath },
    { label: 'Adicionar condutor' },
  ]

  return (
    <div className="min-h-screen w-full bg-background">
      <ProfileHeaderWrapper title="Outros condutores" />
      <div className="mx-auto max-w-4xl pb-10">
        <Breadcrumb items={crumbs} />
        <div className="flex flex-col px-4 pt-2">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-medium leading-6 text-foreground">
                Outros condutores
              </h1>
              <p className="text-sm font-normal leading-5 text-foreground-light">
                Informe quem, além de você, está autorizado a utilizar esse
                veículo. Os condutores indicados receberão um convite para que o
                uso do equipamento seja habilitado.
              </p>
            </div>

            {contactNeedsUpdate && (
              <div className="flex flex-col gap-4 rounded-2xl bg-card p-4">
                <p className="text-sm font-normal leading-5 text-foreground">
                  Atualize seu celular e e-mail para enviar o convite.
                </p>
                <ActionDiv
                  label="Celular*"
                  content={
                    <span
                      className={
                        !contact.phoneHasData
                          ? 'text-muted-foreground'
                          : undefined
                      }
                    >
                      {contact.phoneDisplay}
                    </span>
                  }
                  disabled
                  optionalLabel={
                    contact.phoneHasData && contact.phoneNeedsUpdate
                      ? 'Atualizar'
                      : undefined
                  }
                  optionalLabelVariant="destructive"
                  rightIcon={
                    <SquarePenIcon className="text-foreground-light" />
                  }
                  redirectLink={`/meu-perfil/informacoes-pessoais/atualizar-telefone?returnUrl=${encodedReturnUrl}`}
                />
                <ActionDiv
                  label="Email*"
                  content={
                    <span
                      className={
                        !contact.emailHasData
                          ? 'text-muted-foreground'
                          : undefined
                      }
                    >
                      {contact.emailDisplay}
                    </span>
                  }
                  disabled
                  optionalLabel={
                    contact.emailHasData && contact.emailNeedsUpdate
                      ? 'Atualizar'
                      : undefined
                  }
                  optionalLabelVariant="destructive"
                  rightIcon={
                    <SquarePenIcon className="text-foreground-light" />
                  }
                  redirectLink={`/meu-perfil/informacoes-pessoais/atualizar-email?returnUrl=${encodedReturnUrl}`}
                />
              </div>
            )}

            <div className="flex flex-col gap-4 rounded-2xl bg-card p-4">
              <CustomInput
                id="conductor-name"
                label="Nome*"
                placeholder="Digite o nome completo"
                className="bg-background shadow-none focus:bg-background"
                error={errors.name?.message}
                disabled={isPending}
                {...register('name')}
              />

              <Controller
                name="cpf"
                control={control}
                render={({ field }) => (
                  <CustomInput
                    id="conductor-cpf"
                    label="CPF*"
                    placeholder="000.000.000-00"
                    inputMode="numeric"
                    className="bg-background shadow-none focus:bg-background"
                    error={errors.cpf?.message}
                    disabled={isPending}
                    value={field.value}
                    onChange={e =>
                      field.onChange(applyMask(e.target.value, 'cpf'))
                    }
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                )}
              />

              <Controller
                name="phone"
                control={control}
                render={({ field }) => (
                  <CustomInput
                    id="conductor-phone"
                    label="Celular*"
                    placeholder="(00) 00000-0000"
                    inputMode="numeric"
                    className="bg-background shadow-none focus:bg-background"
                    error={errors.phone?.message}
                    disabled={isPending}
                    value={field.value}
                    onChange={e =>
                      field.onChange(applyMask(e.target.value, 'phone'))
                    }
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                )}
              />

              <CustomInput
                id="conductor-email"
                label="Email*"
                type="email"
                placeholder="nome@email.com"
                inputMode="email"
                className="bg-background shadow-none focus:bg-background"
                error={errors.email?.message}
                disabled={isPending}
                {...register('email')}
              />
            </div>
          </div>

          <div className="flex gap-2 pt-8">
            <CustomButton
              onClick={() => router.push(detailPath)}
              disabled={isPending}
              size="xl"
              variant="card"
              className="flex-1 shrink"
            >
              Voltar
            </CustomButton>
            <CustomButton
              onClick={handleSubmit}
              disabled={isSubmitDisabled}
              loading={isPending}
              size="xl"
              variant={isSubmitDisabled ? 'card' : 'primary'}
              className="flex-1 shrink"
            >
              Enviar convite
            </CustomButton>
          </div>
        </div>
      </div>

      <ConductorInvitedDrawer
        open={invitedName !== null}
        onOpenChange={open => {
          if (!open) setInvitedName(null)
        }}
        conductorName={invitedName ?? ''}
        onAddAnother={handleAddAnother}
      />
    </div>
  )
}
