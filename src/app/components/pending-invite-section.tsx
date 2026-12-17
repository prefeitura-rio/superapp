'use client'

import dynamic from 'next/dynamic'
import { useCadmicroInvitations } from '@/hooks/cadmicro/use-cadmicro-invitations'
import { useCadmicroQueryErrorToast } from '@/hooks/cadmicro/use-cadmicro-query-error-toast'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { useAuthStatus } from '@/providers/auth-status-provider'

// Sob demanda: o accordion traz drawer (vaul), confete e accordion do Radix
// (~20 KB) e só aparece para quem está logado com o Cadmicro ligado. Estático,
// ia no JS da home de todo visitante, antes da primeira pintura.
const PendingInviteAccordion = dynamic(() =>
  import('@/app/components/cadmicro/pending-invite-accordion').then(
    mod => mod.PendingInviteAccordion
  )
)

export function PendingInviteSection() {
  const cadmicroEnabled = isFeatureEnabled('cadmicro')
  const { isLoggedIn, isLoading } = useAuthStatus()
  const { data: invitations = [], isError } = useCadmicroInvitations({
    enabled: cadmicroEnabled && Boolean(isLoggedIn && !isLoading),
  })

  useCadmicroQueryErrorToast(
    isError,
    'Não foi possível carregar os convites',
    'cadmicro-invitations-error'
  )

  if (!cadmicroEnabled || isLoading || !isLoggedIn) return null

  return (
    <div className="w-full px-4 pt-2 pb-2">
      <PendingInviteAccordion maxVisible={1} invitations={invitations} />
    </div>
  )
}
