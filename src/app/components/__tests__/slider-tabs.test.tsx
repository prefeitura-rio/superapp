import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SliderTabs } from '../slider-tabs'

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string
    children: React.ReactNode
    className?: string
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}))

const tabs = [
  { id: 'cards', label: 'Cartões', href: '/carteira' },
  { id: 'pets', label: 'Pets', href: '/carteira?pets=true' },
  { id: 'cadmicro', label: 'Veículos', href: '/carteira?mobilidade=true' },
]

describe('SliderTabs', () => {
  it('alinha a pílula com a aba ativa dentro do padding do trilho', () => {
    const { container } = render(
      <SliderTabs tabs={tabs} activeTabId="cadmicro" />
    )

    const pill = container.querySelector('.bg-secondary') as HTMLElement
    const style = pill.getAttribute('style') ?? ''
    expect(style).toContain('100% - 8px')
    expect(style).toContain('4px + 2 *')
    expect(style).not.toContain('100% / 3')
  })

  it('centraliza o label em cada aba', () => {
    const { getByRole } = render(<SliderTabs tabs={tabs} activeTabId="cards" />)

    for (const label of ['Cartões', 'Pets', 'Veículos']) {
      expect(getByRole('link', { name: label })).toHaveClass(
        'items-center',
        'justify-center',
        'text-center'
      )
    }
  })
})
