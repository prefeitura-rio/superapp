import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServerFeatureFlagsProvider } from '@/providers/server-feature-flags-provider'
import { server } from '@/test/mocks/server'

/**
 * Integração das duas telas com o Header Global PrefRio de verdade
 * (HeaderWrapperClient → MainHeader → HeaderUserLink), só com a resposta de
 * /api/user/header simulada. Os testes de página trocam o header por um
 * substituto; este confere o que ele mostra.
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/termos-de-uso',
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))
vi.mock('@/lib/analytics/send-ga-event', () => ({ sendGAEvent: vi.fn() }))

import MenuPage from '@/app/(app)/menu/page'
import TermosDeUsoPage from '../(main)/page'
import TermosDeUsoPlataformaPage from '../[plataforma]/page'

const AUTH_BASE =
  'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'

const VISITOR = {
  isLoggedIn: false,
  userName: '',
  userAvatarUrl: null,
  userAvatarName: null,
}
const CITIZEN = {
  isLoggedIn: true,
  userName: 'Maria da Silva',
  userAvatarUrl: '/avatar-maria.png',
  userAvatarName: 'Maria',
}

const SCREENS = [
  {
    name: 'lista',
    render: async () => <TermosDeUsoPage />,
    back: () =>
      screen.getByRole('navigation', { name: 'Navegação estrutural' }),
  },
  {
    name: 'detalhe',
    render: async () =>
      TermosDeUsoPlataformaPage({
        params: Promise.resolve({ plataforma: 'prefrio-site' }),
      }),
    back: () =>
      screen.getByRole('navigation', { name: 'Navegação estrutural' }),
  },
] as const

function respondHeader(body: object, status = 200) {
  server.use(
    http.get('/api/user/header', () => HttpResponse.json(body, { status }))
  )
}

async function renderScreen(
  screenToRender: Pick<(typeof SCREENS)[number], 'render'>
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const ui = await screenToRender.render()
  return render(ui, {
    // Como o root layout: a flag do Salesforce chega lida no servidor.
    wrapper: ({ children }: { children: ReactNode }) => (
      <ServerFeatureFlagsProvider
        flags={{ salesforce: true, sgrcHistorico: false }}
      >
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </ServerFeatureFlagsProvider>
    ),
  })
}

function headerControls(banner: HTMLElement) {
  return [...banner.querySelectorAll('a, button')].map(el => ({
    tag: el.tagName,
    text: (el.textContent ?? '').trim(),
    href: el.getAttribute('href'),
  }))
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL', AUTH_BASE)
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
    'http://localhost:3000/auth/callback'
  )
  // Termos de uso e política de privacidade só aparecem no menu global com o
  // Salesforce ligado, e o menu recebe a flag do servidor (provider em
  // renderScreen). No navegador `FEATURE_SALESFORCE` não existe.
  vi.stubEnv('FEATURE_SALESFORCE', '')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe.each(SCREENS)('Termos de uso ($name) com o Header Global', s => {
  it('visitante: logo → home, login → Identidade Carioca e Menu global, sem header próprio', async () => {
    respondHeader(VISITOR)
    await renderScreen(s)

    const login = await screen.findByRole('link', { name: 'Faça seu login' })
    const banners = screen.getAllByRole('banner')
    expect(banners).toHaveLength(1)
    const banner = banners[0]

    expect(
      within(banner).getByRole('link', { name: 'PrefRio – página inicial' })
    ).toHaveAttribute('href', '/')
    expect(login.getAttribute('href')).toMatch(
      new RegExp(`^${AUTH_BASE.replace(/[.]/g, '\\.')}/auth\\?`)
    )
    expect(within(banner).getByRole('link', { name: 'Menu' })).toHaveAttribute(
      'href',
      '/menu?from=%2Ftermos-de-uso'
    )
    expect(
      screen.queryByRole('navigation', { name: 'Oportunidades Cariocas' })
    ).not.toBeInTheDocument()
  })

  it('cidadão logado: avatar → meu perfil e Menu, sem convite de login', async () => {
    respondHeader(CITIZEN)
    await renderScreen(s)

    const avatar = await screen.findByRole('img', { name: 'Maria' })
    const banner = screen.getByRole('banner')

    expect(avatar.closest('a')).toHaveAttribute('href', '/meu-perfil')
    expect(within(banner).queryByText('Faça seu login')).not.toBeInTheDocument()
    expect(within(banner).getByText('Menu')).toBeInTheDocument()
  })

  it('se /api/user/header falhar, o header cai no estado de visitante', async () => {
    respondHeader({ error: 'falhou' }, 500)
    await renderScreen(s)

    expect(
      await screen.findByRole('link', { name: 'Faça seu login' })
    ).toBeInTheDocument()
  })

  it('o voltar do handoff fica fora do header e depois dele', async () => {
    respondHeader(VISITOR)
    await renderScreen(s)
    await screen.findByRole('link', { name: 'Faça seu login' })

    const banner = screen.getByRole('banner')
    const back = s.back()
    expect(banner).not.toContainElement(back)
    expect(
      banner.compareDocumentPosition(back) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })
})

describe('Header Global igual nas duas telas', () => {
  it.each([
    ['visitante', VISITOR, 'Faça seu login'],
    ['cidadão logado', CITIZEN, 'Menu'],
  ])(
    '%s: mesmos controles e destinos na lista e no detalhe',
    async (_state, body, ready) => {
      const controls = []
      for (const s of SCREENS) {
        respondHeader(body)
        const { unmount } = await renderScreen(s)
        await screen.findAllByText(ready)
        if (body.isLoggedIn) await screen.findByRole('img', { name: 'Maria' })
        controls.push(headerControls(screen.getByRole('banner')))
        unmount()
      }

      expect(controls[0].length).toBe(3)
      expect(controls[1]).toEqual(controls[0])
    }
  )
})

/**
 * PREF-653: do menu global a pessoa chega à lista de Termos de uso. O Menu é
 * o mesmo nas duas telas (e em todas as outras), logado ou não: um link para
 * a página /menu com a tela atual em `from`.
 */
describe.each(SCREENS)('Menu global na tela $name', s => {
  it.each([
    ['visitante', VISITOR],
    ['cidadão logado', CITIZEN],
  ])(
    '%s: Menu → Termos de uso e política de privacidade leva à lista',
    async (_state, body) => {
      respondHeader(body)
      const { unmount } = await renderScreen(s)

      const menuLink = await within(screen.getByRole('banner')).findByRole(
        'link',
        { name: 'Menu' }
      )
      const href = new URL(
        menuLink.getAttribute('href') ?? '',
        'http://localhost'
      )
      expect(href.pathname).toBe('/menu')
      expect(href.searchParams.get('from')).toBe('/termos-de-uso')
      unmount()

      // A navegação troca a tela pela página do menu.
      const from = href.searchParams.get('from') ?? undefined
      await renderScreen({
        render: async () => (
          <MenuPage searchParams={Promise.resolve({ from })} />
        ),
      })
      const termos = await screen.findByRole('link', {
        name: 'Termos de uso e política de privacidade',
      })
      expect(termos).toHaveAttribute('href', '/termos-de-uso')
      // Termos e Política de Privacidade são um documento só: um item só.
      expect(
        screen.queryByRole('link', { name: /^Política de Privacidade/ })
      ).not.toBeInTheDocument()
    }
  )
})
