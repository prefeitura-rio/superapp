'use client'

import { FileText, ImageIcon, Loader2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { PhotoProvider, PhotoView } from 'react-photo-view'
import { PdfPreviewDialog } from '@/app/components/cadmicro/pdf-preview-dialog'
import { CheckCircleIcon } from '@/assets/icons/check-circle-icon'
import {
  useCadmicroSignedUrl,
  useInvalidateCadmicroSignedUrl,
} from '@/hooks/cadmicro/use-cadmicro-signed-url'
import { isGcsObjectUrl } from '@/lib/cadmicro/file-types'
import { isPdfName } from '@/lib/cadmicro/file-utils'
import type { VehicleDocument } from '@/lib/cadmicro/types'
import 'react-photo-view/dist/react-photo-view.css'

interface VerifiedDocumentSectionProps {
  title: string
  document: VehicleDocument
  vehicleId: string
}

export function VerifiedDocumentSection({
  title,
  document,
  vehicleId,
}: VerifiedDocumentSectionProps) {
  const isPdf = isPdfName(document.fileName) || isPdfName(document.url)
  const [pdfOpen, setPdfOpen] = useState(false)
  const invalidate = useInvalidateCadmicroSignedUrl()
  const invalidatedForKeyRef = useRef<string | null>(null)
  const invalidateKey = `${document.url}|${vehicleId}`

  const { url: signedUrl, isLoading } = useCadmicroSignedUrl(
    isPdf ? null : document.url,
    { vehicleId, enabled: !isPdf }
  )

  const handleImageError = () => {
    if (
      !isGcsObjectUrl(document.url) ||
      invalidatedForKeyRef.current === invalidateKey
    ) {
      return
    }
    invalidatedForKeyRef.current = invalidateKey
    void invalidate(document.url, vehicleId)
  }

  const thumbnail = isLoading ? (
    <Loader2 className="size-5 animate-spin text-foreground" />
  ) : isPdf ? (
    <FileText className="size-5 stroke-[1.5] text-foreground" />
  ) : signedUrl ? (
    // biome-ignore lint/performance/noImgElement: signed GCS URL dinâmica sem domínio configurado no next/image
    <img
      src={signedUrl}
      alt=""
      className="size-full object-cover"
      onError={handleImageError}
    />
  ) : (
    <ImageIcon className="size-5 stroke-[1.5] text-foreground" />
  )

  const label = `Visualizar ${document.fileName}`
  const body = (
    <>
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-card">
        {thumbnail}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium leading-4 text-foreground">
          {title}
        </span>
        <span className="truncate text-sm leading-5 text-foreground-light">
          {isLoading ? 'Carregando...' : document.fileName}
        </span>
      </div>
    </>
  )

  const preview =
    !isPdf && signedUrl && !isLoading ? (
      <PhotoProvider>
        <PhotoView src={signedUrl}>
          <button
            type="button"
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left"
            aria-label={label}
          >
            {body}
          </button>
        </PhotoView>
      </PhotoProvider>
    ) : (
      <button
        type="button"
        onClick={isPdf ? () => setPdfOpen(true) : undefined}
        disabled={isLoading || !isPdf}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left disabled:cursor-not-allowed disabled:opacity-70"
        aria-label={label}
      >
        {body}
      </button>
    )

  return (
    <>
      <div className="flex w-full items-center gap-4 rounded-2xl bg-background p-4">
        {preview}
        <CheckCircleIcon className="size-8 shrink-0 text-wallet-2b" />
      </div>

      {isPdf && (
        <PdfPreviewDialog
          open={pdfOpen}
          onOpenChange={setPdfOpen}
          fileUrl={document.url || null}
          vehicleId={vehicleId}
          title={title}
        />
      )}
    </>
  )
}
