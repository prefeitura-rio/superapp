'use client'

import { Skeleton } from '@/components/ui/skeleton'
import {
  isAuthDependentBanner,
  resolveBannerRoute,
  suggestedBanners,
} from '@/constants/banners'
import { sendGAEvent } from '@/lib/analytics/send-ga-event'
import { useAuthStatus } from '@/providers/auth-status-provider'

/**
 * Faixa de banners da home no celular.
 *
 * Os banners fixos não dependem do login e saem já no HTML do servidor: o
 * primeiro é o LCP da home no celular. Esperar o `auth-status` para desenhar
 * a faixa inteira deixava o LCP preso a JS + hidratação + uma chamada de API.
 * Só a vaga do banner de login/atualização espera o login, com um skeleton do
 * mesmo tamanho (sem layout shift).
 */
export default function SuggestionCards() {
  const { isLoggedIn, isLoading } = useAuthStatus()
  const isAuthKnown = !isLoading && isLoggedIn !== null

  // Sem o login resolvido, a vaga fica com o id `login` (vira skeleton abaixo).
  const filteredBanners = suggestedBanners.filter(banner =>
    isAuthKnown && isLoggedIn ? banner.id !== 'login' : banner.id !== 'update'
  )

  const handleBannerClick = (
    banner: (typeof suggestedBanners)[0],
    position: number,
    route: string
  ) => {
    const ehFixo = banner.id !== 'update' && banner.id !== 'login'

    sendGAEvent('event', 'banner_click', {
      isLoggedIn,
      event_timestamp: new Date().toISOString(),
      title: banner.title,
      subtitle: banner.subtitle,
      id: banner.id,
      link: route,
      position: position,
      ehFixo,
    })
  }

  return (
    <div className="relative w-full overflow-x-auto overflow-y-hidden pb-3 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
      <div className="overflow-x-auto no-scrollbar">
        <div className="flex gap-2 pl-4 py-2 w-max">
          {filteredBanners.map((banner, index) => {
            if (!isAuthKnown && isAuthDependentBanner(banner)) {
              return (
                <Skeleton
                  key="auth-dependent-banner"
                  className="h-[120px] min-w-[320px] rounded-xl"
                />
              )
            }

            const BannerComponent = banner.component
            const route = resolveBannerRoute(banner, isLoggedIn === true)

            return (
              <BannerComponent
                key={banner.id}
                onBannerClick={() =>
                  handleBannerClick(banner, index + 1, route)
                }
                title={banner.title}
                subtitle={banner.subtitle}
                route={route}
                eager={index === 0}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
