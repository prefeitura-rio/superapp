'use client'

import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { AcceptInviteDrawer } from '@/app/components/cadmicro/accept-invite-drawer'
import { DeclineInviteDrawer } from '@/app/components/cadmicro/decline-invite-drawer'
import { VehicleInviteAcceptedDrawer } from '@/app/components/cadmicro/vehicle-invite-accepted-drawer'
import { ChevronRightIcon } from '@/assets/icons'
import { useRespondInvitationMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import type { PendingConductorInvite } from '@/lib/cadmicro/types'
import { cn } from '@/lib/utils'

interface PendingInviteAccordionProps {
  className?: string
  /** When set, only the N most recent invites are shown (e.g. 1 on home). */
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
  const respondMutation = useRespondInvitationMutation()
  const [selectedInvite, setSelectedInvite] =
    useState<PendingConductorInvite | null>(null)
  const [isAcceptOpen, setIsAcceptOpen] = useState(false)
  const [isDeclineOpen, setIsDeclineOpen] = useState(false)
  const [isSuccessOpen, setIsSuccessOpen] = useState(false)

  const isAccepting =
    respondMutation.isPending &&
    respondMutation.variables?.status === 'accepted'
  const isDeclining =
    respondMutation.isPending &&
    respondMutation.variables?.status === 'rejected'

  const visibleInvites = useMemo(() => {
    if (maxVisible == null) return invitations
    return invitations.slice(0, maxVisible)
  }, [invitations, maxVisible])

  useEffect(() => {
    onInvitesChange?.(invitations.length)
  }, [invitations.length, onInvitesChange])

  function handleAcceptClick(invite: PendingConductorInvite) {
    setSelectedInvite(invite)
    setIsAcceptOpen(true)
  }

  async function handleAcceptConfirm() {
    if (!selectedInvite) return

    try {
      const result = await respondMutation.mutateAsync({
        conductorId: selectedInvite.id,
        status: 'accepted',
        vehicleId: selectedInvite.vehicleId,
      })
      if (!result.success) {
        toast.error(result.error || 'Não foi possível aceitar o convite.')
        return
      }
      setIsAcceptOpen(false)
      setSelectedInvite(null)
      setIsSuccessOpen(true)
    } catch {
      toast.error('Não foi possível aceitar o convite. Tente novamente.')
    }
  }

  async function handleDeclineConfirm() {
    if (!selectedInvite) return

    try {
      const result = await respondMutation.mutateAsync({
        conductorId: selectedInvite.id,
        status: 'rejected',
        vehicleId: selectedInvite.vehicleId,
      })
      if (!result.success) {
        toast.error(result.error || 'Não foi possível recusar o convite.')
        return
      }
      setIsDeclineOpen(false)
      setSelectedInvite(null)
      toast.success('Convite recusado')
    } catch {
      toast.error('Não foi possível recusar o convite. Tente novamente.')
    }
  }

  if (
    invitations.length === 0 &&
    !isSuccessOpen &&
    !isDeclineOpen &&
    !isAcceptOpen
  ) {
    return null
  }

  return (
    <>
      {visibleInvites.length > 0 && (
        <div className={cn('flex w-full flex-col gap-2', className)}>
          {visibleInvites.map(invite => (
            <button
              key={invite.id}
              type="button"
              onClick={() => handleAcceptClick(invite)}
              className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-card/80"
            >
              <p className="text-sm font-normal leading-5 tracking-normal text-foreground">
                Você recebeu um convite de{' '}
                <span className="font-medium">{invite.inviterDisplayName}</span>{' '}
                para ser condutor de um equipamento
              </p>
              <ChevronRightIcon className="size-5 shrink-0 text-foreground" />
            </button>
          ))}
        </div>
      )}

      <AcceptInviteDrawer
        vehicleDisplayName={selectedInvite?.vehicleDisplayName ?? ''}
        open={isAcceptOpen}
        onOpenChange={open => {
          if (!isAccepting) {
            setIsAcceptOpen(open)
            if (!open) setSelectedInvite(null)
          }
        }}
        onConfirm={handleAcceptConfirm}
        onDecline={() => {
          setIsAcceptOpen(false)
          setIsDeclineOpen(true)
        }}
        isPending={isAccepting}
      />

      <DeclineInviteDrawer
        vehicleDisplayName={selectedInvite?.vehicleDisplayName ?? ''}
        open={isDeclineOpen}
        onOpenChange={open => {
          if (!isDeclining) {
            setIsDeclineOpen(open)
            if (!open) setSelectedInvite(null)
          }
        }}
        onConfirm={handleDeclineConfirm}
        isPending={isDeclining}
      />

      <VehicleInviteAcceptedDrawer
        open={isSuccessOpen}
        onOpenChange={setIsSuccessOpen}
      />
    </>
  )
}
