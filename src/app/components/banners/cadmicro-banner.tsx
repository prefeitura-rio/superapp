'use client'

import Image from 'next/image'
import Link from 'next/link'
import { cadmicroPersonIcon } from '@/constants/bucket/banners'

interface CadMicroBannerProps {
  onBannerClick?: () => void
  title: string
  subtitle: string
  route: string
  eager?: boolean
}

/** Bolas concêntricas — do maior para o menor.
 *  Figma mobile: 240 / 170 / 100px centradas em 79% da largura do card. */
const circleLayers = [
  { size: 'size-60', fill: 'bg-white/7' },
  { size: 'size-[170px]', fill: 'bg-white/10' },
  { size: 'size-25', fill: 'bg-white/12' },
]

export function CadMicroBanner({
  onBannerClick,
  title,
  subtitle,
  route,
  eager = false,
}: CadMicroBannerProps) {
  return (
    <Link
      href={route}
      onClick={onBannerClick}
      draggable={false}
      className="relative block h-30 min-w-[320px] sm:min-w-0 w-full overflow-clip rounded-2xl bg-[#139C96] text-white outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-white"
    >
      {/* Bolas concêntricas centradas em 79% da largura */}
      {circleLayers.map(layer => (
        <span
          key={layer.size}
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 left-[79%] -translate-x-1/2 -translate-y-1/2 rounded-full ${layer.size} ${layer.fill}`}
        />
      ))}

      {/* Imagem: left=222px/343px=64.7%, top=-10px (vaza 10px acima do card) */}
      <Image
        src={cadmicroPersonIcon}
        alt=""
        width={126}
        height={158}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        draggable={false}
        className="pointer-events-none absolute top-2.5 left-[64.7%] w-[125.688px] select-none"
      />

      {/* Coluna esquerda: título 16px do topo, botão 32px abaixo do subtítulo */}
      <span className="absolute top-4 left-6 right-[35%] flex flex-col gap-7">
        <span className="flex flex-col gap-0.5">
          <span className="text-base font-medium leading-5 whitespace-nowrap sm:hidden">
            CadMicro
          </span>
          <span className="hidden text-base font-medium leading-5 whitespace-nowrap sm:block">
            {title}
          </span>
          <span className="text-xs leading-4 whitespace-nowrap sm:hidden">
            Cadastre seu equipamento
          </span>
          <span className="hidden text-xs leading-4 whitespace-nowrap sm:block">
            {subtitle}
          </span>
        </span>
        <span className="inline-flex h-5 w-fit items-center rounded-full bg-white px-3 text-xs leading-4 text-[#139C96]">
          Cadastrar
        </span>
      </span>
    </Link>
  )
}
