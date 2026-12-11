import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { cancelarRequerimento } from '@/actions/divida-ativa/cancelar-requerimento'
import { emitirGuiaParcelamento } from '@/actions/divida-ativa/emitir-guia-parcelamento'

import { RequerimentoAcoes } from '../requerimento-acoes'

vi.mock('@/actions/divida-ativa/cancelar-requerimento', () => ({
  cancelarRequerimento: vi.fn(),
}))
vi.mock('@/actions/divida-ativa/emitir-guia-parcelamento', () => ({
  emitirGuiaParcelamento: vi.fn(),
}))

const toastError = vi.fn()
const toastSuccess = vi.fn()
vi.mock('react-hot-toast', () => ({
  default: {
    error: (...args: unknown[]) => toastError(...args),
    success: (...args: unknown[]) => toastSuccess(...args),
  },
}))

const PDF =
  'https://daminternethom.rio.rj.gov.br/repositoriorelatorioscertidao/GUIA_1.pdf'

const PROPS = {
  protocolo: '000146679',
  protocoloFormatado: '000146679/2026',
  temGuia: false,
  podeCancelar: false,
}

describe('RequerimentoAcoes', () => {
  beforeEach(() => {
    vi.mocked(cancelarRequerimento).mockReset()
    vi.mocked(emitirGuiaParcelamento).mockReset()
    toastError.mockClear()
    toastSuccess.mockClear()
  })

  test('sem guia e já respondido, não renderiza nada', () => {
    const { container } = render(<RequerimentoAcoes {...PROPS} />)

    expect(container).toBeEmptyDOMElement()
  })

  describe('guia de parcelamento', () => {
    test('gera o PDF pelo protocolo e vira o link para abrir', async () => {
      vi.mocked(emitirGuiaParcelamento).mockResolvedValue({
        success: true,
        data: { urlPdf: PDF },
      })
      const user = userEvent.setup()
      render(<RequerimentoAcoes {...PROPS} temGuia />)

      await user.click(
        screen.getByRole('button', { name: 'Emitir guia de parcelamento' })
      )

      const link = await screen.findByRole('link', { name: 'Abrir guia (PDF)' })
      expect(emitirGuiaParcelamento).toHaveBeenCalledWith('000146679')
      expect(link).toHaveAttribute('href', PDF)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    })

    test('recusa da API vira toast e o botão continua', async () => {
      vi.mocked(emitirGuiaParcelamento).mockResolvedValue({
        success: false,
        error: 'Requerimento não possui guia de pagamento para impressão.',
        status: 400,
      })
      const user = userEvent.setup()
      render(<RequerimentoAcoes {...PROPS} temGuia />)

      await user.click(
        screen.getByRole('button', { name: 'Emitir guia de parcelamento' })
      )

      await waitFor(() =>
        expect(toastError).toHaveBeenCalledWith(
          'Requerimento não possui guia de pagamento para impressão.'
        )
      )
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    test('link fora do domínio da Prefeitura não vira href', async () => {
      vi.mocked(emitirGuiaParcelamento).mockResolvedValue({
        success: true,
        data: { urlPdf: 'https://exemplo.com/guia.pdf' },
      })
      const user = userEvent.setup()
      render(<RequerimentoAcoes {...PROPS} temGuia />)

      await user.click(
        screen.getByRole('button', { name: 'Emitir guia de parcelamento' })
      )

      await waitFor(() => expect(toastError).toHaveBeenCalled())
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
  })

  describe('cancelamento', () => {
    // O cancelamento não se desfaz: o botão do card só abre a confirmação.
    test('o botão do card não cancela, abre a confirmação', async () => {
      const user = userEvent.setup()
      render(<RequerimentoAcoes {...PROPS} podeCancelar />)

      await user.click(
        screen.getByRole('button', { name: 'Cancelar requerimento' })
      )

      expect(
        await screen.findByText(
          'Você tem certeza que gostaria de cancelar o requerimento 000146679/2026?'
        )
      ).toBeInTheDocument()
      expect(cancelarRequerimento).not.toHaveBeenCalled()
    })

    test('"Voltar" fecha sem cancelar', async () => {
      const user = userEvent.setup()
      render(<RequerimentoAcoes {...PROPS} podeCancelar />)

      await user.click(
        screen.getByRole('button', { name: 'Cancelar requerimento' })
      )
      await user.click(await screen.findByRole('button', { name: 'Voltar' }))

      await waitFor(() =>
        expect(
          screen.queryByText(/Você tem certeza que gostaria de cancelar/)
        ).not.toBeInTheDocument()
      )
      expect(cancelarRequerimento).not.toHaveBeenCalled()
    })

    test('confirmado, cancela pelo protocolo e avisa', async () => {
      vi.mocked(cancelarRequerimento).mockResolvedValue({
        success: true,
        data: null,
      })
      const user = userEvent.setup()
      render(<RequerimentoAcoes {...PROPS} podeCancelar />)

      await user.click(
        screen.getByRole('button', { name: 'Cancelar requerimento' })
      )
      const confirmar = await screen.findAllByRole('button', {
        name: 'Cancelar requerimento',
      })
      await user.click(confirmar[confirmar.length - 1])

      await waitFor(() =>
        expect(toastSuccess).toHaveBeenCalledWith('Requerimento cancelado.')
      )
      expect(cancelarRequerimento).toHaveBeenCalledWith('000146679')
      expect(cancelarRequerimento).toHaveBeenCalledTimes(1)
    })

    test('recusa da API vira toast e a confirmação continua aberta', async () => {
      vi.mocked(cancelarRequerimento).mockResolvedValue({
        success: false,
        error: 'Requerimento já respondido e não pode ser cancelado.',
        status: 400,
      })
      const user = userEvent.setup()
      render(<RequerimentoAcoes {...PROPS} podeCancelar />)

      await user.click(
        screen.getByRole('button', { name: 'Cancelar requerimento' })
      )
      const confirmar = await screen.findAllByRole('button', {
        name: 'Cancelar requerimento',
      })
      await user.click(confirmar[confirmar.length - 1])

      await waitFor(() =>
        expect(toastError).toHaveBeenCalledWith(
          'Requerimento já respondido e não pode ser cancelado.'
        )
      )
      expect(
        screen.getByText(/Você tem certeza que gostaria de cancelar/)
      ).toBeInTheDocument()
      expect(toastSuccess).not.toHaveBeenCalled()
    })
  })
})
