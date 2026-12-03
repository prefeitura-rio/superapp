'use client'

import Image from 'next/image'
import { BannerBase } from '@/components/ui/custom/banner-base'
import { cursosBannerIcon } from '@/constants/bucket/banners'

interface CursosBannerProps {
  onBannerClick?: () => void
  title: string
  subtitle: string
  route: string
  /** Primeiro banner da faixa: é o LCP no celular, carrega sem lazy e com prioridade. */
  eager?: boolean
}

export const CursosBanner = ({
  onBannerClick,
  title,
  subtitle,
  route,
  eager = false,
}: CursosBannerProps) => {
  return (
    <BannerBase
      title={title}
      subtitle={subtitle}
      color="#0A56A0"
      gradient={{
        from: '#125EBA',
        to: '#1F7AE8',
        direction: 'to right',
      }}
      showBlur={false}
      route={route}
      logo={
        <div className="flex flex-col">
          <span className="text-white font-medium text-base leading-5">
            Cursos da Prefeitura
          </span>
          <span className="text-white text-xs md:text-sm leading-4">
            gratuito e com certificado
          </span>
        </div>
      }
      badge="Ver cursos"
      badgeClassName="bg-white text-[#0A3870] font-normal text-xs flex justify-center items-center"
      onBannerClick={onBannerClick}
      image={
        <Image
          src={cursosBannerIcon}
          alt="Pessoa sentada com livros estudando."
          // Tamanho exibido (ciclo-3d-menino 863×480): o otimizador manda ~384px em vez de 640px.
          width={216}
          height={120}
          sizes="216px"
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          className="h-30 rounded-br-xl rounded-tr-xl w-auto absolute bottom-0 right-0 z-20  md:right-0"
        />
      }
    />
  )
}
