import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { TextBlock } from '@/app/components/service/TextBlocks'

const LONG_MARKDOWN = 'a'.repeat(501)

describe('TextBlock — markdown (Typesense path)', () => {
  it('shows "Ver mais" for long content and expands by removing maxHeight', async () => {
    const user = userEvent.setup()

    render(
      <TextBlock
        title="Principais informações"
        content={LONG_MARKDOWN}
        contentFormat="markdown"
        renderContent={content => <p>{content}</p>}
      />
    )

    const wrapper = screen.getByTestId('markdown-text-block-content')
    expect(wrapper).toHaveStyle({ maxHeight: '160px' })

    const button = screen.getByRole('button', { name: 'Ver mais' })
    expect(button).toHaveAttribute('aria-expanded', 'false')

    await user.click(button)

    expect(screen.getByRole('button', { name: 'Ver menos' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(wrapper).not.toHaveStyle({ maxHeight: '160px' })
    expect(wrapper.style.maxHeight).toBe('')
  })

  it('does not show "Ver mais" for short content', () => {
    render(
      <TextBlock
        title="Resumo"
        content="Texto curto"
        contentFormat="markdown"
        renderContent={content => <p>{content}</p>}
      />
    )

    expect(
      screen.queryByRole('button', { name: 'Ver mais' })
    ).not.toBeInTheDocument()
  })
})
