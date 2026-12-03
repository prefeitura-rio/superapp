'use client'

import { useSyncExternalStore } from 'react'
import SuggestionCards from '@/app/components/suggestion-cards'
import {
  SuggestionCardsSwipe,
  SuggestionCardsSwipeSkeleton,
} from '@/app/components/suggestion-cards-swipe'

/** Mesma condição do prefixo `sm:` do Tailwind (40rem). */
const DESKTOP_MEDIA_QUERY = '(min-width: 40rem)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_MEDIA_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getIsDesktop(): boolean {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches
}

/** `null` no servidor e na hidratação: ainda não se sabe a largura. */
function getServerIsDesktop(): null {
  return null
}

/**
 * Banners de sugestão da home (sem `FEATURE_HOME_BANNERS_V3`).
 *
 * Antes da hidratação a escolha celular/desktop é só CSS: o HTML do servidor
 * já traz a faixa do celular (`sm:hidden`), que tem o LCP da home. Com o
 * `ResponsiveWrapper`, o servidor mandava só o skeleton do desktop e a faixa
 * do celular esperava o JS. Depois de hidratar, só a versão da largura atual
 * fica montada, para não montar o Swiper escondido no celular.
 *
 * As duas vagas ficam sempre na mesma posição: a faixa do celular não é
 * remontada na hidratação (remontar repintaria as imagens e atrasaria o LCP).
 */
export function HomeSuggestionBanners() {
  const isDesktop = useSyncExternalStore(
    subscribe,
    getIsDesktop,
    getServerIsDesktop
  )

  return (
    <>
      {isDesktop !== true ? (
        <div className="sm:hidden">
          <SuggestionCards />
        </div>
      ) : null}
      {isDesktop !== false ? (
        <div className="hidden sm:block">
          {isDesktop === null ? (
            <SuggestionCardsSwipeSkeleton />
          ) : (
            <SuggestionCardsSwipe />
          )}
        </div>
      ) : null}
    </>
  )
}
