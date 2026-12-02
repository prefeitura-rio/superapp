'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useEffect, useMemo, useState } from 'react'
import { EditIcon, LogoutIcon, SunIcon, UserIcon, XIcon } from '@/assets/icons'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Switch } from '@/components/ui/switch'
import { buildGlobalMenu, type GlobalMenuLink } from '@/constants/global-menu'
import { buildAuthUrl } from '@/constants/url'
import { setGlobalMenuOpen } from '@/hooks/use-global-menu-open'
import { useHeaderData } from '@/hooks/use-header-data'
import { useLogout } from '@/hooks/use-logout'
import { formatCpf } from '@/lib/format-cpf'
import { cn } from '@/lib/utils'
import { useServerFeatureFlags } from '@/providers/server-feature-flags-provider'

const rowClassName =
  'flex w-full items-center gap-3 border-b border-border py-5 text-left text-sm leading-5 font-normal text-foreground transition-colors hover:bg-secondary/60 active:bg-secondary/60'

const subRowClassName: Record<NonNullable<GlobalMenuLink['level']>, string> = {
  1: 'py-4 pl-9',
  2: 'py-4 pl-14',
}

export default function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>
}) {
  const router = useRouter()
  const { data } = useHeaderData()
  const { isLoggedIn, userName, userCpf, userAvatarUrl, userAvatarName } = data
  const { salesforce } = useServerFeatureFlags()
  const entries = useMemo(
    () => buildGlobalMenu(isLoggedIn, { salesforce }),
    [isLoggedIn, salesforce]
  )

  const [from, setFrom] = useState('/')
  useEffect(() => {
    searchParams.then(p => setFrom(p.from ?? '/'))
  }, [searchParams])

  // O banner de cookies fica por cima do menu: some enquanto ele está na tela
  // e volta quando a pessoa sai dele.
  useEffect(() => {
    setGlobalMenuOpen(true)
    return () => setGlobalMenuOpen(false)
  }, [])

  const close = () => router.back()
  const navigate = (href: string) => {
    router.push(href)
  }

  return (
    <div className="animate-in zoom-in-100 fade-in-0 fixed inset-0 z-50 flex flex-col bg-global-menu-header duration-200">
      <div className="mx-auto w-full max-w-4xl shrink-0 px-4">
        <div className="flex items-center justify-between py-4">
          {isLoggedIn ? (
            <span />
          ) : (
            <a
              href={buildAuthUrl(from)}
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
          <button
            type="button"
            onClick={() => navigate('/meu-perfil')}
            className="flex w-full items-center gap-4 pb-6 text-left"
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
          </button>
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
