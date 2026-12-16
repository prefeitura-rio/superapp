'use client'

import Link from 'next/link'
import { useEffect, useMemo } from 'react'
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

  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      {visibleInvites.map(invite => (
        <Link
          key={invite.id}
          href={`/carteira/cadmicro/convite/${invite.id}?vehicleId=${invite.vehicleId}&inviter=${encodeURIComponent(invite.inviterDisplayName)}`}
          className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-card/80"
        >
          <p className="text-sm font-normal leading-5 tracking-normal text-foreground">
            Você recebeu um convite de{' '}
            <span className="font-medium">{invite.inviterDisplayName}</span>{' '}
            para ser condutor de um equipamento
          </p>
          <ChevronRightIcon className="size-5 shrink-0 text-foreground" />
        </Link>
      ))}
    </div>
  )
}
