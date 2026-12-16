'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Breadcrumb } from '@/app/components/breadcrumb'
import { ProfileHeaderWrapper } from '@/app/components/profile-header-wrapper'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { CustomInput } from '@/components/ui/custom/custom-input'
import { useInviteConductorMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import { applyMask } from '@/lib/input-mask'
import {
  type ConductorInviteFormData,
  conductorInviteFormSchema,
  toInviteConductorPayload,
} from './schema'

interface ConductorInviteFlowProps {
  vehicleId: string
}

export function ConductorInviteFlow({ vehicleId }: ConductorInviteFlowProps) {
  const router = useRouter()
  const detailPath = `/carteira/cadmicro/${vehicleId}`
  const inviteMutation = useInviteConductorMutation(vehicleId)
  const [invitedName, setInvitedName] = useState<string | null>(
    typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('success') === '1'
      ? 'João da Silva'
      : null
  )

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

  const handleSubmit = useCallback(async () => {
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
  }, [form, getValues, inviteMutation, vehicleId])

  const handleAddAnother = useCallback(() => {
    reset({ name: '', cpf: '', phone: '', email: '' })
    setInvitedName(null)
  }, [reset])

  const handleFinish = useCallback(() => {
    router.push('/carteira?mobilidade=true')
  }, [router])

  const crumbs = [
    { label: 'Página inicial', href: '/' },
    { label: 'Documentos/Veículos', href: '/carteira?mobilidade=true' },
    { label: 'Veículo', href: detailPath },
    { label: 'Adicionar condutor' },
  ]

  if (invitedName !== null) {
    return (
      <div className="flex min-h-svh w-full flex-col bg-background">
        <ProfileHeaderWrapper title="Outros condutores" />
        <Breadcrumb items={crumbs} />
        <div className="flex flex-1 flex-col px-4 pt-2 pb-10 mx-auto w-full max-w-4xl">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-medium leading-8 text-foreground">
              Convite para {invitedName} foi enviado!
            </h1>
            <p className="text-sm font-normal leading-5 text-foreground-light">
              Agora é só aguardar. Assim que a pessoa aceitar o convite você
              será notificado.
            </p>
          </div>
          <div className="mt-auto sm:mt-16 pt-0 flex flex-col gap-2 sm:flex-row">
            <CustomButton
              onClick={handleAddAnother}
              size="xl"
              variant="card"
              className="flex-1 shrink"
            >
              Adicionar condutor
            </CustomButton>
            <CustomButton
              onClick={handleFinish}
              size="xl"
              variant="primary"
              className="flex-1 shrink"
            >
              Finalizar
            </CustomButton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen w-full bg-background">
      <ProfileHeaderWrapper title="Outros condutores" />
      <div className="mx-auto max-w-4xl pb-10">
        <Breadcrumb items={crumbs} />
        <div className="flex flex-col gap-6 px-4 pt-2">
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

          <div className="flex flex-col gap-4 rounded-2xl bg-card p-4">
            <CustomInput
              id="conductor-name"
              label="Nome"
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
                  label="CPF"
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
                  label="Celular"
                  placeholder="(00) 00000-0000"
                  inputMode="numeric"
                  className="bg-background shadow-none focus:bg-background"
                  error={errors.phone?.message}
                  disabled={isPending}
                  value={field.value ?? ''}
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
              label="Email"
              type="email"
              placeholder="nome@email.com"
              inputMode="email"
              className="bg-background shadow-none focus:bg-background"
              error={errors.email?.message}
              disabled={isPending}
              {...register('email')}
            />
          </div>

          <div className="flex gap-2">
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
              disabled={!isValid || isPending}
              loading={isPending}
              size="xl"
              variant="primary"
              className="flex-1 shrink"
            >
              Enviar convite
            </CustomButton>
          </div>
        </div>
      </div>
    </div>
  )
}
