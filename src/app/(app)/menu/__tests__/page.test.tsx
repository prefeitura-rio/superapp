import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type ServerFeatureFlags,
  ServerFeatureFlagsProvider,
} from '@/providers/server-feature-flags-provider'
import { restoreBrowser, stubBrowser } from '@/test/browser-brands'
import { server } from '@/test/mocks/server'

const back = vi.fn()
const push = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back, push }),
  usePathname: () => '/menu',
}))

import MenuPage from '../page'

const VISITOR = {
  isLoggedIn: false,
  userName: '',
  userCpf: '',
  userAvatarUrl: null,
  userAvatarName: null,
}
const CITIZEN = {
  isLoggedIn: true,
  userName: 'Maria da Silva',
  userCpf: '12345678909',
  userAvatarUrl: null,
  userAvatarName: null,
}

function respondHeader(body: object) {
  server.use(http.get('/api/user/header', () => HttpResponse.json(body)))
}

/**
 * O Menu do Header Global leva a /menu?from=<rota atual>. A flag do
 * Salesforce chega como no app: lida no servidor e entregue pelo provider do
 * root layout. Salesforce ligado por padrão.
 */
function openMenu(
  flags: ServerFeatureFlags = { salesforce: true, sgrcHistorico: false },
  from: string | undefined = '/termos-de-uso/empregos'
) {
  const user = userEvent.setup()
  render(
    <ServerFeatureFlagsProvider flags={flags}>
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MenuPage searchParams={Promise.resolve({ from })} />
      </QueryClientProvider>
    </ServerFeatureFlagsProvider>
  )
  return { user, menu: screen }
}

const assign = vi.fn()
const originalLocation = window.location

beforeEach(() => {
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
    'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
  )
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
    'http://localhost:3000/auth/callback'
  )
  // No navegador `FEATURE_SALESFORCE` (só de servidor) não existe. O menu tem
  // de ler a flag do provider, nunca do process.env.
  vi.stubEnv('FEATURE_SALESFORCE', '')
  assign.mockReset()
  back.mockReset()
  push.mockReset()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...originalLocation, assign },
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  restoreBrowser()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation,
  })
})

function loginState(menu: typeof screen) {
  const login = menu.getByRole('link', { name: 'Faça seu login' })
  const state = new URL(login.getAttribute('href') ?? '').searchParams.get(
    'state'
  )
  return decodeURIComponent(state ?? '')
}

describe('Página /menu (menu global)', () => {
  it('o X fecha o menu e volta para a tela de onde a pessoa veio', async () => {
    respondHeader(VISITOR)
    const { user, menu } = openMenu()

    await user.click(menu.getByRole('button', { name: 'Fechar menu' }))
    expect(back).toHaveBeenCalledOnce()
  })

  it('visitante: convite de login volta para a página atual e não há Sair', async () => {
    respondHeader(VISITOR)
    const { menu } = openMenu()

    await waitFor(() =>
      expect(loginState(menu)).toBe('/termos-de-uso/empregos')
    )
    expect(menu.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()
  })

  it('visitante sem página de origem: o login volta para a home', async () => {
    respondHeader(VISITOR)
    const { menu } = openMenu(undefined, undefined)

    await waitFor(() => expect(loginState(menu)).toBe('/'))
  })

  it('logado: o cartão do perfil leva a Meu perfil', async () => {
    respondHeader(CITIZEN)
    const { user, menu } = openMenu()

    await user.click(await menu.findByText('Maria da Silva'))
    expect(push).toHaveBeenCalledWith('/meu-perfil')
  })

  it('logado no Google Chrome: nome, CPF e Sair, que encerra a sessão e faz o logout do Gov.br num iframe oculto', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOVBR_BASE_URL', 'https://sso.example.gov.br/')
    vi.stubEnv('NEXT_PUBLIC_HOME_URL', 'https://app.example.rio/')
    stubBrowser('chrome')
    let logoutCalls = 0
    server.use(
      http.get('/api/auth/logout', () => {
        logoutCalls++
        return new HttpResponse(null, { status: 204 })
      })
    )
    respondHeader(CITIZEN)
    const { user, menu } = openMenu()

    expect(await menu.findByText('Maria da Silva')).toBeInTheDocument()
    expect(menu.getByText('123.456.789-09')).toBeInTheDocument()

    await user.click(menu.getByRole('button', { name: 'Sair' }))
    expect(menu.getByRole('button', { name: 'Saindo...' })).toBeDisabled()

    const iframe = await waitFor(() => {
      const found = document.querySelector<HTMLIFrameElement>(
        'iframe[src^="https://sso.example.gov.br/logout?"]'
      )
      expect(found).not.toBeNull()
      return found as HTMLIFrameElement
    })
    expect(logoutCalls).toBe(1)

    fireEvent.load(iframe)
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/api/auth/sso-logout')
    )
  })

  it('logado fora do Google Chrome: Sair encerra a sessão e vai para o logout do Gov.br por navegação de topo, sem iframe', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOVBR_BASE_URL', 'https://sso.example.gov.br/')
    vi.stubEnv('NEXT_PUBLIC_HOME_URL', 'https://app.example.rio/')
    let logoutCalls = 0
    server.use(
      http.get('/api/auth/logout', () => {
        logoutCalls++
        return new HttpResponse(null, { status: 204 })
      })
    )
    respondHeader(CITIZEN)
    const { user, menu } = openMenu()
    await menu.findByText('Maria da Silva')

    await user.click(menu.getByRole('button', { name: 'Sair' }))

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/api/auth/sso-logout/govbr')
    )
    expect(logoutCalls).toBe(1)
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('Termos de uso e política de privacidade é item de primeiro nível e leva à lista', async () => {
    respondHeader(VISITOR)
    const { menu } = openMenu()

    expect(
      menu.getByRole('link', {
        name: 'Termos de uso e política de privacidade',
      })
    ).toHaveAttribute('href', '/termos-de-uso')
    // Termos e Política de Privacidade são um documento só: um item só.
    expect(
      menu.queryByRole('link', { name: /^Política de Privacidade/ })
    ).not.toBeInTheDocument()
  })

  it('ícones do Lucide seguem o traço 1.4 do design system, não o 2 padrão', async () => {
    respondHeader(CITIZEN)
    const { menu } = openMenu({ salesforce: true, sgrcHistorico: false })
    await menu.findByText('Maria da Silva')

    const rows = [
      menu.getByRole('button', { name: 'Oportunidades Cariocas' }),
      menu.getByRole('link', {
        name: 'Termos de uso e política de privacidade',
      }),
      menu.getByRole('link', { name: 'Carta de serviços' }),
    ]
    for (const row of rows) {
      // O primeiro svg da linha é o ícone; o chevron da seção vem depois.
      expect(row.querySelector('svg')).toHaveAttribute('stroke-width', '1.4')
    }
  })

  it.each([
    ['visitante', VISITOR],
    ['cidadão logado', CITIZEN],
  ])(
    '%s: com Salesforce ligado no servidor mostra Atendimentos, Termos de uso e Carta de serviços',
    async (_state, body) => {
      respondHeader(body)
      const { menu } = openMenu({
        salesforce: true,
        sgrcHistorico: false,
      })
      if (body.isLoggedIn) await menu.findByText('Maria da Silva')

      expect(
        menu.getByRole('button', { name: 'Atendimentos' })
      ).toBeInTheDocument()
      expect(
        menu.getByRole('link', {
          name: 'Termos de uso e política de privacidade',
        })
      ).toHaveAttribute('href', '/termos-de-uso')
      expect(
        menu.getByRole('link', { name: 'Carta de serviços' })
      ).toHaveAttribute('href', '/carta-de-servicos')
    }
  )

  it.each([
    ['visitante', VISITOR],
    ['cidadão logado', CITIZEN],
  ])(
    '%s: com Salesforce desligado no servidor esconde os três itens',
    async (_state, body) => {
      // Mesmo que o env do bundle diga o contrário, vale o que o servidor mandou.
      vi.stubEnv('FEATURE_SALESFORCE', 'true')
      respondHeader(body)
      const { menu } = openMenu({
        salesforce: false,
        sgrcHistorico: false,
      })
      if (body.isLoggedIn) await menu.findByText('Maria da Silva')

      expect(
        menu.queryByRole('button', { name: 'Atendimentos' })
      ).not.toBeInTheDocument()
      expect(
        menu.queryByRole('link', {
          name: 'Termos de uso e política de privacidade',
        })
      ).not.toBeInTheDocument()
      expect(
        menu.queryByRole('link', { name: 'Carta de serviços' })
      ).not.toBeInTheDocument()
      expect(
        menu.getByRole('link', { name: 'Perguntas frequentes' })
      ).toBeInTheDocument()
    }
  )

  it('logado: subitens com o recuo do handoff (36px e 56px) e Tema claro + Sair no fim', async () => {
    respondHeader(CITIZEN)
    const { user, menu } = openMenu()
    await menu.findByText('Maria da Silva')

    await user.click(
      menu.getByRole('button', { name: 'Oportunidades Cariocas' })
    )
    expect(menu.getByRole('link', { name: 'Ver cursos' })).toHaveClass('pl-9')
    expect(menu.getByRole('link', { name: 'Meus cursos' })).toHaveClass('pl-14')
    expect(menu.getByRole('link', { name: 'Meus certificados' })).toHaveClass(
      'pl-14'
    )

    const rows = menu.getAllByRole('link')
    expect(rows.at(-1)).toHaveTextContent('Meu perfil')
    expect(menu.getByLabelText('Tema claro')).toBeInTheDocument()
    expect(menu.getByRole('button', { name: 'Sair' })).toBeInTheDocument()
  })

  it('o plugin de acessibilidade recebe o clique e o menu continua aberto', async () => {
    respondHeader(VISITOR)
    const onWidgetClick = vi.fn()
    const wrapper = document.createElement('div')
    wrapper.id = 'a11y-btn-wrapper'
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Recursos assistivos'
    button.addEventListener('click', onWidgetClick)
    wrapper.append(button)
    document.body.append(wrapper)

    try {
      const { user, menu } = openMenu()
      await user.click(button)
      expect(onWidgetClick).toHaveBeenCalledOnce()
      expect(back).not.toHaveBeenCalled()
      expect(push).not.toHaveBeenCalled()
      expect(
        menu.getByRole('button', { name: 'Fechar menu' })
      ).toBeInTheDocument()
    } finally {
      wrapper.remove()
    }
  })
})
