'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { SquarePenIcon } from '@/assets/icons'
import { TrashIcon } from '@/assets/icons/trash-icon'
import { UsersIcon } from '@/assets/icons/users-icon'

interface VehicleActionTilesProps {
  vehicleId: string
  onDeleteClick: () => void
}

export function VehicleActionTiles({
  vehicleId,
  onDeleteClick,
}: VehicleActionTilesProps) {
  const actionTiles = [
    {
      id: 'edit',
      primaryLabel: 'Editar',
      secondaryLabel: 'veículo',
      icon: <SquarePenIcon className="size-5 text-foreground" />,
      href: `/carteira/cadmicro/${vehicleId}/editar`,
    },
    {
      id: 'add-conductor',
      primaryLabel: 'Adicionar',
      secondaryLabel: 'Condutor',
      icon: <UsersIcon className="size-5 text-foreground" />,
      href: `/carteira/cadmicro/${vehicleId}/adicionar-condutor`,
    },
    {
      id: 'delete',
      primaryLabel: 'Excluir',
      secondaryLabel: 'veículo',
      icon: <TrashIcon className="size-5 text-foreground" />,
      onClick: onDeleteClick,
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
}: ActionTileProps) {
  const content = (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-2xl bg-card px-3 py-4 transition-colors group-hover:bg-secondary sm:flex-row sm:justify-start sm:gap-4 sm:rounded-2xl sm:border sm:border-border sm:px-6 sm:py-4">
      <div className="shrink-0">{icon}</div>
      <span className="text-center text-sm leading-5 text-foreground sm:text-left">
        {primaryLabel} {secondaryLabel}
      </span>
    </div>
  )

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
}
