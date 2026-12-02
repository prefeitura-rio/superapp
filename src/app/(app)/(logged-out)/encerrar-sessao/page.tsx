import { Suspense } from 'react'
import HomeLoading from '@/app/(app)/(logged-in-out)/(home)/loading'
import Home from '@/app/(app)/(logged-in-out)/(home)/page'
import { LogoutOverlay } from './logout-overlay'

/**
 * Destino do "Sair" do Liferay. A home fica por baixo, sem interação, e o
 * véu dispara o logout do Pref.Rio (cookies, 1746, gov.br e Keycloak).
 */
export default function EncerrarSessaoPage() {
  return (
    <>
      <div inert aria-hidden="true">
        <Suspense fallback={<HomeLoading />}>
          <Home />
        </Suspense>
      </div>
      <LogoutOverlay />
    </>
  )
}
