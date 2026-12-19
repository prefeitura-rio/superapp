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
      primaryLabel: 'Editar',
      secondaryLabel: 'veículo',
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
      primaryLabel: 'Adicionar',
      secondaryLabel: 'Condutor',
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
      primaryLabel: isConductor ? 'Encerrar' : 'Excluir',
      secondaryLabel: isConductor ? 'vínculo' : 'veículo',
      icon: <TrashIcon className="size-5 text-foreground" />,
      onClick: onDeleteClick,
      disabled: false,
    },
  ] as const

  return (
    <div className="flex w-full gap-2 sm:h-full sm:flex-col">
      {actionTiles.map(tile => (
        <ActionTile
          key={tile.id}
          primaryLabel={tile.primaryLabel}
          secondaryLabel={tile.secondaryLabel}
          icon={tile.icon}
          href={'href' in tile ? tile.href : undefined}
          onClick={'onClick' in tile ? tile.onClick : undefined}
          disabled={tile.disabled}
        />
      ))}
    </div>
  )
}

function ActionTile({
  primaryLabel,
  secondaryLabel,
  icon,
  href,
  onClick,
  disabled,
}: ActionTileProps) {
  const labelCn = cn(
    'text-sm leading-5',
    disabled ? 'text-foreground-light' : 'text-foreground'
  )

  const content = (
    <div
      className={cn(
        'flex h-26 w-full flex-col items-start justify-between rounded-2xl border border-border bg-card p-4 transition-colors sm:h-full sm:flex-row sm:items-center sm:justify-start sm:gap-4 sm:rounded-2xl sm:px-6 sm:py-4',
        disabled ? 'opacity-50' : 'group-hover:bg-secondary'
      )}
    >
      <div className="shrink-0">{icon}</div>
      {/* mobile: two lines stacked; desktop: single inline span */}
      <div className="flex flex-col sm:hidden">
        <span className={labelCn}>{primaryLabel}</span>
        <span className={labelCn}>{secondaryLabel}</span>
      </div>
      <span className={cn(labelCn, 'hidden sm:inline')}>
        {primaryLabel} {secondaryLabel}
      </span>
    </div>
  )

  if (disabled) {
    return <div className="flex min-w-0 flex-1">{content}</div>
  }

  const className = 'group flex min-w-0 flex-1 cursor-pointer'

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
  primaryLabel: string
  secondaryLabel: string
  icon: ReactNode
  href?: string
  onClick?: () => void
  disabled?: boolean
}
