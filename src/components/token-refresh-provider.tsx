'use client'

import type { ReactNode } from 'react'
import { useTokenRefresh } from '@/hooks/useTokenRefresh'

/**
 * Mantém o access token renovado em qualquer página, inclusive a home.
 * O endpoint só fala com o Keycloak quando falta pouco para o access vencer.
 */
export function TokenRefreshProvider({ children }: { children: ReactNode }) {
  useTokenRefresh()

  return <>{children}</>
}
