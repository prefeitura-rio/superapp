'use client'

import { useQuery } from '@tanstack/react-query'
import { cadmicroInvitationsQueryOptions } from '@/hooks/cadmicro/cadmicro-fetch'
import type { PendingConductorInvite } from '@/lib/cadmicro/types'

export function useCadmicroInvitations(options?: {
  initialData?: PendingConductorInvite[]
  enabled?: boolean
}) {
  return useQuery({
    ...cadmicroInvitationsQueryOptions(),
    initialData: options?.initialData,
    enabled: options?.enabled ?? true,
  })
}
