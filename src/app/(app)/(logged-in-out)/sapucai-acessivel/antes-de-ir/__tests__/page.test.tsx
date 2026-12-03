import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import { EtapaChips } from '../../components/etapa-chips'
import SapucaiAcessivelLayout from '../../layout'
import SapucaiAntesDeIrPage, { metadata } from '../page'

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

function renderRoute() {
  return render(
    <SapucaiAcessivelLayout>
      <SapucaiAntesDeIrPage />
    </SapucaiAcessivelLayout>
  )
}

function getChips() {
  return screen.getByRole('navigation', {
    name: 'Etapas do Sapucaí Acessível',
  })
}

describe('Sapucaí Acessível — etapa "Antes de ir" (DEV-893)', () => {
  it('define o título da página "Antes de ir | Sapucaí Acessível"', () => {
    expect(metadata.title).toBe('Antes de ir | Sapucaí Acessível')
  })

  it('fica sob o hero compartilhado, com a ilustração oficial do repositório', () => {
    const { container } = renderRoute()

    const titulo = screen.getByRole('heading', {
      level: 1,
      name: 'Sapucaí Acessível',
    })
    const hero = titulo.closest('section')
    if (!hero) throw new Error('hero sem <section>')
    expect(
      within(hero).getByText(
        'A energia do Carnaval do Rio com recursos de acessibilidade.'
      )
    ).toBeInTheDocument()

    const imagens = container.querySelectorAll('img')
    expect(imagens).toHaveLength(1)
    expect(hero).toContainElement(imagens[0])
    expect(decodeURIComponent(imagens[0].getAttribute('src') ?? '')).toContain(
      '/banners/home/sapucai-acessivel.png'
    )
    expect(container.querySelectorAll('main')).toHaveLength(1)
    expect(container.querySelectorAll('h1')).toHaveLength(1)
  })

  it('mostra o título e o texto de apoio da etapa, com a tipografia do Figma (apoio em 12px no mobile, DEV-922)', () => {
    renderRoute()

    const titulo = screen.getByRole('heading', {
      level: 2,
      name: 'O que você precisa saber antes de ir para o Carnaval',
    })
    expect(titulo).toHaveClass(
      'text-xl',
      'leading-6',
      'font-medium',
      'text-foreground'
    )
    const regiao = screen.getByRole('region', {
      name: 'O que você precisa saber antes de ir para o Carnaval',
    })
    expect(
      within(regiao).getByText(
        'Veja os horários, o que levar e como se planejar para curtir o desfile com tranquilidade.'
      )
    ).toHaveClass(
      'text-xs',
      'leading-4',
      'md:text-sm',
      'md:leading-5',
      'text-foreground-light'
    )
    expect(regiao).toHaveClass('gap-2', 'pt-6')
  })

  it('não mostra os chips das etapas: o título vem logo depois do hero, 24px abaixo (DEV-909)', () => {
    const { container } = renderRoute()

    expect(
      screen.queryByRole('navigation', {
        name: 'Etapas do Sapucaí Acessível',
      })
    ).not.toBeInTheDocument()
    expect(container.querySelector('[data-etapa]')).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Antes de ir' })
    ).not.toBeInTheDocument()

    const hero = screen.getByRole('heading', { level: 1 }).closest('section')
    if (!hero) throw new Error('hero sem <section>')
    const regiao = screen.getByRole('region', {
      name: 'O que você precisa saber antes de ir para o Carnaval',
    })
    expect(hero.nextElementSibling).toBe(regiao)
    expect(regiao).toHaveClass('pt-6')
  })

  it('mostra o carrossel dos 6 cards abaixo do título (DEV-894)', () => {
    renderRoute()

    const titulo = screen.getByRole('heading', { level: 2 })
    const carrossel = screen.getByRole('region', {
      name: 'Informações antes de ir',
    })
    expect(carrossel).toHaveAttribute('aria-roledescription', 'carrossel')
    expect(
      titulo.compareDocumentPosition(carrossel) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      carrossel.querySelectorAll('[aria-roledescription="card"]')
    ).toHaveLength(6)
    // Sem setas nas laterais da faixa: elas ficam na linha do título (DEV-922;
    // posição e estado no teste do carrossel). Sem pontos (DEV-908). Os
    // únicos botões da faixa são os do acordeão do card de deficiência
    // (DEV-942).
    const botoes = within(carrossel).queryAllByRole('button', { hidden: true })
    expect(botoes).toHaveLength(3)
    for (const botao of botoes) {
      expect(botao).toHaveAttribute('aria-expanded')
    }
  })

  it('termina com "Anterior" (Página Inicial) e "Próxima" (Como chegar, azul-marinho sem "em breve"), depois do carrossel (PREF-782, DEV-941)', () => {
    const { container } = renderRoute()

    const navegacao = screen.getByRole('navigation', {
      name: 'Navegação entre etapas',
    })
    const carrossel = screen.getByRole('region', {
      name: 'Informações antes de ir',
    })
    expect(carrossel.nextElementSibling).toBe(navegacao)
    expect(container.querySelector('main')?.lastElementChild).toBe(navegacao)

    const anterior = within(navegacao).getByRole('link', {
      name: 'Anterior: Página Inicial',
    })
    expect(anterior).toHaveAttribute('href', '/sapucai-acessivel')
    const proxima = within(navegacao).getByRole('link', {
      name: 'Próxima: Como chegar',
    })
    expect(proxima).not.toHaveAttribute('href')
    expect(proxima).toHaveAttribute('aria-disabled', 'true')
    expect(proxima).toHaveClass('bg-sapucai-titulo', 'text-sapucai-claro')
    expect(within(proxima).queryByText(/em breve/i)).not.toBeInTheDocument()
  })

  it('a partir de 1200px, o título ocupa os 896px, sem o recuo de 16px', () => {
    renderRoute()

    expect(
      screen.getByRole('region', {
        name: 'O que você precisa saber antes de ir para o Carnaval',
      })
    ).toHaveClass('px-4', 'min-[1200px]:px-0')
  })
})

describe('EtapaChips — componente reutilizável (DEV-893)', () => {
  it('mostra um chip por etapa, na ordem da jornada', () => {
    render(<EtapaChips etapaAtual="antes-de-ir" />)

    const chips = within(getChips()).getAllByRole('link')
    expect(chips.map(chip => chip.getAttribute('data-etapa'))).toEqual(
      SAPUCAI_ACESSIVEL.etapas.map(etapa => etapa.id)
    )
    expect(within(getChips()).getAllByRole('listitem')).toHaveLength(4)
  })

  it('ativo em #13335a com texto claro; demais em #e4e4e7; todos com 44px de altura mínima', () => {
    render(<EtapaChips etapaAtual="antes-de-ir" />)

    for (const chip of within(getChips()).getAllByRole('link')) {
      expect(chip).toHaveClass('min-h-11')
      if (chip.getAttribute('data-etapa') === 'antes-de-ir') {
        expect(chip).toHaveClass('bg-sapucai-titulo', 'text-sapucai-claro')
        expect(chip).not.toHaveClass('bg-sapucai-chip')
      } else {
        expect(chip).toHaveClass('bg-sapucai-chip', 'text-sapucai-texto')
        expect(chip).not.toHaveAttribute('aria-current')
      }
    }
  })

  it('chips sem formato de pílula: raio de 16px, como os cards da área (DEV-904)', () => {
    render(<EtapaChips etapaAtual="antes-de-ir" />)

    const chips = within(getChips()).getAllByRole('link')
    const incluiChipEmBreve = chips.some(chip => chip.tagName !== 'A')
    expect(incluiChipEmBreve).toBe(true)
    for (const chip of chips) {
      expect(chip).toHaveClass('rounded-2xl')
      expect(chip).not.toHaveClass('rounded-full')
    }
  })

  it('etapa sem página não navega: sem href, aria-disabled e "em breve"', () => {
    render(<EtapaChips etapaAtual="antes-de-ir" />)

    for (const etapa of SAPUCAI_ACESSIVEL.etapas.filter(e => !e.disponivel)) {
      const chip = within(getChips()).getByRole('link', {
        name: `${etapa.titulo}, em breve`,
      })
      expect(chip.tagName).not.toBe('A')
      expect(chip).not.toHaveAttribute('href')
      expect(chip).not.toHaveAttribute('tabindex')
      expect(chip).toHaveAttribute('aria-disabled', 'true')
    }
  })

  it('serve às próximas etapas: o ativo segue `etapaAtual`', () => {
    render(<EtapaChips etapaAtual="como-chegar" />)

    const nav = getChips()
    const ativo = nav.querySelector('[aria-current="page"]')
    expect(ativo).toHaveAttribute('data-etapa', 'como-chegar')
    expect(ativo).toHaveAttribute('href', '/sapucai-acessivel/como-chegar')
    expect(ativo).toHaveClass('bg-sapucai-titulo', 'text-sapucai-claro')

    const antesDeIr = within(nav).getByRole('link', { name: 'Antes de ir' })
    expect(antesDeIr).not.toHaveAttribute('aria-current')
    expect(antesDeIr).toHaveClass('bg-sapucai-chip')
  })
})
