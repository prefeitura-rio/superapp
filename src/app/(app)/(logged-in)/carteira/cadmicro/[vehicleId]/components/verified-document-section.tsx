'use client'

import { FileText, ImageIcon } from 'lucide-react'
import { useRef } from 'react'
import toast from 'react-hot-toast'
import { DocumentFileCard } from '@/app/components/cadmicro/document-file-card'
import { CheckCircleIcon } from '@/assets/icons/check-circle-icon'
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

function triggerDownload(url: string, fileName: string) {
  const a = window.document.createElement('a')
  a.href = url
  a.download = fileName
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  window.document.body.appendChild(a)
  a.click()
  window.document.body.removeChild(a)
}

export function VerifiedDocumentSection({
  title,
  document,
  vehicleId,
}: VerifiedDocumentSectionProps) {
  const isPdf = isPdfName(document.fileName) || isPdfName(document.url)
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

  const handleClick = () => {
    if (!signedUrl) {
      toast.error('Não foi possível baixar o arquivo')
      return
    }
    triggerDownload(signedUrl, document.fileName)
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
    <DocumentFileCard
      fileName={title}
      sizeLabel={`${document.fileName} - ${document.fileSizeLabel}`}
      thumbnail={thumbnail}
      onClick={handleClick}
      busy={isLoading}
      busyLabel="Carregando..."
      actions={<CheckCircleIcon className="size-6 shrink-0 text-wallet-2b" />}
      aria-label={`Baixar ${document.fileName}`}
    />
  )
}
