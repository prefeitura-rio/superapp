export const dynamic = 'force-dynamic'

import type { Metadata } from 'next'
import { DM_Sans, Montserrat } from 'next/font/google'
import { headers } from 'next/headers'
import { Toaster } from 'react-hot-toast'
import { AccessibilityPlugin } from '@/components/accessibility-plugin'
import { ConsentGatedAnalytics } from '@/components/consent-gated-analytics'
import { VLibrasPlugin } from '@/components/vlibras-plugin'
import {
  isAccessibilityPluginEnabled,
  isSalesforceServicesEnabled,
  isSgrcHistoricoEnabled,
  isVLibrasEnabled,
} from '@/lib/feature-flags'
import { isIndexingAllowed } from '@/lib/indexing'
import { PWAProvider } from '@/providers/pwa-provider'
import { ServerFeatureFlagsProvider } from '@/providers/server-feature-flags-provider'
import { ThemeColorMeta } from '@/providers/theme-color-meta'
import { ThemeProvider } from '@/providers/theme-provider'
import './globals.css'

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
})

const montserrat = Montserrat({
  variable: '--font-montserrat-face',
  subsets: ['latin'],
  weight: ['800'],
})

export const metadata: Metadata = {
  title: 'Pref Rio',
  description: 'Acesso a serviços públicos e informações.',
  appleWebApp: {
    title: 'Pref Rio',
    capable: true,
    statusBarStyle: 'black-translucent',
    startupImage: {
      url: '/icons/apple-icon.png',
    },
  },
  icons: {
    icon: '/icons/apple-icon.png',
    apple: '/icons/apple-icon.png',
  },
  other: {
    'format-detection': 'telephone=no, email=no, address=no',
  },
  // Só pref.rio é indexável; staging e dev saem com noindex.
  // O token do Search Console é da propriedade `staging.app.dados.rio`, por
  // isso também fica fora de produção. Não remover: o Google reverifica.
  ...(isIndexingAllowed()
    ? {}
    : {
        robots: { index: false, follow: false },
        verification: {
          google: 'bQEnrfcQnAJSgB_V6JKU6T7tGmTG8G-Qx49EhhZACh4',
        },
      }),
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Note: Nonce is generated in middleware but not enforced in current CSP policy
  const requestHeaders = await headers()
  const nonce = requestHeaders.get('x-nonce') ?? undefined
  const isServicePreview = requestHeaders.get('x-service-preview') === '1'
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head suppressHydrationWarning>
        <link rel="manifest" href="/manifest.json" />

        <meta name="theme-color" content="#ffffff" />
        {process.env.NEXT_PUBLIC_RIO_QUEUE_URL &&
          process.env.NEXT_PUBLIC_RIO_QUEUE_API_URL && (
            <script
              src={`${process.env.NEXT_PUBLIC_RIO_QUEUE_URL}/rio-queue.min.js`}
              data-n-c="prefeiturario"
              data-n-e="superapp"
              data-n-url={process.env.NEXT_PUBLIC_RIO_QUEUE_API_URL}
              nonce={nonce}
              async
            />
          )}
        {isVLibrasEnabled() && <VLibrasPlugin nonce={nonce} />}
        {isAccessibilityPluginEnabled() && <AccessibilityPlugin />}
      </head>
      <body
        className={`${dmSans.className} ${montserrat.variable} antialiased`}
        suppressHydrationWarning
      >
        {/* inert enquanto o menu global está aberto; VLibras e o plugin ficam no body, fora daqui */}
        <div id="app-root">
          <ThemeProvider
            attribute="class"
            defaultTheme="light"
            enableSystem
            disableTransitionOnChange
            nonce={nonce}
          >
            {/* Flags só de servidor lidas a cada requisição (layout dinâmico)
              para os client components, como o Menu global. */}
            <ServerFeatureFlagsProvider
              flags={{
                salesforce: isSalesforceServicesEnabled(),
                sgrcHistorico: isSgrcHistoricoEnabled(),
              }}
            >
              <PWAProvider>{children}</PWAProvider>
            </ServerFeatureFlagsProvider>
            {/* O Google Analytics só carrega com consentimento de análise. */}
            {isServicePreview ? null : (
              <ConsentGatedAnalytics
                debugMode={process.env.NODE_ENV === 'development'}
                nonce={nonce}
                gaId={process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID}
              />
            )}
            <ThemeColorMeta />
            <Toaster
              position="bottom-center"
              toastOptions={{
                className:
                  'rounded-full! bg-secondary! text-foreground! py-3! px-5! text-sm! font-normal! shadow-none!',
                success: {
                  iconTheme: {
                    primary: 'var(--success) !important',
                    secondary: 'var(--background) !important',
                  },
                },
                error: {
                  iconTheme: {
                    primary: 'var(--foreground) !important',
                    secondary: 'var(--background) !important',
                  },
                },
              }}
            />
          </ThemeProvider>
        </div>
      </body>
    </html>
  )
}
