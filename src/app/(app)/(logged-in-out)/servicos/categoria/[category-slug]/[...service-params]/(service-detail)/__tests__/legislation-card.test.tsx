import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ModelsPrefRioService } from '@/http-busca-search/models/modelsPrefRioService'
import { PageClient } from '../page-client'

/**
 * Cards de Legislação da página de serviço (DEV-1117): o card sem link é um
 * botão que copia a norma. O nome acessível dele tem de conter o texto que se vê
 * (WCAG 2.5.3, Rótulo no nome) e dizer a ação (2.4.6), em vez de um
 * `aria-label` fixo que escondia a norma ("Copiar legislação" seis vezes).
 */

const mockToastSuccess = vi.fn()
const mockToastError = vi.fn()
vi.mock('react-hot-toast', () => ({
  default: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string) => mockToastError(message),
  },
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/servicos/categoria/imoveis/iptu-2026',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/providers/auth-status-provider', () => ({
  AuthStatusProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuthStatus: () => ({ isLoggedIn: false, isLoading: false }),
}))

const LAW_A = 'Lei nº 7.000/2021'
const LAW_B = 'Decreto nº 48.371/2021'
const LAW_C = 'Lei nº 691/1984'
const LAW_WITH_LINK_LABEL = 'Lei Complementar nº 270/2024'

const service = {
  slug: 'iptu-2026',
  nome_servico: 'IPTU 2026',
  resumo: 'Resumo sintético.',
  descricao_completa: 'Descrição sintética.',
  resultado_solicitacao: 'Resultado sintético.',
  tema_geral: 'imoveis',
  orgao_gestor: ['Órgão Exemplo'],
  autor: '',
  legislacao_relacionada: [
    LAW_A,
    LAW_B,
    LAW_C,
    `[${LAW_WITH_LINK_LABEL}](https://example.com/lc-270-2024)`,
  ],
} as ModelsPrefRioService

function renderPage() {
  return render(
    <PageClient serviceData={service} orgaoGestorName="Órgão Exemplo" />
  )
}

const legislationSection = () =>
  screen.getByRole('heading', { level: 2, name: 'Legislação' })
    .parentElement as HTMLElement

describe('página de serviço — cards de Legislação', () => {
  beforeEach(() => {
    mockToastSuccess.mockReset()
    mockToastError.mockReset()
  })

  it('cada botão se chama "Copiar" + a norma que está visível', () => {
    renderPage()
    const section = within(legislationSection())

    for (const law of [LAW_A, LAW_B, LAW_C]) {
      expect(
        section.getByRole('button', { name: `Copiar ${law}` })
      ).toBeInTheDocument()
    }
    expect(section.queryByRole('button', { name: /^Copiar legislação$/ })).toBe(
      null
    )
  })

  it('o nome de cada botão é distinto e contém o texto visível (WCAG 2.5.3)', () => {
    renderPage()
    const buttons = within(legislationSection()).getAllByRole('button')
    expect(buttons).toHaveLength(3)

    const names = buttons.map(button => {
      const visible = button.querySelector('p')?.textContent ?? ''
      const name = button.getAttribute('aria-label') ?? button.textContent ?? ''
      expect(visible).not.toBe('')
      expect(name.toLowerCase()).toContain(visible.toLowerCase())
      return name
    })
    expect(new Set(names).size).toBe(buttons.length)
  })

  it('o botão não esconde o texto da norma atrás de um aria-label', () => {
    renderPage()
    for (const button of within(legislationSection()).getAllByRole('button')) {
      expect(button).not.toHaveAttribute('aria-label')
    }
  })

  it('o "Copiar" é só para leitor de tela: a norma continua sendo o único texto visível', () => {
    renderPage()
    const button = within(legislationSection()).getByRole('button', {
      name: `Copiar ${LAW_A}`,
    })

    const hint = button.querySelector('.sr-only')
    expect(hint).toHaveTextContent(/^Copiar\s*$/)
    expect(button.querySelector('p')).toHaveTextContent(LAW_A)
    expect(button.querySelector('p')).toHaveClass('uppercase')
  })

  it('clicar copia o texto da norma e mostra "Copiado!"', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    renderPage()

    await user.click(
      within(legislationSection()).getByRole('button', {
        name: `Copiar ${LAW_B}`,
      })
    )

    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith('Copiado!')
    )
    expect(writeText).toHaveBeenCalledWith(LAW_B)
    expect(mockToastError).not.toHaveBeenCalled()
  })

  it('o card com link continua como estava: link com o nome da norma', () => {
    renderPage()
    const link = within(legislationSection()).getByRole('link', {
      name: LAW_WITH_LINK_LABEL,
    })
    expect(link).toHaveAttribute('href', 'https://example.com/lc-270-2024')
    expect(link).toHaveAttribute('target', '_blank')
  })
})
