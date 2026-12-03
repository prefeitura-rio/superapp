'use client'

import Image from 'next/image'
import { BannerBase } from '@/components/ui/custom/banner-base'
import { empregabilidadeBannerIcon } from '@/constants/bucket/banners'

interface EmpregabilidadeBannerProps {
  onBannerClick?: () => void
  title: string
  subtitle: string
  route: string
  /** Primeiro banner da faixa: é o LCP no celular, carrega sem lazy e com prioridade. */
  eager?: boolean
}

export const EmpregabilidadeBanner = ({
  onBannerClick,
  title,
  subtitle,
  route,
  eager = false,
}: EmpregabilidadeBannerProps) => {
  return (
    <BannerBase
      title=""
      subtitle=""
      color="#4D58CE"
      gradient={{
        from: '#4D58CE',
        to: '#6470EC',
        direction: 'to right',
      }}
      showBlur={false}
      route={route}
      logo={
        <div className="flex flex-col">
          <span className="text-white font-medium text-base leading-5">
            {title}
          </span>
          <span className="text-white text-xs md:text-sm leading-4">
            {subtitle}
          </span>
        </div>
      }
      badge="Ver vagas"
      badgeClassName="bg-white text-[#0A3870] font-normal text-xs flex justify-center items-center"
      onBannerClick={onBannerClick}
      image={
        <Image
          src={empregabilidadeBannerIcon}
          alt="Encontre seu trabalho no Oportunidades Cariocas."
          // Tamanho exibido (avatar-empregabilidade 372×236): o otimizador manda ~384px em vez de 640px.
          width={189}
          height={120}
          sizes="189px"
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          className="h-30 w-auto rounded-br-xl rounded-tr-xl absolute bottom-0 right-0 z-20 md:right-0"
        />
      }
    />
  )
}
