'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useState } from 'react'
import { PILL_BUTTON_CLASS } from '@/components/cookie-consent-styles'
import { Card, CardContent } from '@/components/ui/card'
import { CustomButton } from '@/components/ui/custom/custom-button'
import {
  useCookieConsent,
  useCookiePreferencesOpen,
} from '@/hooks/use-cookie-consent'
import { useIsGlobalMenuOpen } from '@/hooks/use-global-menu-open'
import {
  closeCookiePreferences,
  saveCookieConsent,
} from '@/lib/cookie-consent/browser'
import {
  ALL_ACCEPTED,
  ALL_REJECTED,
  COOKIE_POLICY_ROUTE,
  type CookieConsentChoices,
} from '@/lib/cookie-consent/consent'
import { COOKIE_BANNER_PENDING_ATTRIBUTE } from '@/lib/cookie-consent/pre-paint'
import { reloadPage } from '@/lib/cookie-consent/reload'
import { cn } from '@/lib/utils'

// Sob demanda: o painel (Dialog do Radix, ~16 KB) só abre num clique.
const CookiePreferencesDialog = dynamic(() =>
  import('@/components/cookie-preferences-dialog').then(
    mod => mod.CookiePreferencesDialog
  )
)

interface CookieConsentProps {
  className?: string
}

/**
 * Banner de cookies (primeiro nível) e painel de preferências (segundo nível),
 * seguindo o Guia de Cookies da ANPD:
 * - nada além dos cookies necessários roda antes da escolha;
 * - "Apenas essenciais" fica sempre visível no primeiro nível, ao lado
 *   de "Aceitar todos";
 * - no painel, "Apenas essenciais" e "Aceitar todos" ficam lado a lado;
 *   "Salvar preferências" confirma a escolha do interruptor;
 * - com uma única categoria opcional (Análise), o banner não tem
 *   "Personalizar": o painel é aberto por "Preferências de cookies" no rodapé
 *   e na Política de cookies. Se surgir outra categoria, volte o botão;
 * - cada categoria é escolhida separadamente e começa desligada;
 * - a escolha pode ser revista a qualquer momento, e revogar apaga os cookies
 *   dos terceiros.
 */
export function CookieConsent({ className }: CookieConsentProps) {
  const consent = useCookieConsent()
  const isPreferencesOpen = useCookiePreferencesOpen()
  // Com o menu global (modal) aberto, o banner não recebe cliques: o toque
  // cairia no item do menu por baixo. Fica oculto e volta ao fechar o menu.
  // Com o painel de preferências aberto, o banner ficaria por cima dele.
  const isGlobalMenuOpen = useIsGlobalMenuOpen()
  // O painel só é baixado na primeira abertura e depois fica montado, para a
  // animação de fechar continuar funcionando.
  const [hasOpenedPreferences, setHasOpenedPreferences] = useState(false)
  if (isPreferencesOpen && !hasOpenedPreferences) {
    setHasOpenedPreferences(true)
  }

  const save = useCallback((choices: CookieConsentChoices) => {
    const { revoked } = saveCookieConsent(choices)
    closeCookiePreferences()
    // O GA já carregado só sai da página recarregando.
    if (revoked.length > 0) reloadPage()
  }, [])

  return (
    <>
      {/* `undefined` = servidor e hidratação: o banner vai no HTML e o script
          de `pre-paint.ts` o esconde antes da pintura para quem já escolheu. */}
      {consent === null || consent === undefined ? (
        <CookieBanner
          pending={consent === undefined}
          className={cn(
            (isGlobalMenuOpen || isPreferencesOpen) && 'hidden',
            className
          )}
          onAcceptAll={() => save(ALL_ACCEPTED)}
          onRejectAll={() => save(ALL_REJECTED)}
        />
      ) : null}
      {hasOpenedPreferences ? (
        <CookiePreferencesDialog
          open={isPreferencesOpen}
          consent={consent ?? null}
          onSave={save}
        />
      ) : null}
    </>
  )
}

interface CookieBannerProps {
  className?: string
  /** Ainda sem ler o cookie (HTML do servidor e hidratação). */
  pending: boolean
  onAcceptAll: () => void
  onRejectAll: () => void
}

function CookieBanner({
  className,
  pending,
  onAcceptAll,
  onRejectAll,
}: CookieBannerProps) {
  return (
    <div
      role="region"
      aria-label="Consentimento de cookies"
      {...(pending ? { [COOKIE_BANNER_PENDING_ATTRIBUTE]: '' } : {})}
      // Sem fade-in: o banner começaria invisível e o navegador só contaria o
      // LCP depois da animação. A entrada fica só no deslocamento.
      className={cn(
        'fixed z-51! left-1/2 bottom-4 -translate-x-1/2 w-full sm:max-w-4xl animate-in slide-in-from-bottom-4 duration-700',
        className
      )}
    >
      <Card className="mx-3 p-0 py-3 shadow-lg">
        <CardContent className="flex flex-col gap-4 p-0 px-3.5">
          {/* Só finalidades reais: o Pref.Rio não usa cookies de publicidade. */}
          <p className="text-xs text-muted-foreground sm:text-sm">
            Usamos cookies necessários para o site funcionar e, só com a sua
            permissão, cookies de análise (Google Analytics) para entender como
            o site é usado. Saiba mais na nossa{' '}
            <Link
              href={COOKIE_POLICY_ROUTE}
              className="text-primary underline underline-offset-4 hover:no-underline"
            >
              Política de Cookies
            </Link>
            .
          </p>
          <div className={BANNER_ACTIONS_GRID_CLASS}>
            <CustomButton
              variant="secondary"
              size="md"
              onClick={onRejectAll}
              className={cn(PILL_BUTTON_CLASS, 'min-w-0')}
            >
              Apenas essenciais
            </CustomButton>
            <CustomButton
              variant="primary"
              size="md"
              onClick={onAcceptAll}
              className={cn(PILL_BUTTON_CLASS, 'min-w-0')}
            >
              Aceitar todos
            </CustomButton>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export { PILL_BUTTON_CLASS }

/** Banner: os dois botões lado a lado, no celular e no desktop. */
const BANNER_ACTIONS_GRID_CLASS = 'grid grid-cols-2 gap-2'
