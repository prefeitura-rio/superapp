'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { VehicleCardsLoadingSkeleton } from '@/app/components/wallet-cards/vehicle-card'
import { WalletTabs } from '@/app/components/wallet-tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { isFeatureEnabled } from '@/lib/feature-flags'

/** Skeleton da view CadMicro: reproduz o box "Meus equipamentos" com cards dentro. */
function CadmicroLoadingSkeleton() {
  return (
    <div className="pb-10 w-full">
      {/* Título + subtítulo */}
      <div className="mb-4 flex flex-col gap-1.5">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-56" />
      </div>

      {/* Box principal */}
      <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4">
        {/* Header do box: label + botão */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <Skeleton className="h-11 w-32 rounded-full" />
        </div>

        {/* Cards */}
        <VehicleCardsLoadingSkeleton />
      </div>
    </div>
  )
}

function WalletContentLoadingBody({
  activeTab,
}: {
  activeTab: 'cards' | 'pets' | 'cadmicro'
}) {
  return (
    <div className="pt-2">
      <WalletTabs activeTab={activeTab} />
      <div className={activeTab === 'cadmicro' ? 'mt-6' : 'mt-8'}>
        {activeTab === 'cadmicro' ? (
          <CadmicroLoadingSkeleton />
        ) : (
          <VehicleCardsLoadingSkeleton />
        )}
      </div>
    </div>
  )
}

function WalletContentLoadingSkeletonWithParams() {
  const searchParams = useSearchParams()
  const cadmicroEnabled = isFeatureEnabled('cadmicro')
  const isCadmicroView =
    cadmicroEnabled && searchParams.get('mobilidade') === 'true'
  const isPetsView = !isCadmicroView && searchParams.get('pets') === 'true'
  const activeTab = isCadmicroView ? 'cadmicro' : isPetsView ? 'pets' : 'cards'

  return <WalletContentLoadingBody activeTab={activeTab} />
}

/** Real [`WalletTabs`] + skeleton correspondente à aba ativa. */
export function WalletContentLoadingSkeleton() {
  return (
    <Suspense fallback={<WalletContentLoadingBody activeTab="cards" />}>
      <WalletContentLoadingSkeletonWithParams />
    </Suspense>
  )
}
