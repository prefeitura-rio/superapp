import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EmpregosPageClient } from '../empregos-page-client'
import type { VagaCardData } from '../vaga-card'

const searchParams = { current: new URLSearchParams() }

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/servicos/trabalho',
  useSearchParams: () => searchParams.current,
}))
// Seções que dependem de sessão ou rede e não entram neste teste.
vi.mock('../area-candidato/area-candidato', () => ({
  AreaCandidato: () => null,
}))
vi.mock('../all-vagas', () => ({
  AllVagas: () => <h2>Encontre seu trabalho</h2>,
}))
// As recomendadas vêm do navegador (rota privada); aqui, só o que a seção recebe.
const recomendadasDoUsuario = { current: [] as VagaCardData[] }
vi.mock('../use-vagas-recomendadas', () => ({
  useVagasRecomendadas: () => recomendadasDoUsuario.current,
}))

function card(id: string, titulo: string): VagaCardData {
  return {
    id,
    slug: `${titulo.toLowerCase().replace(/\s+/g, '-')}-${id}`,
    titulo,
    empresaNome: 'Estúdio Carioca',
    badges: [],
  }
}

const recomendadas = [
  card('r1', 'Designer de interface'),
  card('r2', 'Designer grafico'),
]
const recentes = [card('n1', 'Auxiliar administrativo')]

function secao(titulo: string) {
  const heading = screen.getByRole('heading', { level: 2, name: titulo })
  // O H2 e a faixa de cards são irmãos: a faixa é o próximo bloco depois do título.
  const faixa = heading.parentElement?.nextElementSibling as HTMLElement
  return { heading, faixa }
}

describe('EmpregosPageClient — Vagas com o seu perfil', () => {
  beforeEach(() => {
    searchParams.current = new URLSearchParams()
    recomendadasDoUsuario.current = []
    // jsdom não implementa ResizeObserver (usado nos carrosséis de vagas).
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('mostra as recomendadas depois de "Mais recentes" e antes da listagem, com link para cada vaga', () => {
    recomendadasDoUsuario.current = recomendadas
    render(<EmpregosPageClient recentVagas={recentes} />)

    const titulos = screen
      .getAllByRole('heading', { level: 2 })
      .map(h => h.textContent)
    expect(titulos).toEqual([
      'Mais recentes',
      'Vagas com o seu perfil',
      'Encontre seu trabalho',
    ])

    const { faixa } = secao('Vagas com o seu perfil')
    const links = within(faixa).getAllByRole('link')
    expect(links.map(l => l.getAttribute('href'))).toEqual([
      '/servicos/trabalho/designer-de-interface-r1',
      '/servicos/trabalho/designer-grafico-r2',
    ])
  })

  it('não mostra percentual de compatibilidade', () => {
    recomendadasDoUsuario.current = recomendadas
    render(<EmpregosPageClient recentVagas={recentes} />)

    expect(secao('Vagas com o seu perfil').faixa).not.toHaveTextContent('%')
  })

  it('sem recomendadas, a seção some e "Mais recentes" continua', () => {
    recomendadasDoUsuario.current = []
    render(<EmpregosPageClient recentVagas={recentes} />)

    expect(
      screen.queryByRole('heading', { name: 'Vagas com o seu perfil' })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Mais recentes' })
    ).toBeInTheDocument()
  })

  it('enquanto as recomendadas não chegam (ou sem login), a seção não aparece', () => {
    render(<EmpregosPageClient recentVagas={recentes} />)

    expect(
      screen.queryByRole('heading', { name: 'Vagas com o seu perfil' })
    ).not.toBeInTheDocument()
  })

  it('a partir da página 2 da listagem, some junto com "Mais recentes"', () => {
    searchParams.current = new URLSearchParams('page=2')
    recomendadasDoUsuario.current = recomendadas
    render(<EmpregosPageClient recentVagas={recentes} />)

    expect(
      screen.queryByRole('heading', { name: 'Vagas com o seu perfil' })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Mais recentes' })
    ).not.toBeInTheDocument()
  })

  it('com uma vaga só, mostra só esse card e esconde as setas', () => {
    recomendadasDoUsuario.current = [recomendadas[0]]
    render(<EmpregosPageClient recentVagas={recentes} />)

    const { faixa } = secao('Vagas com o seu perfil')
    expect(within(faixa).getAllByRole('link')).toHaveLength(1)
    expect(
      screen.queryByRole('button', { name: /^Vagas com o seu perfil:/ })
    ).not.toBeInTheDocument()
  })

  it('usa o card claro com o tamanho do card de "Mais recentes"', () => {
    recomendadasDoUsuario.current = recomendadas
    render(<EmpregosPageClient recentVagas={recentes} />)

    const [cardPerfil] = within(
      secao('Vagas com o seu perfil').faixa
    ).getAllByRole('link')
    const [cardRecente] = within(secao('Mais recentes').faixa).getAllByRole(
      'link'
    )
    expect(cardPerfil).toHaveClass('w-[262px]', 'bg-background')
    expect(cardPerfil).not.toHaveClass('bg-[#3E5782]')
    expect(cardRecente).toHaveClass('w-[262px]', 'bg-[#3E5782]')
  })

  it('os badges do card claro seguem o padrão dos cards claros do app, com ícone', () => {
    const comBadge: VagaCardData = {
      ...recomendadas[0],
      badges: [{ text: 'Efetivo (CLT)', type: 'regime' }],
    }
    recomendadasDoUsuario.current = [comBadge]
    render(<EmpregosPageClient recentVagas={recentes} />)

    const badge = within(secao('Vagas com o seu perfil').faixa)
      .getByText('Efetivo (CLT)')
      .closest('span[class*="rounded-full"]')
    expect(badge).toHaveClass('bg-foreground/5', 'text-[#52525C]')
    expect(badge?.querySelector('svg')).not.toBeNull()
  })

  it('os botões de rolagem de cada faixa têm nomes diferentes', () => {
    recomendadasDoUsuario.current = recomendadas
    render(
      <EmpregosPageClient
        recentVagas={[...recentes, card('n2', 'Recepcionista')]}
      />
    )

    expect(
      screen.getByRole('button', { name: 'Vagas com o seu perfil: próximo' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Mais recentes: próximo' })
    ).toBeInTheDocument()
  })
})
