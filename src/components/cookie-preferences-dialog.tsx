'use client'

import Link from 'next/link'
import { useState } from 'react'
import { XIcon } from '@/assets/icons'
import { PILL_BUTTON_CLASS } from '@/components/cookie-consent-styles'
import { CustomButton } from '@/components/ui/custom/custom-button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  closeCookiePreferences,
  openCookiePreferences,
} from '@/lib/cookie-consent/browser'
import {
  ALL_ACCEPTED,
  ALL_REJECTED,
  COOKIE_POLICY_ROUTE,
  type CookieConsentCategory,
  type CookieConsentChoices,
  type CookieConsentRecord,
} from '@/lib/cookie-consent/consent'
import { cn } from '@/lib/utils'

/**
 * Painel de preferências de cookies (segundo nível do banner). Fica num
 * arquivo à parte porque é carregado sob demanda pelo `CookieConsent`: o
 * Dialog do Radix só abre num clique e não precisa ir no JS inicial.
 */
interface CookiePreferencesDialogProps {
  open: boolean
  consent: CookieConsentRecord | null
  onSave: (choices: CookieConsentChoices) => void
}

export function CookiePreferencesDialog({
  open,
  consent,
  onSave,
}: CookiePreferencesDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={isOpen =>
        isOpen ? openCookiePreferences() : closeCookiePreferences()
      }
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] max-w-[calc(100%-2rem)] gap-4 overflow-y-auto rounded-2xl border-0 p-4 shadow-lg sm:max-w-[576px]"
      >
        {/* Desmonta ao fechar: as chaves voltam à escolha salva a cada abertura. */}
        <CookiePreferencesForm consent={consent} onSave={onSave} />
      </DialogContent>
    </Dialog>
  )
}

function CookiePreferencesForm({
  consent,
  onSave,
}: Omit<CookiePreferencesDialogProps, 'open'>) {
  const [choices, setChoices] = useState<CookieConsentChoices>({
    analytics: consent?.analytics ?? false,
  })

  const toggle = (category: CookieConsentCategory) => (checked: boolean) =>
    setChoices(current => ({ ...current, [category]: checked }))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <DialogTitle className="text-base font-medium leading-5">
          Preferências de cookies
        </DialogTitle>
        <DialogClose className="flex size-5 shrink-0 cursor-pointer items-center justify-center text-foreground">
          <XIcon className="size-5" />
          <span className="sr-only">Fechar</span>
        </DialogClose>
      </div>

      <DialogDescription className="text-sm leading-5 text-foreground-light">
        Escolha quais cookies o Pref.Rio pode usar. Os necessários ficam sempre
        ativos, porque sem eles o site não funciona. Os demais só são ativados
        com a sua permissão, e você pode mudar a escolha quando quiser. Detalhes
        sobre cada cookie, prazos e seus direitos na{' '}
        <Link
          href={COOKIE_POLICY_ROUTE}
          onClick={closeCookiePreferences}
          className="text-primary underline underline-offset-4 hover:no-underline"
        >
          Política de cookies.
        </Link>
      </DialogDescription>

      <ul className="flex flex-col gap-1.5">
        {CATEGORIES.map(category => (
          <li
            key={category.id}
            className="flex flex-col gap-2 rounded-2xl bg-card p-4"
          >
            <div className="flex items-center justify-between gap-4">
              {category.alwaysActive ? (
                <p className="min-w-0 flex-1 text-sm font-normal leading-5 text-foreground">
                  {category.title}
                </p>
              ) : (
                <Label
                  htmlFor={`cookie-consent-${category.id}`}
                  className="block min-w-0 flex-1 cursor-pointer text-sm font-normal leading-5 text-foreground"
                >
                  {category.title}
                </Label>
              )}
              {category.alwaysActive ? (
                <span className="inline-flex shrink-0 items-center rounded-full bg-secondary px-2 py-1 text-xs font-normal leading-4 text-foreground">
                  Sempre ativos
                </span>
              ) : (
                <Switch
                  id={`cookie-consent-${category.id}`}
                  aria-describedby={`cookie-consent-${category.id}-description`}
                  checked={choices[category.id]}
                  onCheckedChange={toggle(category.id)}
                  className="cookie-preferences-switch shrink-0"
                />
              )}
            </div>
            <p
              id={`cookie-consent-${category.id}-description`}
              className="text-sm leading-5 text-foreground-light"
            >
              {category.description}
            </p>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2">
        <div className="flex gap-1">
          <CustomButton
            variant="secondary"
            size="md"
            onClick={() => onSave(ALL_REJECTED)}
            className={cn(PREFERENCES_BUTTON_CLASS, 'min-w-0 flex-1')}
          >
            Apenas essenciais
          </CustomButton>
          <CustomButton
            variant="secondary"
            size="md"
            onClick={() => onSave(ALL_ACCEPTED)}
            className={cn(PREFERENCES_BUTTON_CLASS, 'min-w-0 flex-1')}
          >
            Aceitar todos
          </CustomButton>
        </div>
        <CustomButton
          variant="primary"
          size="md"
          onClick={() => onSave(choices)}
          className={cn(PREFERENCES_BUTTON_CLASS, 'w-full')}
        >
          Salvar preferências
        </CustomButton>
      </div>
    </div>
  )
}

/** Botões do painel: 44px de altura, como no Figma. */
const PREFERENCES_BUTTON_CLASS = cn(PILL_BUTTON_CLASS, 'h-11 px-5 py-3')

type CategoryInfo =
  | {
      id: 'necessary'
      alwaysActive: true
      title: string
      description: string
    }
  | {
      id: CookieConsentCategory
      alwaysActive: false
      title: string
      description: string
    }

const CATEGORIES: CategoryInfo[] = [
  {
    id: 'necessary',
    alwaysActive: true,
    title: 'Necessários',
    description:
      'Fazem o site funcionar: mantêm seu login, guardam esta escolha de cookies e lembram etapas de formulários e avaliações. Não podem ser desligados aqui.',
  },
  {
    id: 'analytics',
    alwaysActive: false,
    title: 'Análise (Google Analytics)',
    description:
      'Contam visitas e cliques para sabermos quais páginas e serviços são mais usados e onde melhorar. Os dados são tratados pelo Google, inclusive nos Estados Unidos.',
  },
]
