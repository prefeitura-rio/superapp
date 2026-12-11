'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import {
  type InscricaoImobiliariaSchema,
  inscricaoImobiliariaSchema,
} from '@/app/components/divida-ativa/inscricao-schema'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { CustomInput } from '@/components/ui/custom/custom-input'
import {
  completarInscricaoImobiliaria,
  digitarInscricaoImobiliaria,
} from '@/lib/divida-ativa-utils'

/**
 * Campo aberto, só dígitos e sem máscara. O cidadão pode digitar sem os zeros à esquerda:
 * no envio a inscrição é completada até 8 posições (`18` → `00000018`), e é assim que vai
 * para a URL e depois para a API.
 */
export function InscricaoImobiliariaForm() {
  const router = useRouter()

  const {
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<InscricaoImobiliariaSchema>({
    resolver: zodResolver(inscricaoImobiliariaSchema),
    defaultValues: { inscricao: '' },
  })

  const inscricao = watch('inscricao')

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    setValue('inscricao', digitarInscricaoImobiliaria(event.target.value), {
      shouldValidate: false,
    })
  }

  function onSubmit(data: InscricaoImobiliariaSchema) {
    router.push(
      `/divida-ativa/imoveis/novo/confirmar?inscricao=${completarInscricaoImobiliaria(data.inscricao)}`
    )
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-4 px-4"
      noValidate
    >
      <CustomInput
        id="inscricao-imobiliaria"
        aria-label="Inscrição imobiliária"
        placeholder="Escreva aqui"
        inputMode="numeric"
        autoComplete="off"
        value={inscricao}
        onChange={handleChange}
        error={errors.inscricao?.message}
      />

      <p className="text-sm font-normal leading-5 text-foreground-light">
        Ele está no canto superior direito do boleto que você recebeu no
        endereço do imóvel.
        <br />
        Digite somente números, sem pontos ou traços.
      </p>

      <CustomButton
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        disabled={isSubmitting}
        className="mt-4"
      >
        Continuar
      </CustomButton>
    </form>
  )
}
