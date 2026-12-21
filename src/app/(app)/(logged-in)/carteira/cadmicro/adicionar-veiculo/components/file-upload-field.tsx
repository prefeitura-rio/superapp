'use client'

import { FileText, ImageIcon, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { DocumentFileCard } from '@/app/components/cadmicro/document-file-card'
import { PdfPreviewDialog } from '@/app/components/cadmicro/pdf-preview-dialog'
import { InfoIcon } from '@/assets/icons/info-icon'
import { XIcon } from '@/assets/icons/x-icon'
import { CustomButton } from '@/components/ui/custom/custom-button'
import {
  useCadmicroSignedUrl,
  useInvalidateCadmicroSignedUrl,
} from '@/hooks/cadmicro/use-cadmicro-signed-url'
import {
  type CadmicroFileKind,
  isGcsObjectUrl,
} from '@/lib/cadmicro/file-types'
import { formatFileSizeLabel, isPdfName } from '@/lib/cadmicro/file-utils'
import {
  CadmicroUploadError,
  uploadCadmicroFile,
  validateCadmicroFile,
} from '@/lib/cadmicro/upload-file'
import { cn } from '@/lib/utils'

const ACCEPTED_DOCUMENT_EXTENSIONS = '.png,.jpeg,.jpg,.pdf'
const ACCEPTED_IMAGE_EXTENSIONS = '.png,.jpeg,.jpg'

interface FileUploadFieldProps {
  label: string
  description: string
  buttonLabel: string
  kind: CadmicroFileKind
  /** "button" (default): label + description + button. "dropzone": dashed area with upload icon. */
  variant?: 'button' | 'dropzone'
  showInfoIcon?: boolean
  onInfoClick?: () => void
  fileName?: string
  fileSize?: number
  /** Stable GCS object URL — enables preview/open after upload or on edit. */
  fileUrl?: string
  error?: string
  onFileSelect: (file: File, objectUrl: string) => void
  onFileRemove: () => void
  onUploadingChange?: (isUploading: boolean) => void
}

export function FileUploadField({
  variant = 'button',
  label,
  description,
  buttonLabel,
  kind,
  showInfoIcon = false,
  onInfoClick,
  fileName,
  fileSize,
  fileUrl,
  error,
  onFileSelect,
  onFileRemove,
  onUploadingChange,
}: FileUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const previewUrlRef = useRef<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [blobPreviewUrl, setBlobPreviewUrl] = useState<string | null>(null)
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false)
  const [pdfDialogUrl, setPdfDialogUrl] = useState<string | null>(null)
  const invalidate = useInvalidateCadmicroSignedUrl()
  const invalidatedForUrlRef = useRef<string | null>(null)

  const imagesOnly = kind === 'vehicle'
  const acceptedExtensions = imagesOnly
    ? ACCEPTED_IMAGE_EXTENSIONS
    : ACCEPTED_DOCUMENT_EXTENSIONS
  const displayName = fileName || pendingFile?.name
  const isPdf =
    !imagesOnly &&
    (isPdfName(displayName) || pendingFile?.type === 'application/pdf')
  const hasLocalBlob = !!blobPreviewUrl?.startsWith('blob:')

  const { url: signedPreviewUrl } = useCadmicroSignedUrl(
    isPdf ? null : fileUrl,
    {
      enabled: !isPdf && !hasLocalBlob,
    }
  )

  const previewUrl = hasLocalBlob ? blobPreviewUrl : signedPreviewUrl

  const setUploading = (value: boolean) => {
    setIsUploading(value)
    onUploadingChange?.(value)
  }

  const revokePreviewUrl = () => {
    if (previewUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrlRef.current)
    }
    previewUrlRef.current = null
    setBlobPreviewUrl(null)
  }

  const setBlobPreview = (file: File) => {
    if (previewUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrlRef.current)
    }
    const next = URL.createObjectURL(file)
    previewUrlRef.current = next
    setBlobPreviewUrl(next)
  }

  useEffect(() => {
    return () => {
      if (previewUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current)
      }
    }
  }, [])

  const handlePickFile = () => {
    if (isUploading) return
    inputRef.current?.click()
  }

  const uploadFile = async (file: File) => {
    const validationError = validateCadmicroFile(file, kind)
    if (validationError) {
      toast.error(validationError)
      setPendingFile(null)
      setHasError(false)
      return
    }

    setPendingFile(file)
    setHasError(false)
    setBlobPreview(file)
    setUploading(true)

    try {
      const result = await uploadCadmicroFile(file, kind)
      onFileSelect(file, result.objectUrl)
      setPendingFile(null)
      setHasError(false)
    } catch (err) {
      setHasError(true)
      const message =
        err instanceof CadmicroUploadError
          ? err.message
          : 'Erro no upload. Tente novamente.'
      toast.error(message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    void uploadFile(file)
  }

  const handleRetry = () => {
    if (!pendingFile || isUploading) return
    void uploadFile(pendingFile)
  }

  const handleRemove = () => {
    if (isUploading) return
    setPendingFile(null)
    setHasError(false)
    setPdfDialogOpen(false)
    setPdfDialogUrl(null)
    revokePreviewUrl()
    onFileRemove()
  }

  const handleOpenPdf = () => {
    if (isUploading || hasError) return

    const url =
      (blobPreviewUrl?.startsWith('blob:') ? blobPreviewUrl : null) ||
      fileUrl ||
      previewUrl

    if (!url) {
      toast.error('Arquivo indisponível para visualização')
      return
    }

    setPdfDialogUrl(url)
    setPdfDialogOpen(true)
  }

  const handleImageError = () => {
    if (!fileUrl || !isGcsObjectUrl(fileUrl) || hasLocalBlob) return
    if (invalidatedForUrlRef.current === fileUrl) return
    invalidatedForUrlRef.current = fileUrl
    void invalidate(fileUrl)
  }

  const displaySize =
    typeof fileSize === 'number' ? fileSize : pendingFile?.size
  const canPreview =
    !isUploading && !hasError && (!!previewUrl || (!!fileUrl && isPdf))
  const sizeLabel =
    typeof displaySize === 'number'
      ? isUploading
        ? 'Enviando...'
        : hasError
          ? 'Falha no envio'
          : formatFileSizeLabel(displaySize)
      : ''

  const thumbnail = (
    <>
      {isPdf ? (
        // Lucide fallback — sem FileText em src/assets/icons
        <FileText className="size-5 text-foreground" />
      ) : previewUrl ? (
        <img
          src={previewUrl}
          alt=""
          className="size-full object-cover"
          onError={handleImageError}
        />
      ) : (
        // Lucide fallback — sem ImageIcon em src/assets/icons
        <ImageIcon className="size-5 text-foreground" />
      )}
    </>
  )

  const actions = (
    <>
      {hasError && pendingFile && (
        <button
          type="button"
          aria-label="Tentar novamente"
          className="p-1 text-foreground"
          onClick={handleRetry}
          disabled={isUploading}
        >
          {/* Lucide fallback — sem ícone de retry em src/assets/icons */}
          <RotateCcw className="size-5" />
        </button>
      )}
      <button
        type="button"
        aria-label="Remover arquivo"
        className="p-1 text-foreground"
        onClick={handleRemove}
        disabled={isUploading}
      >
        <XIcon className="size-5" />
      </button>
    </>
  )

  const labelRow = (
    <div className="flex items-center gap-2">
      <p
        className={cn(
          'text-sm font-normal leading-5',
          error ? 'text-destructive' : 'text-primary'
        )}
      >
        {label}
      </p>
      {showInfoIcon && (
        <button
          type="button"
          aria-label="Mais informações"
          className={cn(
            'shrink-0',
            error ? 'text-destructive' : 'text-primary'
          )}
          onClick={onInfoClick}
        >
          <InfoIcon className="size-5" />
        </button>
      )}
    </div>
  )

  const fileCard = displayName ? (
    <DocumentFileCard
      fileName={displayName}
      sizeLabel={sizeLabel}
      thumbnail={thumbnail}
      photoSrc={canPreview && !isPdf && previewUrl ? previewUrl : undefined}
      onClick={canPreview && isPdf ? handleOpenPdf : undefined}
      disabled={!canPreview}
      actions={actions}
    />
  ) : null

  const pdfDialog = (
    <PdfPreviewDialog
      open={pdfDialogOpen}
      onOpenChange={setPdfDialogOpen}
      fileUrl={pdfDialogUrl}
      title={displayName ?? 'Visualizar PDF'}
    />
  )

  if (variant === 'dropzone') {
    return (
      <div className="flex flex-col gap-1 w-full">
        {labelRow}

        {/* Área dashed — sempre visível; quando há arquivo mostra o fileCard dentro */}
        <div
          className={cn(
            'flex min-h-40 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed p-5',
            error ? 'border-destructive' : 'border-muted-foreground'
          )}
        >
          {displayName ? (
            <div className="w-full">{fileCard}</div>
          ) : (
            <button
              type="button"
              onClick={handlePickFile}
              disabled={isUploading}
              className="flex h-full w-full flex-col items-center justify-center gap-1.5"
              style={{ minHeight: '80px' }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-muted-foreground"
                aria-hidden
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span className="text-sm font-normal leading-5 text-muted-foreground">
                {imagesOnly ? 'Envie uma foto' : 'Envie um arquivo ou uma foto'}
              </span>
            </button>
          )}
        </div>

        <p className="text-xs font-normal leading-4 text-muted-foreground">
          {description}
        </p>

        <input
          ref={inputRef}
          type="file"
          accept={acceptedExtensions}
          className="hidden"
          onChange={handleChange}
          disabled={isUploading}
        />

        {error && <p className="text-sm text-destructive">{error}</p>}
        {pdfDialog}
      </div>
    )
  }

  return (
    <div className="bg-card flex flex-col gap-4 rounded-xl p-4 w-full">
      <div className="flex flex-col gap-2">
        {labelRow}
        <p className="text-sm text-foreground-light font-normal leading-5">
          {description}
        </p>
      </div>

      <CustomButton
        type="button"
        variant="secondary"
        size="lg"
        fullWidth
        className="bg-secondary hover:bg-secondary/80 text-foreground"
        onClick={handlePickFile}
        loading={isUploading}
        disabled={isUploading}
      >
        {buttonLabel}
      </CustomButton>

      <input
        ref={inputRef}
        type="file"
        accept={acceptedExtensions}
        className="hidden"
        onChange={handleChange}
        disabled={isUploading}
      />

      {fileCard}
      {pdfDialog}

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
