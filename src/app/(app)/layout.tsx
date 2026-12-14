import { CookieConsent } from '@/components/cookie-consent'
import { Footer } from '@/components/footer'
import { FooterWrapper } from '@/components/footer-wrapper'
import { RouteTracker } from '@/components/route-tracker'
import { TokenRefreshProvider } from '@/components/token-refresh-provider'
import { ChamadosCacheSync } from '@/providers/chamados-cache-sync'
import { ReactQueryProvider } from '@/providers/query-client-provider'
import { OnboardingWrapperClient } from '../components/onboarding-wrapper-client'
import { SessionExpiredHandler } from '../components/session-expired-handler'

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ReactQueryProvider>
      <TokenRefreshProvider>
        <OnboardingWrapperClient>
          <div className="min-h-screen flex flex-col">
            <RouteTracker />
            <SessionExpiredHandler />
            <ChamadosCacheSync />
            <CookieConsent />
            <div className="flex-1 w-full">{children}</div>
            <FooterWrapper>
              <Footer />
            </FooterWrapper>
          </div>
        </OnboardingWrapperClient>
      </TokenRefreshProvider>
    </ReactQueryProvider>
  )
}
