import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendGAEvent } from '@/lib/analytics/send-ga-event'
import { isSapucaiAcessivelEnabled } from '@/lib/feature-flags'
import { HomeBannerCarousel } from '../home-banner-carousel'
import {
  getHomeBanners,
  HOME_BANNER_AUTOPLAY_MS,
  homeBanners,
  sapucaiAcessivelBanner,
} from '../home-banners'

vi.mock('@/lib/analytics/send-ga-event', () => ({ sendGAEvent: vi.fn() }))
vi.mock('@/providers/auth-status-provider', () => ({
  useAuthStatus: () => ({ isLoggedIn: true, isLoading: false }),
}))

function activeLink() {
  const links = screen.getAllByRole('link')
  expect(links).toHaveLength(1)
  return links[0]
}

function dots() {
  return screen.getAllByRole('button', { name: /^Mostrar banner \d de \d$/ })
}

/** O ponto visível de cada indicador (o botão é só a área de toque). */
function dotMark(button: HTMLElement) {
  const mark = button.querySelector('span')
  expect(mark).not.toBeNull()
  return mark as HTMLElement
}

function renderHome(sapucaiAcessivelEnabled: boolean) {
  return render(
    <HomeBannerCarousel banners={getHomeBanners(sapucaiAcessivelEnabled)} />
  )
}

describe('getHomeBanners com FEATURE_SAPUCAI_ACESSIVEL', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('ligada: o Sapucaí Acessível é o 1º e os 3 banners atuais seguem na ordem', () => {
    vi.stubEnv('FEATURE_SAPUCAI_ACESSIVEL', 'true')

    const banners = getHomeBanners(isSapucaiAcessivelEnabled())

    expect(banners.map(banner => banner.id)).toEqual([
      'sapucai-acessivel',
      'boas-vindas',
      'trabalho',
      'cursos',
    ])
    expect(banners[0]).toBe(sapucaiAcessivelBanner)
  })

  it.each([
    ['desligada', 'false'],
    ['ausente', undefined],
  ])('%s: só os 3 banners atuais, sem mudança', (_, value) => {
    vi.stubEnv('FEATURE_SAPUCAI_ACESSIVEL', value)

    expect(getHomeBanners(isSapucaiAcessivelEnabled())).toBe(homeBanners)
    expect(homeBanners.map(banner => banner.id)).toEqual([
      'boas-vindas',
      'trabalho',
      'cursos',
    ])
  })
})

describe('HomeBannerCarousel com o banner do Sapucaí Acessível', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(window.matchMedia).mockImplementation(
      (query: string) =>
        ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  it('flag ligada: 1º slide com título, frase e "Saiba mais", com link para /sapucai-acessivel', () => {
    renderHome(true)

    const link = activeLink()
    expect(link).toHaveAccessibleName(/Sapucaí Acessível/)
    expect(link).toHaveAttribute('href', '/sapucai-acessivel')
    expect(
      within(link).getAllByText('Acessibilidade do início ao fim do Carnaval')
    ).toHaveLength(2)
    expect(within(link).getByText('Saiba mais')).toBeInTheDocument()
    expect(dots()).toHaveLength(4)
    expect(
      screen.getByRole('button', { name: 'Mostrar banner 1 de 4' })
    ).toHaveAttribute('aria-current', 'true')
  })

  it('tocar no banner registra banner_click com id sapucai-acessivel', () => {
    renderHome(true)

    fireEvent.click(activeLink())

    expect(sendGAEvent).toHaveBeenCalledWith(
      'event',
      'banner_click',
      expect.objectContaining({
        id: 'sapucai-acessivel',
        title: 'Sapucaí Acessível',
        link: '/sapucai-acessivel',
        position: 1,
        isLoggedIn: true,
        ehFixo: true,
      })
    )
  })

  it('usa as cores do handoff: texto, foco, botão e indicadores em azul-marinho', () => {
    renderHome(true)
    const link = activeLink()

    expect(link).toHaveClass(
      'bg-sapucai-hero',
      'text-sapucai-titulo',
      'focus-visible:ring-sapucai-titulo',
      'focus-visible:ring-[3px]'
    )
    expect(link).not.toHaveClass('text-white')
    expect(within(link).getByText('Saiba mais')).toHaveClass(
      'bg-white',
      'text-sapucai-titulo'
    )
    expect(
      within(link).getAllByText(
        'Acessibilidade do início ao fim do Carnaval'
      )[0].parentElement
    ).toHaveClass('text-sapucai-texto')

    const [active, ...others] = dots().map(dotMark)
    expect(active).toHaveClass(
      'bg-sapucai-titulo',
      'group-focus-visible:outline-sapucai-titulo'
    )
    for (const dot of others) expect(dot).toHaveClass('bg-sapucai-titulo/35')
  })

  it('tem círculos lilás e ícones de Carnaval decorativos atrás da ilustração', () => {
    renderHome(true)
    const link = activeLink()

    const decoration = within(link).getByTestId('home-banner-carnaval')
    expect(decoration).toHaveAttribute('aria-hidden', 'true')
    expect(decoration.querySelectorAll('svg')).toHaveLength(5)

    for (const fill of [
      'bg-sapucai-icone-lilas/16',
      'bg-sapucai-icone-lilas/24',
      'bg-sapucai-icone-lilas/30',
    ]) {
      const shape = link.querySelector(`[class~="${fill}"]`)
      expect(shape).toHaveClass('rounded-full', 'left-[83%]', 'md:left-[75%]')
      expect(shape).not.toHaveClass('left-[79%]')
    }

    const image = link.querySelector('img')
    expect(image).toHaveAttribute('alt', '')
    expect(image?.getAttribute('src')).toContain('sapucai-acessivel.png')
  })

  it('depois do Sapucaí Acessível, os outros banners voltam ao branco', () => {
    renderHome(true)

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))

    const link = activeLink()
    expect(link).toHaveAttribute('href', '/servicos')
    expect(link).toHaveClass('text-white', 'focus-visible:ring-white')
    const [first, second] = dots().map(dotMark)
    expect(first).toHaveClass('bg-white/60')
    expect(second).toHaveClass('bg-white', 'group-focus-visible:outline-white')
  })

  it('flag desligada: o banner não existe e os 3 atuais mantêm cores e posições', () => {
    renderHome(false)

    expect(screen.queryByText('Sapucaí Acessível')).not.toBeInTheDocument()
    expect(screen.queryByTestId('home-banner-carnaval')).not.toBeInTheDocument()
    expect(dots()).toHaveLength(3)

    const link = activeLink()
    expect(link).toHaveAttribute('href', '/servicos')
    expect(link).toHaveClass('text-white', 'focus-visible:ring-white')
    for (const fill of ['bg-white/7', 'bg-white/10', 'bg-white/12']) {
      expect(link.querySelector(`[class~="${fill}"]`)).toHaveClass(
        'left-[79%]',
        'md:left-[75%]'
      )
    }
    expect(within(link).getByText('Saiba mais')).toHaveClass(
      'text-[#0A4FB0]',
      'md:h-9',
      'md:bottom-6'
    )
    expect(
      within(link).getByText('Carioca Digital e 1746 agora são Pref.Rio')
    ).toHaveClass('md:text-2xl', 'md:leading-8')

    const [active, ...others] = dots().map(dotMark)
    expect(active).toHaveClass('bg-white', 'group-focus-visible:outline-white')
    for (const dot of others) expect(dot).toHaveClass('bg-white/60')
  })
})
