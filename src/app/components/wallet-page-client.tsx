'use client'

import { useQuery } from '@tanstack/react-query'
import { Suspense } from 'react'
import { WalletContent } from '@/app/components/wallet-content'
import { WalletContentLoadingSkeleton } from '@/app/components/wallet-page-loading-skeleton'
import type { WalletApiResponse } from '@/lib/wallet-api-types'

async function fetchWalletData(): Promise<WalletApiResponse> {
  const res = await fetch('/api/user/wallet', { cache: 'no-store' })
  if (!res.ok) throw new Error('Failed to fetch wallet data')
  return res.json()
}

export function WalletPageClient({
  isSalesforceEnabled,
}: {
  isSalesforceEnabled: boolean
}) {
  const { data, isLoading: isLoadingWallet } = useQuery({
    queryKey: ['wallet'],
    queryFn: fetchWalletData,
    staleTime: 5 * 60 * 1000,
  })

  if (isLoadingWallet) {
    return (
      <section className="pb-30 relative px-4 pt-4">
        <WalletContentLoadingSkeleton />
      </section>
    )
  }

  const {
    walletData,
    maintenanceRequests,
    healthUnitData,
    healthUnitRiskData,
    pets,
  } = data ?? {
    walletData: undefined,
    maintenanceRequests: [],
    healthUnitData: undefined,
    healthUnitRiskData: undefined,
    pets: [],
  }

  return (
    <section className="pb-30 relative h-full px-4 pt-2">
      <Suspense>
        <WalletContent
          pets={pets ?? []}
          walletData={walletData ?? undefined}
          maintenanceRequests={maintenanceRequests ?? undefined}
          healthUnitData={healthUnitData ?? undefined}
          healthUnitRiskData={healthUnitRiskData ?? undefined}
          isSalesforceEnabled={isSalesforceEnabled}
        />
      </Suspense>
    </section>
  )
}
