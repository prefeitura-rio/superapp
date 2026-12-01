'use client'

import type { ReactNode } from 'react'
import { useViewportWidth } from '@/hooks/useViewport'

interface ResponsiveWrapperProps {
  mobileComponent: ReactNode
  desktopComponent: ReactNode
  desktopSkeletonComponent?: ReactNode
  breakpoint?: number
}

export function ResponsiveWrapper({
  mobileComponent,
  desktopComponent,
  desktopSkeletonComponent,
  breakpoint = 640,
}: ResponsiveWrapperProps) {
  const { isDesktop, isHydrated } = useViewportWidth(breakpoint)

  if (!isHydrated) {
    return desktopSkeletonComponent
  }

  return isDesktop ? desktopComponent : mobileComponent
}
