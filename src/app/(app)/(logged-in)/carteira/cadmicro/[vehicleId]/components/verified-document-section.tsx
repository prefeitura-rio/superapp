'use client'

import { FileText, ImageIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { DocumentFileCard } from '@/app/components/cadmicro/document-file-card'
import { CheckCircleIcon } from '@/assets/icons/check-circle-icon'
import { BottomSheet } from '@/components/ui/custom/bottom-sheet'
import {
  useCadmicroSignedUrl,
  useInvalidateCadmicroSignedUrl,
} from '@/hooks/cadmicro/use-cadmicro-signed-url'
import { isGcsObjectUrl } from '@/lib/cadmicro/file-types'
import { isPdfName } from '@/lib/cadmicro/file-utils'
import type { VehicleDocument } from '@/lib/cadmicro/types'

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

  const { url: signedUrl, isLoading } = useCadmicroSignedUrl(document.url, {
    vehicleId,
  })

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

  const thumbnail = isPdf ? (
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

  return (
    <>
      <DocumentFileCard
        fileName={title}
        sizeLabel={`${document.fileName} - ${document.fileSizeLabel}`}
        thumbnail={thumbnail}
        photoSrc={!isPdf && signedUrl ? signedUrl : undefined}
        onClick={isPdf ? () => setPdfOpen(true) : undefined}
        busy={isLoading}
        busyLabel="Carregando..."
        actions={<CheckCircleIcon className="size-6 shrink-0 text-wallet-2b" />}
        aria-label={`Visualizar ${document.fileName}`}
      />

      {isPdf && (
        <BottomSheet
          open={pdfOpen}
          onOpenChange={setPdfOpen}
          showHandle
          title={title}
          contentClassName="h-[85dvh]"
          className="flex h-full flex-col p-0"
        >
          {signedUrl ? (
            <iframe
              src={signedUrl}
              title={title}
              className="h-full w-full rounded-xl border-0"
            />
          ) : (
            <div className="flex h-40 items-center justify-center text-sm text-foreground-light">
              Carregando documento...
            </div>
          )}
        </BottomSheet>
      )}
    </>
  )
}
