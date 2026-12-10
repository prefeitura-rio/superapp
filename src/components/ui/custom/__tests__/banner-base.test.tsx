import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BannerBase } from '../banner-base'

const push = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}))

const headingSelector = 'h1, h2, h3, h4, h5, h6, [role="heading"]'

describe('BannerBase', () => {
  it('mostra o título sem criar heading na página', () => {
    const { container } = render(
      <BannerBase title="Fique em dia!" subtitle="Saiba mais" color="#000" />
    )

    expect(screen.getByText('Fique em dia!')).toBeInTheDocument()
    expect(screen.getByText('Saiba mais')).toBeInTheDocument()
    expect(container.querySelectorAll(headingSelector)).toHaveLength(0)
  })

  it('não renderiza elemento de título vazio', () => {
    const { container } = render(
      <BannerBase
        title=""
        color="#000"
        logo={<span>Encontre seu trabalho</span>}
      />
    )

    expect(screen.getByText('Encontre seu trabalho')).toBeInTheDocument()
    expect(container.querySelectorAll(headingSelector)).toHaveLength(0)
    expect(container.querySelectorAll('p')).toHaveLength(0)
  })
})

describe('BannerBase — navegação', () => {
  const assign = vi.fn()

  afterEach(() => {
    push.mockClear()
    assign.mockClear()
    vi.unstubAllGlobals()
  })

  function clickBanner(route: string) {
    vi.stubGlobal('location', { ...window.location, assign })
    render(<BannerBase title="Cadastre" color="#000" route={route} />)
    fireEvent.click(screen.getByRole('button'))
  }

  it('rota do app navega pelo roteador', () => {
    clickBanner('/servicos/cursos')

    expect(push).toHaveBeenCalledWith('/servicos/cursos')
    expect(assign).not.toHaveBeenCalled()
  })

  it('URL externa faz navegação completa', () => {
    clickBanner('https://exemplo.gov.br/pagina')

    expect(assign).toHaveBeenCalledWith('https://exemplo.gov.br/pagina')
    expect(push).not.toHaveBeenCalled()
  })

  // A rota de login responde com um redirect ao Keycloak (DEV-1103): não é uma
  // página do app, então o roteador do Next.js não pode tentar abri-la.
  it('rota de login (/api/auth/login) faz navegação completa, não pelo roteador', () => {
    clickBanner('/api/auth/login?returnUrl=%2Fcarteira%3Fmobilidade%3Dtrue')

    expect(assign).toHaveBeenCalledWith(
      '/api/auth/login?returnUrl=%2Fcarteira%3Fmobilidade%3Dtrue'
    )
    expect(push).not.toHaveBeenCalled()
  })
})
