import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { InscricaoImobiliariaForm } from '../inscricao-imobiliaria-form'

const push = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, back: vi.fn() }),
}))

describe('InscricaoImobiliariaForm', () => {
  beforeEach(() => {
    push.mockClear()
  })

  test('não aplica máscara enquanto o cidadão digita', async () => {
    const user = userEvent.setup()
    render(<InscricaoImobiliariaForm />)

    const campo = screen.getByLabelText('Inscrição imobiliária')

    await user.type(campo, '05217663')

    expect(campo).toHaveValue('05217663')
  })

  test('aceita a inscrição sem os zeros à esquerda e completa até 8 posições', async () => {
    const user = userEvent.setup()
    render(<InscricaoImobiliariaForm />)

    const campo = screen.getByLabelText('Inscrição imobiliária')
    await user.type(campo, '18')
    expect(campo).toHaveValue('18')

    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        '/divida-ativa/imoveis/novo/confirmar?inscricao=00000018'
      )
    )
  })

  test('ignora o que o cidadão digitar além do oitavo dígito', async () => {
    const user = userEvent.setup()
    render(<InscricaoImobiliariaForm />)

    const campo = screen.getByLabelText('Inscrição imobiliária')

    await user.type(campo, '0521766399999')

    expect(campo).toHaveValue('05217663')
  })

  test('não avança com o campo vazio', async () => {
    const user = userEvent.setup()
    render(<InscricaoImobiliariaForm />)

    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(
      await screen.findByText('Digite a inscrição imobiliária.')
    ).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })

  test('leva à confirmação carregando só os dígitos na URL', async () => {
    const user = userEvent.setup()
    render(<InscricaoImobiliariaForm />)

    await user.type(screen.getByLabelText('Inscrição imobiliária'), '05217663')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        '/divida-ativa/imoveis/novo/confirmar?inscricao=05217663'
      )
    )
  })

  test('explica onde encontrar o número', () => {
    render(<InscricaoImobiliariaForm />)

    expect(
      screen.getByText(/Ele está no canto superior direito do boleto/)
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Digite somente números, sem pontos ou traços/)
    ).toBeInTheDocument()
  })
})
