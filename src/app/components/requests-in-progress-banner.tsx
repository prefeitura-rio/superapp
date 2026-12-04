'use client'

import Link from 'next/link'
import { minhasSolicitacoesHref } from '@/app/(app)/(logged-in)/minhas-solicitacoes/origem'
import { ChevronRightIcon } from '@/assets/icons'
import { useChamadosParaAcompanhar } from '@/hooks/chamados/use-chamados'
import { useAuthStatus } from '@/providers/auth-status-provider'

const CARD_CLASS = 'mx-4 mt-2 h-14.5 shrink-0 rounded-2xl'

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
    <Link href={minhasSolicitacoesHref('salesforce')}>
      <div
        className={`${CARD_CLASS} flex items-center justify-between gap-3 bg-card px-4 cursor-pointer hover:bg-secondary transition-colors`}
      >
        <p className="text-sm text-foreground-light leading-5">
          {before}
          <span className="text-foreground font-normal">{bold}</span>
          {after}
        </p>
        <ChevronRightIcon className="h-4 w-4 text-foreground-light shrink-0" />
      </div>
    </Link>
  )
}
