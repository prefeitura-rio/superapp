'use client'

import { useEffect, useState } from 'react'
import { SwiperWrapper } from '@/components/ui/custom/swiper-wrapper'
import type {
  ModelsCitizenWallet,
  ModelsMaintenanceRequest,
  ModelsPet,
} from '@/http/models'
import type { WalletVehicle } from '@/lib/cadmicro/types'
import { useServerFeatureFlags } from '@/providers/server-feature-flags-provider'
import {
  buildHomeWalletCards,
  type HomeWalletHealthCardData,
} from './wallet-home-cards'
import { CarteiraSectionSwipeSkeleton } from './wallet-section-swipe-skeleton'

interface CartereiraSectionSwipeProps {
  walletData?: ModelsCitizenWallet
  maintenanceRequests?: ModelsMaintenanceRequest[]
  pets?: ModelsPet[]
  vehicles?: WalletVehicle[]
  healthCardData?: HomeWalletHealthCardData
  isSalesforceEnabled: boolean
}

export default function CarteiraSectionSwipe({
  walletData,
  maintenanceRequests,
  healthCardData,
  pets = [],
  vehicles = [],
  isSalesforceEnabled,
}: CartereiraSectionSwipeProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const { sgrcHistorico } = useServerFeatureFlags()
  const walletCards = buildHomeWalletCards({
    walletData,
    maintenanceRequests,
    healthCardData,
    pets,
    vehicles,
    isSalesforceEnabled,
    sgrcHistoricoEnabled: sgrcHistorico,
  })

  useEffect(() => {
    setIsLoaded(true)
  }, [])

  if (!isLoaded) {
    return <CarteiraSectionSwipeSkeleton />
  }

  return (
    <section className="mt-6 w-full overflow-x-auto">
      <div className="flex items-center px-4 justify-between mb-4">
        <h2 className="text-md font-medium text-foreground">Documentos</h2>
      </div>

      {walletCards.length > 0 ? (
        <div className="hidden sm:block px-4 pb-4  overflow-hidden">
          <SwiperWrapper
            showArrows={true}
            showPagination={true}
            arrowsVerticalPosition="top-[45%]"
          >
            {Array.from(
              { length: Math.ceil(walletCards.length / 2) },
              (_, slideIndex) => {
                const startIndex = slideIndex * 2
                const slideCards = walletCards.slice(startIndex, startIndex + 2)

                return (
                  <div
                    key={`slide-${slideIndex}`}
                    className="grid grid-cols-2 gap-2"
                  >
                    {slideCards.map((card, cardIndex) => (
                      <div
                        key={card.key ?? `card-${startIndex + cardIndex}`}
                        className="w-full"
                      >
                        {card}
                      </div>
                    ))}
                  </div>
                )
              }
            )}
          </SwiperWrapper>
        </div>
      ) : (
        <div className="flex items-center justify-center py-6">
          <p className="text-muted-foreground text-center">
            No momento sua carteira está vazia.
          </p>
        </div>
      )}
    </section>
  )
}

export { CarteiraSectionSwipeSkeleton }
