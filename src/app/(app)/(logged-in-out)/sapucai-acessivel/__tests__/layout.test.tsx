import { existsSync } from 'node:fs'
import path from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SapucaiAcessivelLayout, { metadata } from '../layout'
import SapucaiAcessivelPage from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

const ROUTE_DIR = path.resolve(__dirname, '..')

function renderRoute() {
  return render(
    <SapucaiAcessivelLayout>
      <SapucaiAcessivelPage />
    </SapucaiAcessivelLayout>
  )
}

describe('Sapucaí Acessível — layout compartilhado (DEV-866)', () => {
  it('mostra o hero com o título e a frase da campanha', () => {
    renderRoute()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Sapucaí Acessível' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'A energia do Carnaval do Rio com recursos de acessibilidade.'
      )
    ).toBeInTheDocument()
  })

  it('renderiza o cabeçalho do app e um único <main> com exatamente um H1', () => {
    const { container } = renderRoute()

    expect(screen.getByTestId('header')).toBeInTheDocument()
    expect(container.querySelectorAll('main, [role="main"]')).toHaveLength(1)
    expect(container.querySelectorAll('h1')).toHaveLength(1)
  })

  it('limita a largura do conteúdo a max-w-4xl', () => {
    const { container } = renderRoute()

    const wrapper = container.firstElementChild
    expect(wrapper).toHaveClass('max-w-4xl', 'mx-auto')
  })

  it('renderiza o conteúdo da rota dentro do <main>, abaixo do hero', () => {
    const { container } = render(
      <SapucaiAcessivelLayout>
        <p data-testid="etapa">conteúdo da etapa</p>
      </SapucaiAcessivelLayout>
    )

    const main = container.querySelector('main')
    expect(main).toContainElement(screen.getByTestId('etapa'))
    expect(main?.firstElementChild).toContainElement(
      screen.getByRole('heading', { level: 1 })
    )
  })

  it('define título e descrição da página', () => {
    expect(metadata.title).toBe('Sapucaí Acessível')
    expect(metadata.description).toBe(
      'A energia do Carnaval do Rio com recursos de acessibilidade.'
    )
  })
})

describe('Sapucaí Acessível — rotas filhas (DEV-866, DEV-893, DEV-896)', () => {
  it.each(['antes-de-ir', 'como-chegar'])('%s tem página própria', etapa => {
    expect(existsSync(path.join(ROUTE_DIR, etapa, 'page.tsx'))).toBe(true)
  })

  it.each(['na-sapucai', 'como-voltar'])(
    '%s ainda não tem pasta: a rota cai no 404 do app',
    etapa => {
      expect(existsSync(path.join(ROUTE_DIR, etapa))).toBe(false)
    }
  )
})
