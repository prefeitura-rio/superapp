import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { VehicleDocument } from '@/lib/cadmicro/types'
import { VerifiedDocumentSection } from '../verified-document-section'

const pdfDialog = vi.hoisted(() => ({
  props: null as null | {
    open: boolean
    fileUrl: string | null
    vehicleId?: string
    title?: string
  },
}))

vi.mock('@/app/components/cadmicro/pdf-preview-dialog', () => ({
  PdfPreviewDialog: (props: {
    open: boolean
    fileUrl: string | null
    vehicleId?: string
    title?: string
  }) => {
    pdfDialog.props = props
    return props.open ? <div role="dialog">{props.title}</div> : null
  },
}))

vi.mock('@/hooks/cadmicro/use-cadmicro-signed-url', () => ({
  useCadmicroSignedUrl: () => ({ url: null, isLoading: false, isError: false }),
  useInvalidateCadmicroSignedUrl: () => () => {},
}))

const pdfDocument: VehicleDocument = {
  fileName: 'nota-fiscal.pdf',
  fileSizeLabel: '1,2 MB',
  fileSizeBytes: 1200000,
  url: 'https://storage.googleapis.com/bucket/mobilidade/1/invoice/nota.pdf',
  verified: true,
}

function renderSection(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('VerifiedDocumentSection', () => {
  it('abre o modal de PDF com a URL estável e o veículo, sem iframe', async () => {
    const user = userEvent.setup()
    pdfDialog.props = null

    renderSection(
      <VerifiedDocumentSection
        title="Nota Fiscal"
        document={pdfDocument}
        vehicleId="veh-1"
      />
    )

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.querySelector('iframe')).toBeNull()

    await user.click(
      screen.getByRole('button', { name: 'Visualizar nota-fiscal.pdf' })
    )

    expect(screen.getByRole('dialog')).toHaveTextContent('Nota Fiscal')
    expect(pdfDialog.props).toMatchObject({
      open: true,
      fileUrl: pdfDocument.url,
      vehicleId: 'veh-1',
      title: 'Nota Fiscal',
    })
    expect(document.querySelector('iframe')).toBeNull()
  })
})
