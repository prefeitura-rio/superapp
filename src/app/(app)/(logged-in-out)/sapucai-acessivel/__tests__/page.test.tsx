import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SapucaiAcessivelLayout from '../layout'
import SapucaiAcessivelPage from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

function renderRoute() {
  return render(
    <SapucaiAcessivelLayout>
      <SapucaiAcessivelPage />
    </SapucaiAcessivelLayout>
  )
}

function getEtapasList() {
  return within(screen.getByRole('region', { name: 'Etapas' })).getByRole(
    'list'
  )
}

describe('Sapucaí Acessível — página inicial (DEV-867)', () => {
  it('mostra o hero com o título e a frase das constantes, 120px no mobile e 160px a partir de 768px', () => {
    renderRoute()

    const titulo = screen.getByRole('heading', {
      level: 1,
      name: 'Sapucaí Acessível',
    })
    expect(
      screen.getByText('Acessibilidade do início ao fim do Carnaval')
    ).toBeInTheDocument()

    const hero = titulo.closest('section')
    expect(hero).toHaveClass('h-30', 'md:h-40')
  })

  it('mostra os 4 cards na ordem das etapas, cada um um link para a etapa', () => {
    renderRoute()

    const links = within(getEtapasList()).getAllByRole('link')
    expect(links).toHaveLength(4)
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      '/sapucai-acessivel/antes-de-ir',
      '/sapucai-acessivel/como-chegar',
      '/sapucai-acessivel/na-sapucai',
      '/sapucai-acessivel/como-voltar',
    ])
    expect(links.map(link => link.textContent)).toEqual([
      expect.stringContaining('Antes de ir'),
      expect.stringContaining('Como chegar'),
      expect.stringContaining('Na Sapucaí'),
      expect.stringContaining('Como voltar'),
    ])
  })

  it('dá a cada card o nome acessível "título + descrição"', () => {
    renderRoute()

    for (const etapa of SAPUCAI_ACESSIVEL.etapas.filter(e => e.disponivel)) {
      expect(
        screen.getByRole('link', {
          name: `${etapa.titulo}, ${etapa.descricao}`,
        })
      ).toHaveAttribute('href', etapa.href)
    }
  })

  it('marca as etapas indisponíveis com "em breve", no texto e no nome acessível', () => {
    renderRoute()

    const indisponiveis = SAPUCAI_ACESSIVEL.etapas.filter(e => !e.disponivel)
    expect(indisponiveis.length).toBeGreaterThan(0)

    for (const etapa of indisponiveis) {
      const link = screen.getByRole('link', {
        name: `${etapa.titulo}, ${etapa.descricao}, em breve`,
      })
      expect(within(link).getByText('Em breve')).toBeInTheDocument()
    }

    for (const etapa of SAPUCAI_ACESSIVEL.etapas.filter(e => e.disponivel)) {
      const link = screen.getByRole('link', {
        name: `${etapa.titulo}, ${etapa.descricao}`,
      })
      expect(within(link).queryByText('Em breve')).not.toBeInTheDocument()
    }
  })

  it('usa grade 2×2 até 1199px, com linhas de mesma altura, e 4 colunas a partir de 1200px', () => {
    renderRoute()

    const lista = getEtapasList()
    expect(lista).toHaveClass(
      'grid',
      'grid-cols-2',
      'auto-rows-fr',
      'min-[1200px]:grid-cols-4'
    )
    expect(lista.className).not.toMatch(/(?:^|\s)(?:sm|md|lg|xl):grid-cols-/)
  })

  it('cards preenchem a célula, com altura mínima de 124px, alvo de toque ≥44px e foco visível', () => {
    renderRoute()

    for (const link of within(getEtapasList()).getAllByRole('link')) {
      expect(link).toHaveClass(
        'h-full',
        'min-h-31',
        'min-w-11',
        'focus-visible:ring-2',
        'focus-visible:ring-ring'
      )
      expect(link.closest('li')).toHaveClass('h-full')
    }
  })

  it('não traz texto próprio: título, descrição e rótulo saem das constantes', () => {
    renderRoute()

    for (const etapa of SAPUCAI_ACESSIVEL.etapas) {
      expect(screen.getByText(etapa.titulo)).toBeInTheDocument()
      expect(screen.getByText(etapa.descricao)).toBeInTheDocument()
    }
  })
})
