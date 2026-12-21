'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { SquarePenIcon } from '@/assets/icons'
import { TrashIcon } from '@/assets/icons/trash-icon'
import { UserPlusIcon } from '@/assets/icons/user-plus-icon'
import { cn } from '@/lib/utils'

interface VehicleActionTilesProps {
  vehicleId: string
  onDeleteClick: () => void
  isConductor?: boolean
}

export function VehicleActionTiles({
  vehicleId,
  onDeleteClick,
  isConductor = false,
}: VehicleActionTilesProps) {
  const ownerActionsDisabled = isConductor

  const actionTiles = [
    {
      id: 'edit',
      label: 'Editar veículo',
      icon: (
        <SquarePenIcon
          className={cn(
            'size-5',
            ownerActionsDisabled ? 'text-foreground-light' : 'text-foreground'
          )}
        />
      ),
      href: ownerActionsDisabled
        ? undefined
        : `/carteira/cadmicro/${vehicleId}/editar`,
      disabled: ownerActionsDisabled,
    },
    {
      id: 'add-conductor',
      label: 'Adicionar Condutor',
      icon: (
        <UserPlusIcon
          className={cn(
            'size-5',
            ownerActionsDisabled ? 'text-foreground-light' : 'text-foreground'
          )}
        />
      ),
      href: ownerActionsDisabled
        ? undefined
        : `/carteira/cadmicro/${vehicleId}/adicionar-condutor`,
      disabled: ownerActionsDisabled,
    },
    {
      id: 'delete',
      label: isConductor ? 'Encerrar vínculo' : 'Excluir veículo',
      icon: <TrashIcon className="size-5 text-foreground" />,
      onClick: onDeleteClick,
      disabled: false,
    },
  ] as const

  return (
    <div className="flex w-full gap-1 min-[896px]:h-full min-[896px]:flex-col min-[896px]:gap-2">
      {actionTiles.map(tile => (
        <ActionTile
          key={tile.id}
          label={tile.label}
          icon={tile.icon}
          href={'href' in tile ? tile.href : undefined}
          onClick={'onClick' in tile ? tile.onClick : undefined}
          disabled={tile.disabled}
        />
      ))}
    </div>
  )
}

function ActionTile({ label, icon, href, onClick, disabled }: ActionTileProps) {
  const content = (
    <div
      className={cn(
        'flex h-26 w-full flex-col items-start justify-between rounded-2xl border border-border bg-card p-4 transition-colors min-[896px]:h-full min-[896px]:flex-row min-[896px]:items-center min-[896px]:justify-start min-[896px]:gap-4 min-[896px]:px-6 min-[896px]:py-4',
        disabled ? 'opacity-50' : 'group-hover:bg-secondary'
      )}
    >
      <div className="shrink-0">{icon}</div>
      <span
        className={cn(
          'w-full text-left text-sm font-medium leading-4 min-[896px]:w-auto',
          disabled ? 'text-foreground-light' : 'text-foreground'
        )}
      >
        {label}
      </span>
    </div>
  )

  if (disabled) {
    return <div className="flex min-w-0 flex-1 text-left">{content}</div>
  }

  const className = 'group flex min-w-0 flex-1 cursor-pointer text-left'

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  )
}

interface ActionTileProps {
  label: string
  icon: ReactNode
  href?: string
  onClick?: () => void
  disabled?: boolean
}
