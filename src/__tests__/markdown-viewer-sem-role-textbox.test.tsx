import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MarkdownViewer } from '@/components/blocks/editor-md/markdown-viewer'

/**
 * DEV-1116 — o `MarkdownViewer` (descrição de vaga, de curso, de serviço e
 * legislação) usa o Tiptap só para ler. O Tiptap põe `role="textbox"` no
 * elemento do editor, e o leitor de tela anuncia cada bloco de texto como um
 * campo de edição sem nome (WCAG 4.1.2; axe `aria-input-field-name`). O texto
 * precisa ser exposto como conteúdo (parágrafos, listas e links), sem o papel
 * de campo de formulário.
 */

const CONTENT = [
  'Atendimento ao público na **loja** e [consulta ao edital](https://example.com/edital).',
  '',
  '- Requisito um',
  '- Requisito dois',
].join('\n')

async function renderViewer(content = CONTENT, className?: string) {
  const utils = render(
    <MarkdownViewer content={content} className={className} />
  )
  await screen.findByText(/Atendimento ao público/)
  return utils
}

function proseMirrorRoot(container: HTMLElement): HTMLElement {
  const root = container.querySelector<HTMLElement>('.ProseMirror')
  if (!root) throw new Error('elemento .ProseMirror não renderizado')
  return root
}

describe('MarkdownViewer — texto só de leitura sem papel de campo de texto', () => {
  it('não expõe nenhum textbox na árvore de acessibilidade', async () => {
    const { container } = await renderViewer()

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(container.querySelector('[role="textbox"]')).toBeNull()
    expect(proseMirrorRoot(container)).not.toHaveAttribute('role', 'textbox')
  })

  it('o elemento do editor continua não editável', async () => {
    const { container } = await renderViewer()

    expect(proseMirrorRoot(container)).toHaveAttribute(
      'contenteditable',
      'false'
    )
  })

  it('mantém o conteúdo exposto como parágrafos, listas e links', async () => {
    await renderViewer()

    expect(
      screen.getByRole('link', { name: 'consulta ao edital' })
    ).toHaveAttribute('href', 'https://example.com/edital')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Requisito dois')).toBeInTheDocument()
  })

  it('continua sem textbox quando o conteúdo muda', async () => {
    const { container, rerender } = await renderViewer()

    rerender(<MarkdownViewer content={'Texto novo\n\n1. Passo um'} />)
    await screen.findByText('Texto novo')

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(container.querySelector('[role="textbox"]')).toBeNull()
  })

  it('não muda a aparência: os estilos prose e a className seguem no invólucro', async () => {
    const { container } = await renderViewer(CONTENT, 'meu-estilo')

    const wrapper = container.firstElementChild
    expect(wrapper).toHaveClass('prose', 'prose-sm', 'max-w-none', 'meu-estilo')
    expect(proseMirrorRoot(container)).toHaveClass('tiptap', 'ProseMirror')
  })

  it('sem conteúdo mostra só o aviso, sem textbox', () => {
    const { container } = render(<MarkdownViewer content="" />)

    expect(screen.getByText('Nenhum conteúdo disponível')).toBeInTheDocument()
    expect(container.querySelector('[role="textbox"]')).toBeNull()
  })
})
