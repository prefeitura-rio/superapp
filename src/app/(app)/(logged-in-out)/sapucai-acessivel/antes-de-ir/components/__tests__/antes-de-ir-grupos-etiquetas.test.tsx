import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  SAPUCAI_ANTES_DE_IR,
  type SapucaiGrupoEtiquetas,
} from '@/constants/sapucai-antes-de-ir'
import { textoVisivel } from '@/test/texto-visivel'
import { GruposDeEtiquetas } from '../antes-de-ir-grupos-etiquetas'

function gruposDoCardDeDeficiencia(): readonly SapucaiGrupoEtiquetas[] {
  const card = SAPUCAI_ANTES_DE_IR.cards.find(
    item => item.id === 'se-voce-tem-deficiencia'
  )
  const bloco = card?.blocos.find(item => item.tipo === 'grupos-etiquetas')
  if (bloco?.tipo !== 'grupos-etiquetas')
    throw new Error('card de deficiência sem grupos de etiquetas')
  return bloco.grupos
}

const GRUPOS = gruposDoCardDeDeficiencia()

function renderGrupos() {
  return render(
    <div data-testid="card">
      <GruposDeEtiquetas grupos={GRUPOS} />
    </div>
  )
}

function botao(nome: RegExp) {
  return screen.getByRole('button', { name: nome })
}

const identificar = () => botao(/^Para se identificar/)
const sentidos = () => botao(/^Para os sentidos/)
const conforto = () => botao(/^Para o conforto/)

function painelDe(gatilho: HTMLElement) {
  const id = gatilho.getAttribute('aria-controls')
  const painel = id ? document.getElementById(id) : null
  if (!painel) throw new Error('botão sem painel')
  return painel
}

function esperaRecolhido(gatilho: HTMLElement) {
  expect(gatilho).toHaveAttribute('aria-expanded', 'false')
  const painel = painelDe(gatilho)
  expect(painel).toHaveAttribute('inert')
  expect(painel).toHaveClass('grid-rows-[0fr]')
  expect(painel).not.toHaveClass('grid-rows-[1fr]')
  expect(gatilho.querySelector('svg')).not.toHaveClass('rotate-180')
}

function esperaAberto(gatilho: HTMLElement) {
  expect(gatilho).toHaveAttribute('aria-expanded', 'true')
  const painel = painelDe(gatilho)
  expect(painel).not.toHaveAttribute('inert')
  expect(painel).toHaveClass('grid-rows-[1fr]')
  expect(gatilho.querySelector('svg')).toHaveClass('rotate-180')
}

describe('GruposDeEtiquetas: acordeão do card "Se você tem deficiência" (DEV-942)', () => {
  it('cada grupo é um botão no h4, com título, contagem e seta, e começa recolhido', () => {
    renderGrupos()

    const titulos = screen.getAllByRole('heading', { level: 4 })
    expect(titulos).toHaveLength(3)
    const botoes = [identificar(), sentidos(), conforto()]
    botoes.forEach((gatilho, indice) => {
      expect(titulos[indice]).toContainElement(gatilho)
      expect(gatilho).toHaveAttribute('type', 'button')
      esperaRecolhido(gatilho)
    })
    expect(identificar()).toHaveAccessibleName('Para se identificar 3 itens')
    expect(sentidos()).toHaveAccessibleName('Para os sentidos 4 itens')
    expect(conforto()).toHaveAccessibleName('Para o conforto 4 itens')

    // A contagem visível é só o número, à direita do título.
    const contagem = within(identificar()).getByText('3')
    expect(contagem).toHaveClass('text-xs', 'text-terciary-foreground')
    expect(within(identificar()).getByText('Para se identificar')).toHaveClass(
      'flex-1'
    )
    const seta = identificar().querySelector('svg')
    expect(seta).toHaveAttribute('aria-hidden', 'true')
    expect(seta).toHaveClass('size-4')
  })

  it('o nome acessível de cada grupo contém o texto visível, sem aria-label (WCAG 2.5.3, DEV-973)', () => {
    renderGrupos()

    for (const gatilho of [identificar(), sentidos(), conforto()]) {
      expect(gatilho).not.toHaveAttribute('aria-label')
      expect(gatilho).toHaveAccessibleName(
        expect.stringContaining(textoVisivel(gatilho))
      )
    }
    expect(textoVisivel(identificar())).toBe('Para se identificar 3')
    // "itens" fica só para o leitor de tela; na tela, só o número.
    expect(within(identificar()).getByText('itens')).toHaveClass('sr-only')
    expect(within(sentidos()).getByText('itens')).toHaveClass('sr-only')
  })

  it('alvo de toque de 44px na largura toda da caixa branca de 12px de raio', () => {
    renderGrupos()

    for (const gatilho of [identificar(), sentidos(), conforto()]) {
      expect(gatilho).toHaveClass('min-h-11', 'w-full', 'px-3')
      expect(gatilho).toHaveClass('focus-visible:ring-[3px]')
      const caixa = gatilho.closest('[data-grupo-etiquetas]')
      expect(caixa).toHaveClass('rounded-xl', 'bg-white')
    }
  })

  it('o conteúdo recolhido fica no DOM, mas inert: fora do foco e do leitor de tela', () => {
    renderGrupos()

    for (const grupo of GRUPOS) {
      for (const item of grupo.itens) {
        const chip = screen.getByText(item)
        expect(chip.closest('[inert]')).not.toBeNull()
      }
    }
    const painel = painelDe(identificar())
    expect(painel).toHaveAttribute('role', 'region')
    expect(painel).toHaveAttribute('aria-labelledby', identificar().id)
  })

  it('um grupo aberto por vez: abrir outro fecha o anterior, e clicar no aberto o fecha', async () => {
    const user = userEvent.setup()
    renderGrupos()

    await user.click(identificar())
    esperaAberto(identificar())
    esperaRecolhido(sentidos())
    esperaRecolhido(conforto())
    for (const item of GRUPOS[0].itens) {
      expect(screen.getByText(item).closest('[inert]')).toBeNull()
    }

    await user.click(sentidos())
    esperaRecolhido(identificar())
    esperaAberto(sentidos())
    esperaRecolhido(conforto())

    await user.click(sentidos())
    for (const gatilho of [identificar(), sentidos(), conforto()]) {
      esperaRecolhido(gatilho)
    }
  })

  it('abre e fecha pelo teclado (Tab, Enter e Espaço)', async () => {
    const user = userEvent.setup()
    renderGrupos()

    await user.tab()
    expect(identificar()).toHaveFocus()
    await user.keyboard('{Enter}')
    esperaAberto(identificar())

    await user.tab()
    expect(sentidos()).toHaveFocus()
    await user.keyboard(' ')
    esperaAberto(sentidos())
    esperaRecolhido(identificar())

    await user.tab()
    expect(conforto()).toHaveFocus()
  })

  it('anima só a altura (grid-template-rows) em 280ms, e sem animação com movimento reduzido', () => {
    renderGrupos()

    for (const gatilho of [identificar(), sentidos(), conforto()]) {
      const painel = painelDe(gatilho)
      expect(painel).toHaveClass(
        'grid',
        'transition-[grid-template-rows]',
        'duration-280',
        'ease-[ease]',
        'motion-reduce:transition-none'
      )
      expect(painel.firstElementChild).toHaveClass('min-h-0', 'overflow-hidden')
    }
  })
})
