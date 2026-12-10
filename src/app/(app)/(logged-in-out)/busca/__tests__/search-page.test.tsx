import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchPage } from '@/app/(app)/(logged-in-out)/busca/search-page'

/**
 * DEV-1153 — quando `/api/catalog-search` falha (resposta não `ok` ou erro de
 * rede), a busca universal mostra a falha e oferece "Tentar de novo", em vez
 * de "nenhum resultado", e não grava o termo no histórico. "Nenhum resultado"
 * só vale para resposta 200 com a lista vazia. As sugestões por tipo seguem a
 * mesma regra. A página e o hook são reais; só a rede (dublê de `fetch`) e o
 * que depende de sessão ou do roteador viram stub.
 */

const navigation = vi.hoisted(() => ({
  params: new URLSearchParams(),
  router: {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  usePathname: () => '/busca',
  useSearchParams: () => navigation.params,
}))
vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))
vi.mock('@/app/components/oportunidades/oportunidades-sub-header', () => ({
  OportunidadesSubHeader: () => <header data-testid="sub-header" />,
}))
vi.mock('@/app/components/drawer-contents/external-link-drawer', () => ({
  ExternalLinkDrawer: () => null,
}))
vi.mock('@/components/ui/custom/theme-aware-video', () => ({
  ThemeAwareVideo: () => <div data-testid="empty-animation" />,
}))
vi.mock('@/lib/analytics/send-ga-event', () => ({ sendGAEvent: vi.fn() }))

const FAILURE_MESSAGE = 'Ops... não foi possível buscar agora'
const SUGGESTIONS_FAILURE_MESSAGE =
  'Ops... não foi possível carregar as sugestões agora'
const EMPTY_MESSAGE = 'Ops... nenhum resultado encontrado para a sua busca'

const catalog = vi.fn<(url: string) => Promise<Response>>()

function respondWithServerError() {
  return new Response(JSON.stringify({ error: 'Search failed' }), {
    status: 500,
    headers: { 'Content-Type': 'application/json' },
  })
}

function respondWithItems(
  items: { id: string; type: string; title: string }[]
) {
  return new Response(JSON.stringify({ items, total: items.length }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function storedHistory(key: string) {
  return localStorage.getItem(key)
}

async function searchFor(term: string) {
  const user = userEvent.setup()
  const input = screen.getByPlaceholderText('Do que você precisa?')
  await user.type(input, term)
  await user.keyboard('{Enter}')
  return user
}

describe('busca universal quando o catálogo falha', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, '', '/busca')
    navigation.params = new URLSearchParams()
    catalog.mockReset()
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => catalog(String(input)))
    )
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('500 mostra a falha com "Tentar de novo", não "nenhum resultado", e não grava o histórico', async () => {
    catalog.mockImplementation(async () => respondWithServerError())
    render(<SearchPage cartaServicosEnabled={false} />)

    await searchFor('iptu')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(FAILURE_MESSAGE)
    expect(
      screen.getByRole('button', { name: 'Tentar de novo' })
    ).toBeInTheDocument()
    expect(screen.queryByText(EMPTY_MESSAGE)).not.toBeInTheDocument()
    expect(screen.queryByTestId('empty-animation')).not.toBeInTheDocument()
    expect(storedHistory('catalog-search-history')).toBeNull()
    expect(storedHistory('search-history')).toBeNull()
    expect(catalog).toHaveBeenCalledTimes(1)
    expect(catalog).toHaveBeenCalledWith('/api/catalog-search?q=iptu')
  })

  it('erro de rede também é falha, não "nenhum resultado"', async () => {
    catalog.mockImplementation(async () => {
      throw new TypeError('Failed to fetch')
    })
    render(<SearchPage cartaServicosEnabled={false} />)

    await searchFor('iptu')

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILURE_MESSAGE)
    expect(screen.queryByText(EMPTY_MESSAGE)).not.toBeInTheDocument()
    expect(storedHistory('catalog-search-history')).toBeNull()
    expect(storedHistory('search-history')).toBeNull()
  })

  it('"Tentar de novo" consulta outra vez e, com sucesso, mostra os resultados e grava o termo', async () => {
    catalog.mockImplementationOnce(async () => respondWithServerError())
    render(<SearchPage cartaServicosEnabled={false} />)
    const user = await searchFor('iptu')
    await screen.findByRole('alert')

    catalog.mockImplementationOnce(async () =>
      respondWithItems([
        { id: 'iptu-2026', type: 'service', title: 'IPTU 2026' },
      ])
    )
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(
      await screen.findByRole('button', { name: /IPTU 2026/ })
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Do que você precisa?')).toHaveFocus()
    expect(catalog).toHaveBeenCalledTimes(2)
    expect(storedHistory('catalog-search-history')).toBe('["iptu"]')
    expect(storedHistory('search-history')).toBe('["iptu"]')
  })

  it('"Tentar de novo" que falha de novo continua mostrando a falha, sem histórico', async () => {
    catalog.mockImplementation(async () => respondWithServerError())
    render(<SearchPage cartaServicosEnabled={false} />)
    const user = await searchFor('iptu')
    await screen.findByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    await waitFor(() => expect(catalog).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('alert')).toHaveTextContent(FAILURE_MESSAGE)
    expect(storedHistory('catalog-search-history')).toBeNull()
  })

  it('resposta 200 com lista vazia continua sendo "nenhum resultado" e grava o termo', async () => {
    catalog.mockImplementation(async () => respondWithItems([]))
    render(<SearchPage cartaServicosEnabled={false} />)

    await searchFor('iptu')

    expect(await screen.findByText(EMPTY_MESSAGE)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Tentar de novo' })
    ).not.toBeInTheDocument()
    expect(storedHistory('catalog-search-history')).toBe('["iptu"]')
    expect(storedHistory('search-history')).toBe('["iptu"]')
  })

  it('falha de uma nova busca não deixa na tela os resultados do termo anterior', async () => {
    catalog.mockImplementationOnce(async () =>
      respondWithItems([
        { id: 'iptu-2026', type: 'service', title: 'IPTU 2026' },
      ])
    )
    render(<SearchPage cartaServicosEnabled={false} />)
    const user = await searchFor('iptu')
    await screen.findByRole('button', { name: /IPTU 2026/ })

    catalog.mockImplementationOnce(async () => respondWithServerError())
    const input = screen.getByPlaceholderText('Do que você precisa?')
    await user.clear(input)
    await user.type(input, 'multa')
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILURE_MESSAGE)
    expect(
      screen.queryByRole('button', { name: /IPTU 2026/ })
    ).not.toBeInTheDocument()
    expect(storedHistory('catalog-search-history')).toBe('["iptu"]')
  })

  it('termo vindo da URL (?q=) com o catálogo fora mostra a falha, sem histórico', async () => {
    window.history.replaceState(null, '', '/busca?q=iptu')
    navigation.params = new URLSearchParams('q=iptu')
    catalog.mockImplementation(async () => respondWithServerError())

    render(<SearchPage cartaServicosEnabled={false} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILURE_MESSAGE)
    expect(screen.queryByText(EMPTY_MESSAGE)).not.toBeInTheDocument()
    expect(storedHistory('catalog-search-history')).toBeNull()
    expect(storedHistory('search-history')).toBeNull()
  })

  describe('sugestões por tipo', () => {
    beforeEach(() => {
      navigation.params = new URLSearchParams('tipo=empregos')
    })

    it('500 mostra a falha das sugestões em vez de sumir com a lista, e "Tentar de novo" as carrega', async () => {
      catalog.mockImplementationOnce(async () => respondWithServerError())
      render(<SearchPage cartaServicosEnabled={false} />)

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(SUGGESTIONS_FAILURE_MESSAGE)
      expect(catalog).toHaveBeenCalledWith(
        '/api/catalog-search?per_page=4&types=job'
      )
      expect(
        screen.getByRole('heading', { name: 'Mais recentes' })
      ).toBeInTheDocument()

      catalog.mockImplementationOnce(async () =>
        respondWithItems([{ id: 'vaga-1', type: 'job', title: 'Pintor' }])
      )
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

      expect(
        await screen.findByRole('button', { name: /Pintor/ })
      ).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(catalog).toHaveBeenCalledTimes(2)
    })

    it('erro de rede nas sugestões também aparece como falha', async () => {
      catalog.mockImplementationOnce(async () => {
        throw new TypeError('Failed to fetch')
      })
      render(<SearchPage cartaServicosEnabled={false} />)

      expect(await screen.findByRole('alert')).toHaveTextContent(
        SUGGESTIONS_FAILURE_MESSAGE
      )
    })

    it('a falha das sugestões não impede a busca de funcionar nem de falhar por conta própria', async () => {
      catalog.mockImplementation(async () => respondWithServerError())
      render(<SearchPage cartaServicosEnabled={false} />)
      await screen.findByRole('alert')

      await searchFor('pintor')

      const alert = await screen.findByText(FAILURE_MESSAGE)
      expect(alert).toBeInTheDocument()
      expect(
        screen.queryByText(SUGGESTIONS_FAILURE_MESSAGE)
      ).not.toBeInTheDocument()
      expect(storedHistory('catalog-search-history')).toBeNull()
    })

    it('200 com lista vazia nas sugestões não é falha', async () => {
      catalog.mockImplementationOnce(async () => respondWithItems([]))
      render(<SearchPage cartaServicosEnabled={false} />)

      const main = screen.getByRole('main')
      // Os quatro itens do esqueleto saem quando a resposta chega.
      await waitFor(() =>
        expect(within(main).queryAllByRole('listitem')).toHaveLength(0)
      )
      expect(catalog).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Tentar de novo' })
      ).not.toBeInTheDocument()
    })
  })
})
