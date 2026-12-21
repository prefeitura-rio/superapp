'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { BottomSheet } from '@/components/ui/custom/bottom-sheet'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useCadmicroSignedUrl,
  useInvalidateCadmicroSignedUrl,
} from '@/hooks/cadmicro/use-cadmicro-signed-url'
import {
  VEHICLE_TYPE_LABELS,
  type VehicleType,
} from '@/lib/cadmicro/catalog-constants'
import { isGcsObjectUrl } from '@/lib/cadmicro/file-types'
import {
  VEHICLE_CATEGORY_LABELS,
  type WalletVehicle,
} from '@/lib/cadmicro/types'
import { cn } from '@/lib/utils'

export function VehicleCard({
  vehicle,
  href,
  className,
  squaresAnimate,
}: VehicleCardProps) {
  const card = (
    <article
      className={cn(
        'relative flex h-50 w-full flex-col justify-between overflow-hidden rounded-2xl p-6 shadow-[0px_2px_10px_0px_rgba(0,0,0,0.15)]',
        vehicle.category === 'condutor'
          ? 'bg-[#4D87C5]'
          : VEHICLE_CARD_BG[vehicle.vehicleType],
        className
      )}
    >
      {/* Decoração: quadrados concêntricos rotacionados */}
      {/* Centro compartilhado: 63.9% da esquerda, 50% do topo */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute',
          squaresAnimate && 'card-squares-animate'
        )}
        style={{ left: '110%', top: '50%' }}
      >
        {/* Quadrado maior — 304px */}
        <div
          className="card-sq-lg"
          style={{
            position: 'absolute',
            width: 304,
            height: 304,
            borderRadius: 40,
            background: 'rgba(255,255,255,0.03)',
            transform: 'translate(-50%,-50%) rotate(45deg)',
          }}
        />
        {/* Quadrado médio — 224px */}
        <div
          className="card-sq-md"
          style={{
            position: 'absolute',
            width: 224,
            height: 224,
            borderRadius: 24,
            background: 'rgba(255,255,255,0.05)',
            transform: 'translate(-50%,-50%) rotate(45deg)',
          }}
        />
        {/* Quadrado menor — 125px */}
        <div
          className="card-sq-sm"
          style={{
            position: 'absolute',
            width: 125,
            height: 125,
            borderRadius: 16,
            background: 'rgba(255,255,255,0.06)',
            transform: 'translate(-50%,-50%) rotate(45deg)',
          }}
        />
      </div>

      {/* Topo: label + nome */}
      <div className="relative z-10 flex flex-col gap-0.5">
        <span className="text-xs font-normal leading-4 tracking-normal text-white/80">
          Cadastro de Microequipamentos Eletrificados
        </span>
        <span className="line-clamp-2 w-full break-words text-xl font-medium leading-6 tracking-normal text-white">
          {vehicle.displayName}
        </span>
      </div>

      {/* Base: foto + campos */}
      <div className="relative z-10 flex items-center gap-4">
        <VehicleCardThumbnail
          photoUrl={vehicle.photoUrl}
          displayName={vehicle.displayName}
          vehicleId={vehicle.id}
        />
        <VehicleCardFields vehicle={vehicle} />
      </div>
    </article>
  )

  if (href) {
    return (
      <Link href={href} className="block w-full min-[896px]:max-w-102.75">
        {card}
      </Link>
    )
  }

  return <div className="w-full">{card}</div>
}

/** Mimics [`VehicleCard`] layout for the CadMicro wallet loading state. */
export function VehicleCardSkeleton({ className }: { className?: string }) {
  return (
    <article
      className={cn(
        'flex h-50 w-full flex-col justify-between overflow-hidden rounded-2xl bg-skeleton p-6',
        className
      )}
      aria-hidden
    >
      <div className="flex flex-col gap-1">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-5 w-32" />
      </div>
      <div className="flex w-full items-center gap-4">
        <Skeleton className="size-17.5 shrink-0 rounded-lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3.5 w-1/2" />
          <Skeleton className="h-3.5 w-2/3" />
        </div>
      </div>
    </article>
  )
}

export function VehicleCardsLoadingSkeleton() {
  return (
    <div
      className="grid w-full grid-cols-1 gap-2 min-[896px]:grid-cols-2"
      aria-busy="true"
      aria-label="Carregando veículos"
    >
      {Array.from({ length: 2 }, (_, i) => (
        <VehicleCardSkeleton key={i} />
      ))}
    </div>
  )
}

function VehicleCardThumbnail({
  photoUrl,
  displayName,
  vehicleId,
}: VehicleCardThumbnailProps) {
  const { url: resolvedUrl } = useCadmicroSignedUrl(photoUrl, { vehicleId })
  const invalidate = useInvalidateCadmicroSignedUrl()
  const invalidatedForKeyRef = useRef<string | null>(null)
  const invalidateKey = `${photoUrl ?? ''}|${vehicleId}`

  return (
    <div className="size-17.5 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-white/15">
      {resolvedUrl ? (
        <Image
          src={resolvedUrl}
          alt={`Foto de ${displayName}`}
          width={70}
          height={70}
          unoptimized
          className="size-full object-cover"
          onError={() => {
            if (
              !isGcsObjectUrl(photoUrl) ||
              invalidatedForKeyRef.current === invalidateKey
            ) {
              return
            }
            invalidatedForKeyRef.current = invalidateKey
            void invalidate(photoUrl, vehicleId)
          }}
        />
      ) : null}
    </div>
  )
}

function vehicleSerialNumber(vehicle: WalletVehicle): string {
  return vehicle.serialNumber?.trim() || '—'
}

function VehicleCardFields({ vehicle }: VehicleCardFieldsProps) {
  const [serialOpen, setSerialOpen] = useState(false)
  const serialValue = vehicleSerialNumber(vehicle)

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      {VEHICLE_CARD_FIELDS.map(field => {
        if (field.label === 'Nº de Série') {
          return (
            <button
              key={field.label}
              type="button"
              className="flex w-full min-w-0 items-baseline gap-1 text-left"
              onClick={event => {
                event.stopPropagation()
                setSerialOpen(true)
              }}
            >
              <span className="shrink-0 text-sm font-normal leading-5 tracking-normal text-white/70">
                {field.label}
              </span>
              <span className="min-w-0 truncate text-sm font-normal leading-5 tracking-normal text-white">
                {field.getValue(vehicle)}
              </span>
            </button>
          )
        }
        return (
          <VehicleCardField
            key={field.label}
            label={field.label}
            value={field.getValue(vehicle)}
          />
        )
      })}

      <BottomSheet
        open={serialOpen}
        onOpenChange={setSerialOpen}
        showHandle
        title="Número de Série"
      >
        <div className="flex flex-col gap-3 pb-2">
          <p className="text-sm font-normal leading-5 text-foreground-light">
            Número de Série
          </p>
          <p className="break-all text-base font-medium leading-6 text-foreground">
            {serialValue}
          </p>
        </div>
      </BottomSheet>
    </div>
  )
}

function VehicleCardField({ label, value }: VehicleCardFieldProps) {
  return (
    <div className="flex w-full min-w-0 items-baseline gap-1">
      <span className="shrink-0 text-sm font-normal leading-5 tracking-normal text-white/70">
        {label}
      </span>
      <span className="min-w-0 truncate text-sm font-normal leading-5 tracking-normal text-white">
        {value}
      </span>
    </div>
  )
}

const VEHICLE_CARD_BG: Record<VehicleType, string> = {
  autopropelido: 'bg-[#3C72C4]',
  bicicleta_eletrica: 'bg-[#3C72C4]',
  ciclomotor: 'bg-[#3C72C4]',
}

const VEHICLE_CARD_FIELDS: VehicleCardFieldDef[] = [
  {
    label: 'Categoria',
    getValue: vehicle => VEHICLE_CATEGORY_LABELS[vehicle.category],
  },
  {
    label: 'Tipo',
    getValue: vehicle => VEHICLE_TYPE_LABELS[vehicle.vehicleType],
  },
  {
    label: 'Nº de Série',
    getValue: vehicleSerialNumber,
  },
]

interface VehicleCardProps {
  vehicle: WalletVehicle
  href?: string
  className?: string
  squaresAnimate?: boolean
}

interface VehicleCardThumbnailProps {
  photoUrl: string
  displayName: string
  vehicleId: string
}

interface VehicleCardFieldsProps {
  vehicle: WalletVehicle
}

interface VehicleCardFieldProps {
  label: string
  value: string
}

interface VehicleCardFieldDef {
  label: string
  getValue: (vehicle: WalletVehicle) => string
}
