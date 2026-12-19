'use client'

import Link from 'next/link'
import { minhasSolicitacoesHref } from '@/app/(app)/(logged-in)/minhas-solicitacoes/origem'
import {
  HOME_ALERT_CARD_CLASS,
  HOME_ALERT_CARD_ICON_CLASS,
  HOME_ALERT_CARD_TEXT_CLASS,
} from '@/app/components/home-alert-card'
import { ChevronRightIcon } from '@/assets/icons'
import { useChamadosParaAcompanhar } from '@/hooks/chamados/use-chamados'
import { cn } from '@/lib/utils'
import { useAuthStatus } from '@/providers/auth-status-provider'

export default function RequestsInProgressBanner() {
  const { isLoggedIn } = useAuthStatus()
  // Mesma query da lista de Minhas Solicitações: o cache é um só.
  const { data: count } = useChamadosParaAcompanhar({
    enabled: isLoggedIn === true,
  })

  // Sem skeleton enquanto a sessão e a contagem carregam. A home sai do CDN
  // sem saber quem está logado, e o banner só aparece para logado com algo a
  // acompanhar: um skeleton aqui sumia para quase todo mundo e empurrava a
  // página inteira para cima, o que estourava o CLS. Assim, só quem tem
  // solicitações vê o banner entrar, uma vez.
  if (!isLoggedIn || !count) return null

  const label =
    count === 1
      ? 'Você possui **1 solicitação** para acompanhar.'
      : `Você possui **${count} solicitações** para acompanhar.`

  const [before, bold, after] = label.split('**')

  return (
    // A contagem é só do novo 1746 (Salesforce): abre nessa origem.
    <div className="mx-4 mt-2">
      <Link
        href={minhasSolicitacoesHref('salesforce')}
        className={cn(HOME_ALERT_CARD_CLASS, 'cursor-pointer')}
      >
        <p className={HOME_ALERT_CARD_TEXT_CLASS}>
          {before}
          <span className="font-medium">{bold}</span>
          {after}
        </p>
        <ChevronRightIcon className={HOME_ALERT_CARD_ICON_CLASS} />
      </Link>
    </div>
  )
}
