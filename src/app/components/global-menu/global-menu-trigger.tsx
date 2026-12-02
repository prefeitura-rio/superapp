'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MenuIcon } from '@/assets/icons/menu-icon'
import { cn } from '@/lib/utils'

interface GlobalMenuTriggerProps {
  className?: string
}

export function GlobalMenuTrigger({ className }: GlobalMenuTriggerProps) {
  const pathname = usePathname()

  return (
    <Link
      href={`/menu?from=${encodeURIComponent(pathname ?? '/')}`}
      aria-label="Menu"
      className={cn(
        'flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-card p-3 transition-colors hover:bg-secondary active:bg-secondary',
        className
      )}
    >
      <MenuIcon className="h-5 w-5 text-foreground" />
      <span className="sr-only">Menu</span>
    </Link>
  )
}
