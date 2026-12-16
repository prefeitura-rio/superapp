import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAuthStatus } from '@/providers/auth-status-provider'
import { HomeSuggestionBanners } from '../home-suggestion-banners'
import SuggestionCards from '../suggestion-cards'

/**
 * LCP da home no celular: a faixa de banners precisa sair no HTML do servidor
 * e não pode esperar o `auth-status`. Só a vaga de login/atualização espera.
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/providers/auth-status-provider', () => ({
  useAuthStatus: vi.fn(() => ({ isLoggedIn: null, isLoading: true })),
}))

vi.mock('swiper/react', () => ({
  Swiper: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SwiperSlide: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}))
vi.mock('swiper/modules', () => ({ Navigation: {}, Pagination: {} }))
vi.mock('swiper/css', () => ({}))
vi.mock('swiper/css/navigation', () => ({}))
vi.mock('swiper/css/pagination', () => ({}))

const LOGIN_BANNER_ALT = 'Acesse sua carteira e os serviços municipais.'

function firstBannerImg() {
  // CadMicroBanner usa alt="" na imagem decorativa; localizamos pela src.
  return document.querySelector('img[src*="cadmicro.png"]') as HTMLImageElement
}

afterEach(() => {
  vi.mocked(useAuthStatus).mockReturnValue({
    isLoggedIn: null,
    isLoading: true,
  })
})

describe('SuggestionCards', () => {
  it('com o login ainda carregando, mostra os banners fixos e só a vaga de login fica em skeleton', () => {
    render(<SuggestionCards />)

    expect(firstBannerImg()).toBeInTheDocument()
    expect(
      screen.getByAltText('Pessoa sentada com livros estudando.')
    ).toBeInTheDocument()
    expect(screen.queryByAltText(LOGIN_BANNER_ALT)).not.toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(1)
  })

  it('o primeiro banner carrega sem lazy e com prioridade alta; os demais ficam lazy', () => {
    render(<SuggestionCards />)

    const first = firstBannerImg()
    expect(first).toHaveAttribute('loading', 'eager')
    expect(first).toHaveAttribute('fetchpriority', 'high')

    const other = screen.getByAltText('Pessoa sentada com livros estudando.')
    expect(other).toHaveAttribute('loading', 'lazy')
    expect(other).not.toHaveAttribute('fetchpriority')
  })

  it('deslogado: a vaga vira o banner de login', () => {
    vi.mocked(useAuthStatus).mockReturnValue({
      isLoggedIn: false,
      isLoading: false,
    })
    render(<SuggestionCards />)

    expect(screen.getByAltText(LOGIN_BANNER_ALT)).toBeInTheDocument()
  })

  it('logado: a vaga vira o banner de atualização de cadastro, sem o de login', () => {
    vi.mocked(useAuthStatus).mockReturnValue({
      isLoggedIn: true,
      isLoading: false,
    })
    render(<SuggestionCards />)

    expect(screen.queryByAltText(LOGIN_BANNER_ALT)).not.toBeInTheDocument()
    expect(screen.getByAltText('Atualize seu cadastro')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(0)
  })
})

describe('HomeSuggestionBanners', () => {
  it('o HTML do servidor já traz a faixa do celular com a imagem prioritária', () => {
    const html = renderToString(<HomeSuggestionBanners />)

    expect(html).toContain('class="sm:hidden"')
    expect(html).toContain('cadmicro.png')
    expect(html).toMatch(/fetchPriority="high"|fetchpriority="high"/i)
  })
})
