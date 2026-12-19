'use client'

import Link from 'next/link'
import { useEffect, useMemo } from 'react'
import {
  HOME_ALERT_CARD_CLASS,
  HOME_ALERT_CARD_ICON_CLASS,
  HOME_ALERT_CARD_TEXT_CLASS,
} from '@/app/components/home-alert-card'
import { ChevronRightIcon } from '@/assets/icons'
import type { PendingConductorInvite } from '@/lib/cadmicro/types'
import { cn } from '@/lib/utils'

interface PendingInviteAccordionProps {
  className?: string
  maxVisible?: number
  invitations?: PendingConductorInvite[]
  onInvitesChange?: (count: number) => void
}

export function PendingInviteAccordion({
  className,
  maxVisible,
  invitations = [],
  onInvitesChange,
}: PendingInviteAccordionProps) {
  const visibleInvites = useMemo(() => {
    if (maxVisible == null) return invitations
    return invitations.slice(0, maxVisible)
  }, [invitations, maxVisible])

  useEffect(() => {
    onInvitesChange?.(invitations.length)
  }, [invitations.length, onInvitesChange])

  if (invitations.length === 0) return null

  const hiddenCount =
    maxVisible != null ? invitations.length - visibleInvites.length : 0

  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      {visibleInvites.map(invite => (
        <Link
          key={invite.id}
          href={`/carteira/cadmicro/convite/${invite.id}?vehicleId=${invite.vehicleId}&inviter=${encodeURIComponent(invite.inviterDisplayName)}`}
          className={HOME_ALERT_CARD_CLASS}
        >
          <p className={HOME_ALERT_CARD_TEXT_CLASS}>
            Você recebeu um convite de{' '}
            <span className="font-medium">{invite.inviterDisplayName}</span>{' '}
            para ser condutor de um equipamento
          </p>
          <ChevronRightIcon className={HOME_ALERT_CARD_ICON_CLASS} />
        </Link>
      ))}
      {hiddenCount > 0 && (
        <Link
          href="/carteira?mobilidade=true"
          className={HOME_ALERT_CARD_CLASS}
        >
          <p className={HOME_ALERT_CARD_TEXT_CLASS}>
            +{hiddenCount} convite{hiddenCount > 1 ? 's' : ''} pendente
            {hiddenCount > 1 ? 's' : ''}
          </p>
          <ChevronRightIcon className={HOME_ALERT_CARD_ICON_CLASS} />
        </Link>
      )}
    </div>
  )
}
