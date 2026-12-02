import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Home from '@/app/(app)/(logged-in-out)/(home)/page'
import { homeBanners } from '../home-banners'

/**
 * DEV-937 — o banner do Sapucaí Acessível saiu do carrossel da home: a home
 * mostra só os 3 banners (boas-vindas, trabalho, cursos), com
 * `FEATURE_SAPUCAI_ACESSIVEL` ligada ou não. A flag continua valendo para as
 * rotas `/sapucai-acessivel/*`. O carrossel é o real; o resto da home, que
 * depende de rede ou sessão, vira stub.
 */

vi.mock('@/lib/analytics/send-ga-event', () => ({ sendGAEvent: vi.fn() }))
vi.mock('@/providers/auth-status-provider', () => ({
  AuthStatusProvider: ({ children }: { children: ReactNode }) => children,
  useAuthStatus: () => ({ isLoggedIn: false, isLoading: false }),
}))
vi.mock('@/lib/categories', () => ({ fetchCategories: async () => [] }))
vi.mock('@/lib/carta-servicos/home-featured', () => ({
  resolveMostAccessedServices: async () => [],
}))
vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => null,
}))
vi.mock('@/app/components/float-navigation-wrapper', () => ({
  FloatNavigationWrapper: () => null,
}))
vi.mock('@/app/components/pending-invite-section', () => ({
  PendingInviteSection: () => null,
}))
vi.mock('@/app/components/home-categories-grid', () => ({
  default: () => null,
}))
vi.mock('@/app/components/most-accessed-services-cards', () => ({
  default: () => null,
}))
vi.mock('@/app/components/oportunidades-cariocas', () => ({
  OportunidadesCariocas: () => null,
}))
vi.mock('@/app/components/wallet-section-client', () => ({
  default: () => null,
}))

function carouselLinks() {
  // Os banners fora da tela ficam aria-hidden; os nomes vêm de todos os slides.
  return screen.getAllByRole('link', { hidden: true })
}

describe('Home sem o banner do Sapucaí Acessível no carrossel v3', () => {
  beforeEach(() => {
    vi.stubEnv('FEATURE_HOME_BANNERS_V3', 'true')
    vi.stubEnv('FEATURE_SALESFORCE', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.clearAllMocks()
  })

  it('os banners da home são só boas-vindas, trabalho e cursos', () => {
    expect(homeBanners.map(banner => banner.id)).toEqual([
      'boas-vindas',
      'trabalho',
      'cursos',
    ])
    expect(homeBanners.map(banner => banner.href)).not.toContain(
      '/sapucai-acessivel'
    )
  })

  it.each([
    ['ligada', 'true'],
    ['desligada', 'false'],
    ['ausente', undefined],
  ])(
    'FEATURE_SAPUCAI_ACESSIVEL %s: 3 banners, o 1º é o de boas-vindas',
    async (_, value) => {
      vi.stubEnv('FEATURE_SAPUCAI_ACESSIVEL', value)

      render(await Home())

      expect(
        screen.getAllByRole('button', { name: /^Mostrar banner \d de 3$/ })
      ).toHaveLength(3)
      expect(
        screen.getByRole('button', { name: 'Mostrar banner 1 de 3' })
      ).toHaveAttribute('aria-current', 'true')
      expect(carouselLinks().map(link => link.getAttribute('href'))).toEqual([
        '/servicos',
        '/servicos/trabalho',
        '/servicos/cursos',
      ])
      expect(screen.queryByText(/Sapucaí Acessível/)).not.toBeInTheDocument()
      expect(
        screen.queryByTestId('home-banner-carnaval')
      ).not.toBeInTheDocument()

      const [active] = screen.getAllByRole('link')
      expect(active).toHaveAttribute('href', '/servicos')
      expect(active).toHaveClass('text-white', 'focus-visible:ring-white')
    }
  )
})
