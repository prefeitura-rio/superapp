'use client'

import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  MapPin,
} from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'
import { buildGoogleMapsUrl } from '@/lib/google-maps-utils'

interface QuickInfoAddressProps {
  addresses: string[]
}

interface AddressItemProps {
  address: string
}

function AddressItem({ address }: AddressItemProps) {
  const { copy, isCopied } = useCopyToClipboard()
  const mapsUrl = buildGoogleMapsUrl(address)

  const handleCopy = async () => {
    const success = await copy(address)
    if (success) {
      toast.success('Copiado!')
    } else {
      toast.error('Erro ao copiar')
    }
  }

  const handleOpenMaps = () => {
    if (mapsUrl) {
      window.open(mapsUrl, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div className="flex items-center gap-4 w-full">
      <p className="min-w-0 flex-1 text-sm font-normal leading-5 text-foreground">
        {address}
      </p>

      {mapsUrl && (
        <button
          type="button"
          onClick={handleOpenMaps}
          className="shrink-0 cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Abrir no Google Maps"
        >
          <ExternalLink
            className="size-5 text-foreground-light"
            strokeWidth={1.4}
          />
        </button>
      )}

      <button
        type="button"
        onClick={handleCopy}
        className="shrink-0 cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-label="Copiar endereço"
      >
        {isCopied ? (
          <Check
            className="size-5 text-green-600 animate-in zoom-in-50 duration-200"
            strokeWidth={1.4}
          />
        ) : (
          <Copy className="size-5 text-foreground-light" strokeWidth={1.4} />
        )}
      </button>
    </div>
  )
}

export function QuickInfoAddress({ addresses }: QuickInfoAddressProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!addresses || addresses.length === 0) {
    return null
  }

  return (
    <div className="flex w-full flex-col gap-6 rounded-2xl border border-border bg-background p-4">
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(open => !open)}
        className="flex w-full cursor-pointer items-center gap-4 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-[896px]:gap-6"
      >
        <div className="flex aspect-square size-10 shrink-0 items-center justify-center rounded-full bg-card">
          <MapPin className="size-5 text-foreground-light" strokeWidth={1.4} />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm leading-5 text-foreground-light">
            Atendimento presencial
          </span>
          <span className="text-sm font-normal leading-5 text-primary">
            Ver endereços
          </span>
        </div>

        <span className="shrink-0 text-primary">
          {isExpanded ? (
            <ChevronUp className="size-5" strokeWidth={1.4} />
          ) : (
            <ChevronDown className="size-5" strokeWidth={1.4} />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="flex flex-col gap-4 px-4">
          {addresses.map((address, index) => (
            <AddressItem key={`${address}-${index}`} address={address} />
          ))}
        </div>
      )}
    </div>
  )
}
