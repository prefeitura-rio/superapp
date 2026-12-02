'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EditIcon, LogoutIcon, SunIcon, UserIcon, XIcon } from '@/assets/icons'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { buildGlobalMenu, type GlobalMenuLink } from '@/constants/global-menu'
import { buildAuthUrl } from '@/constants/url'
import { useHeaderData } from '@/hooks/use-header-data'
import { useLogout } from '@/hooks/use-logout'
import { isAccessibilityWidgetTarget } from '@/lib/accessibility-widget-target'
import { formatCpf } from '@/lib/format-cpf'
import { cn } from '@/lib/utils'
import { useServerFeatureFlags } from '@/providers/server-feature-flags-provider'

/**
 * Medidas do handoff (componente list-item): linha de 60px, texto
 * text/body/base (14px/20px), ícone de 24px a 12px do texto e divisória
 * embaixo. Itens de seção têm 52px e recuo de 36px (nível 1) ou 56px
 * (nível 2, filhos de outro item).
 */
const rowClassName =
  'flex w-full items-center gap-3 border-b border-border py-5 text-left text-sm leading-5 font-normal text-foreground transition-colors hover:bg-secondary/60 active:bg-secondary/60'

const subRowClassName: Record<NonNullable<GlobalMenuLink['level']>, string> = {
  1: 'py-4 pl-9',
  2: 'py-4 pl-14',
}

interface GlobalMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Só este nó fica inert com o menu aberto. O dialog não é modal: o Radix
 * modal tiraria o clique do VLibras, que vive no body, fora daqui.
 */
const APP_ROOT_ID = 'app-root'

function useInertPageWhileOpen(open: boolean) {
  const restoreRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!open) return
    const root = document.getElementById(APP_ROOT_ID)
    const hadInert = root?.hasAttribute('inert') ?? false
    const previousOverflow = document.body.style.overflow
    root?.setAttribute('inert', '')
    document.body.style.overflow = 'hidden'

    const restore = () => {
      if (!hadInert) root?.removeAttribute('inert')
      document.body.style.overflow = previousOverflow
    }
    restoreRef.current = restore
    return () => {
      restore()
      restoreRef.current = null
    }
  }, [open])

  return () => restoreRef.current?.()
}

function keepOpenForAccessibilityWidget(event: {
  target: EventTarget | null
  preventDefault: () => void
}) {
  // Clique no widget conta como "fora" e fecharia o menu.
  if (isAccessibilityWidgetTarget(event.target)) event.preventDefault()
}

export function GlobalMenu({ open, onOpenChange }: GlobalMenuProps) {
  const { data } = useHeaderData()
  const { isLoggedIn, userName, userCpf, userAvatarUrl, userAvatarName } = data

  const { salesforce } = useServerFeatureFlags()

  const pathname = usePathname()
  const entries = useMemo(
    () => buildGlobalMenu(isLoggedIn, { salesforce }),
    [isLoggedIn, salesforce]
  )
  const close = () => onOpenChange(false)
  const releasePage = useInertPageWhileOpen(open)
  const triggerRef = useRef<HTMLElement | null>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 h-dvh w-screen max-w-none translate-x-0 translate-y-0 gap-0 rounded-none border-0 bg-global-menu-header p-0 shadow-none data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:max-w-none"
        onPointerDownOutside={keepOpenForAccessibilityWidget}
        onInteractOutside={keepOpenForAccessibilityWidget}
        onEscapeKeyDown={event => {
          // Esc fecha o painel de acessibilidade; não o menu junto.
          if (
            document
              .getElementById('a11y-panel')
              ?.classList.contains('a11y-open')
          ) {
            event.preventDefault()
          }
        }}
        onOpenAutoFocus={() => {
          triggerRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null
        }}
        onCloseAutoFocus={event => {
          event.preventDefault()
          // O botão do menu está em #app-root e não recebe foco enquanto inert.
          releasePage()
          triggerRef.current?.focus()
        }}
      >
        <DialogTitle className="sr-only">Menu</DialogTitle>

        <div className="flex h-dvh flex-col">
          <div className="mx-auto w-full max-w-4xl shrink-0 px-4">
            <div className="flex items-center justify-between py-4">
              {isLoggedIn ? (
                <span />
              ) : (
                <a
                  href={buildAuthUrl(pathname ?? '/')}
                  className="rounded-full bg-white/10 px-4 py-2.5 text-sm text-white transition-colors hover:bg-white/20"
                >
                  Faça seu login
                </a>
              )}

              <button
                type="button"
                onClick={close}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
              >
                <XIcon className="h-5 w-5 text-white" />
                <span className="sr-only">Fechar menu</span>
              </button>
            </div>

            {isLoggedIn && (
              <Link
                href="/meu-perfil"
                onClick={close}
                className="flex items-center gap-4 pb-6"
              >
                <div className="relative">
                  <Avatar className="size-15 border-2 border-white/20 bg-card">
                    {userAvatarUrl ? (
                      <AvatarImage
                        src={userAvatarUrl}
                        alt={userAvatarName || 'Avatar do usuário'}
                      />
                    ) : null}
                    <AvatarFallback className="bg-background">
                      <UserIcon className="h-5 w-5 text-primary" />
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-global-menu-accent">
                    <EditIcon className="h-3.5 w-3.5 text-white" />
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="truncate text-xl leading-6 font-medium text-white">
                    {userName}
                  </p>
                  <p className="text-sm text-white/60">{formatCpf(userCpf)}</p>
                </div>
              </Link>
            )}
          </div>

          <div className="mx-auto min-h-0 w-full max-w-4xl flex-1 overflow-y-auto rounded-t-3xl bg-background">
            <nav className="px-4">
              <Accordion type="multiple">
                {entries.map(entry =>
                  entry.kind === 'link' ? (
                    <Link
                      key={entry.id}
                      href={entry.href ?? '#'}
                      onClick={close}
                      className={rowClassName}
                    >
                      {entry.icon}
                      {entry.label}
                    </Link>
                  ) : (
                    <AccordionItem key={entry.id} value={entry.id}>
                      <AccordionTrigger
                        className={cn(
                          rowClassName,
                          'rounded-none hover:no-underline'
                        )}
                        chevronClassName="size-5 shrink-0 translate-y-0 text-primary"
                      >
                        <span className="flex items-center gap-3">
                          {entry.icon}
                          {entry.label}
                        </span>
                      </AccordionTrigger>

                      <AccordionContent className="pb-0">
                        {entry.items.map(item => (
                          <Link
                            key={item.id}
                            href={item.href ?? '#'}
                            onClick={close}
                            className={cn(
                              rowClassName,
                              subRowClassName[item.level ?? 1]
                            )}
                          >
                            {item.label}
                          </Link>
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  )
                )}
              </Accordion>

              <ThemeToggleRow />
              {isLoggedIn && <LogoutRow />}
            </nav>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ThemeToggleRow() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  return (
    <div
      className={cn(
        rowClassName,
        'justify-between hover:bg-transparent active:bg-transparent'
      )}
    >
      <label
        htmlFor="global-menu-theme"
        className="flex cursor-pointer select-none items-center gap-3"
      >
        <SunIcon className="h-6 w-6 shrink-0 text-foreground" />
        Tema claro
      </label>
      <Switch
        id="global-menu-theme"
        className="large-switch"
        checked={mounted ? theme === 'light' : true}
        onCheckedChange={checked => setTheme(checked ? 'light' : 'dark')}
      />
    </div>
  )
}

function LogoutRow() {
  const { logout, isLoading } = useLogout()

  return (
    <button
      type="button"
      onClick={logout}
      disabled={isLoading}
      className={cn(
        rowClassName,
        'cursor-pointer border-b-0 disabled:opacity-50'
      )}
    >
      <LogoutIcon className="h-6 w-6 shrink-0 text-foreground" />
      {isLoading ? 'Saindo...' : 'Sair'}
    </button>
  )
}
