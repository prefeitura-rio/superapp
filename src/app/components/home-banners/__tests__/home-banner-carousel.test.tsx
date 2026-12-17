import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendGAEvent } from '@/lib/analytics/send-ga-event'
import { HomeBannerCarousel } from '../home-banner-carousel'
import { HOME_BANNER_AUTOPLAY_MS } from '../home-banners'

vi.mock('@/lib/analytics/send-ga-event', () => ({ sendGAEvent: vi.fn() }))
vi.mock('@/providers/auth-status-provider', () => ({
  useAuthStatus: () => ({ isLoggedIn: false, isLoading: false }),
}))

const reducedMotion = { current: false }

function activeLink() {
  // Os banners fora da tela ficam aria-hidden: só o ativo tem papel de link.
  const links = screen.getAllByRole('link')
  expect(links).toHaveLength(1)
  return links[0]
}

function dot(position: number) {
  return screen.getByRole('button', {
    name: `Mostrar banner ${position} de 4`,
  })
}

// O user-event espera timers do próprio navegador simulado: com o relógio falso
// parado, as interações nunca terminariam.
function setupUser() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}

describe('HomeBannerCarousel', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    reducedMotion.current = false
    vi.mocked(window.matchMedia).mockImplementation(
      (query: string) =>
        ({
          matches:
            query === '(prefers-reduced-motion: reduce)' &&
            reducedMotion.current,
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

  it('começa no banner de cadmicro, com link para autenticação quando deslogado', () => {
    render(<HomeBannerCarousel />)

    const link = activeLink()
    expect(link).toHaveTextContent('CadMicro, cadastre seu equipamento')
    expect(link).toHaveTextContent('Cadastrar')
    expect(link).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )
    expect(dot(1)).toHaveAttribute('aria-current', 'true')
  })

  it('troca sozinho a cada 8 segundos, em repetição contínua', () => {
    render(<HomeBannerCarousel />)

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS - 1))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )

    act(() => vi.advanceTimersByTime(1))
    expect(activeLink()).toHaveAttribute('href', '/servicos')
    expect(activeLink()).toHaveTextContent('Saiba mais')

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute('href', '/servicos/trabalho')
    expect(activeLink()).toHaveTextContent('Ver vagas')

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute('href', '/servicos/cursos')
    expect(activeLink()).toHaveTextContent('Ver cursos')

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )
  })

  it('o indicador mostra o banner correspondente e reinicia a contagem', () => {
    render(<HomeBannerCarousel />)

    act(() => vi.advanceTimersByTime(5000))
    fireEvent.click(dot(4))
    expect(activeLink()).toHaveAttribute('href', '/servicos/cursos')
    expect(dot(4)).toHaveAttribute('aria-current', 'true')
    expect(dot(1)).not.toHaveAttribute('aria-current')

    // Os 3s que faltavam na contagem anterior não trocam o banner.
    act(() => vi.advanceTimersByTime(3000))
    expect(activeLink()).toHaveAttribute('href', '/servicos/cursos')

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS - 3000))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )
  })

  it('pausa com o foco dentro do carrossel e volta a trocar quando o foco sai', () => {
    render(<HomeBannerCarousel />)

    act(() => activeLink().focus())
    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS * 2))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )

    // Foco passando de um elemento do carrossel para outro não retoma.
    act(() => dot(1).focus())
    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )

    act(() => dot(1).blur())
    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute('href', '/servicos')
  })

  it('pausa com o mouse em cima e volta a trocar quando o mouse sai', () => {
    render(<HomeBannerCarousel />)
    const carousel = screen.getByRole('region', { name: 'Destaques' })

    fireEvent.pointerEnter(carousel, { pointerType: 'mouse' })
    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS * 2))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )

    fireEvent.pointerLeave(carousel, { pointerType: 'mouse' })
    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute('href', '/servicos')
  })

  it('clicar num indicador com o mouse não trava a troca automática', async () => {
    const user = setupUser()
    render(<HomeBannerCarousel />)
    const carousel = screen.getByRole('region', { name: 'Destaques' })

    // O clique deixa o foco no indicador, mas não é foco de teclado.
    await user.click(dot(4))
    expect(dot(4)).toHaveFocus()
    expect(activeLink()).toHaveAttribute('href', '/servicos/cursos')

    await user.unhover(carousel)
    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute('href', '/servicos')
  })

  it('tocar num indicador (toque) troca o banner e a troca automática continua', async () => {
    const user = setupUser()
    render(<HomeBannerCarousel />)

    await user.pointer({ keys: '[TouchA]', target: dot(4) })
    expect(activeLink()).toHaveAttribute('href', '/servicos/cursos')

    // Toque não tem "mouse em cima": nada fica pausando depois de soltar.
    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )
  })

  it('depois de um clique, navegar com Tab pelos indicadores pausa', async () => {
    const user = setupUser()
    render(<HomeBannerCarousel />)
    const carousel = screen.getByRole('region', { name: 'Destaques' })

    await user.click(dot(1))
    await user.unhover(carousel)
    await user.tab()
    expect(dot(2)).toHaveFocus()

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS * 2))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )
  })

  it('tem subtítulo curto até 767px e longo a partir de 768px', () => {
    render(<HomeBannerCarousel />)
    const link = activeLink()

    // jsdom não aplica media queries: confere as duas versões e as classes
    // que escondem cada uma (o layout real é coberto no E2E).
    const short = within(link).getByText('Cadastre seu equipamento')
    const wide = within(link).getByText(
      'Regularize seu equipamento elétrico em poucos passos'
    )
    expect(short).toHaveClass('md:hidden')
    expect(wide).toHaveClass('hidden', 'md:inline')
  })

  it('não troca sozinho com movimento reduzido', () => {
    reducedMotion.current = true
    render(<HomeBannerCarousel />)

    act(() => vi.advanceTimersByTime(HOME_BANNER_AUTOPLAY_MS * 2))
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )

    fireEvent.click(dot(3))
    expect(activeLink()).toHaveAttribute('href', '/servicos/trabalho')
  })

  it('arrastar para o lado troca de banner sem abrir o link', () => {
    render(<HomeBannerCarousel />)
    const link = activeLink()

    fireEvent.pointerDown(link, { clientX: 200 })
    fireEvent.pointerUp(link, { clientX: 100 })
    const clickAllowed = fireEvent.click(link)

    expect(clickAllowed).toBe(false)
    expect(sendGAEvent).not.toHaveBeenCalled()
    expect(activeLink()).toHaveAttribute('href', '/servicos')

    fireEvent.pointerDown(activeLink(), { clientX: 100 })
    fireEvent.pointerUp(activeLink(), { clientX: 200 })
    expect(activeLink()).toHaveAttribute(
      'href',
      '/autenticacao-necessaria/carteira?mobilidade=true'
    )
  })

  it('registra o clique no banner no GA', () => {
    render(<HomeBannerCarousel />)
    fireEvent.click(dot(3))
    fireEvent.click(activeLink())

    expect(sendGAEvent).toHaveBeenCalledWith(
      'event',
      'banner_click',
      expect.objectContaining({
        id: 'trabalho',
        title: 'Encontre seu trabalho',
        link: '/servicos/trabalho',
        position: 3,
        isLoggedIn: false,
        ehFixo: true,
      })
    )
  })
})
