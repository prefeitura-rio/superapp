'use client'

import Image from 'next/image'
import { useState } from 'react'
import { PrefLogo } from '@/assets/icons/pref-logo'
import { Badge } from '../badge'

interface PetCardFrontContentProps {
  title: string
  name: string
  species: string
  sex: string
  microchipStatus: string
  petImageUrl?: string
}

const FALLBACK_CANINE =
  'https://storage.googleapis.com/rj-escritorio-dev-public/superapp/png/avatars/avatar9.png'
const FALLBACK_FELINE =
  'https://storage.googleapis.com/rj-escritorio-dev-public/superapp/png/avatars/avatar11.png'

export function isValidImageSrc(src: string | undefined): src is string {
  if (!src?.trim()) return false
  if (src.startsWith('/')) return !src.startsWith('//')

  try {
    const url = new URL(src)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

interface FallbackImageProps {
  src?: string
  alt?: string
  width?: number
  height?: number
  className?: string
  fallback: string
}

function FallbackImage({ src, alt, fallback, ...props }: FallbackImageProps) {
  const [imgSrc, setImgSrc] = useState(isValidImageSrc(src) ? src : fallback)

  return (
    <Image
      {...props}
      src={imgSrc}
      alt={alt || 'Imagem'}
      onError={() => {
        if (imgSrc !== fallback) setImgSrc(fallback)
      }}
    />
  )
}

export function PetCardFrontContent({
  title,
  name,
  species,
  sex,
  microchipStatus,
  petImageUrl,
}: PetCardFrontContentProps) {
  return (
    <div className="relative flex h-full min-h-[9.5rem] flex-1 flex-col justify-between">
      <PrefLogo fill="#406BCC" className="absolute top-0 right-0" />

      <div className="mb-4">
        <p className="text-xs font-normal text-[#2A2D32] mb-1 leading-4 line-clamp-1">
          {title}
        </p>
        <p className="text-xl font-medium text-[#2A2D32] break-words line-clamp-1 leading-6">
          {name}
        </p>
      </div>

      <div className="flex gap-4">
        <div className="w-20 h-20 rounded-xl overflow-hidden text-[#2A2D32] flex-shrink-0">
          <FallbackImage
            src={petImageUrl}
            alt={`Foto de ${name}`}
            width={80}
            height={80}
            className="w-full h-full object-cover"
            fallback={
              species.toUpperCase() === 'FELINA'
                ? FALLBACK_FELINE
                : FALLBACK_CANINE
            }
          />
        </div>

        <div className="flex flex-col justify-between flex-1">
          <div className="flex gap-8">
            <div>
              <p className="text-xs font-normal text-[#2A2D32]">Espécie</p>
              <p className="text-sm font-medium text-[#2A2D32]">{species}</p>
            </div>
            <div>
              <p className="text-xs font-normal text-[#2A2D32]">Sexo</p>
              <p className="text-sm font-medium text-[#2A2D32]">{sex}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-normal text-[#2A2D32] mt-1">Microchip</p>
            {microchipStatus === 'Pendente' ? (
              <Badge className="text-xs font-medium bg-destructive text-white">
                {microchipStatus}
              </Badge>
            ) : (
              <p className="leading-5 text-sm font-normal tracking-normal text-[#2A2D32]">
                {microchipStatus}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
