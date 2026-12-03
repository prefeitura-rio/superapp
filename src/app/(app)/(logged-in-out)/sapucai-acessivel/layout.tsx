import type { Metadata } from 'next'
import Image from 'next/image'
import type { ReactNode } from 'react'
import HeaderWrapperClient from '@/app/components/header-wrapper-client'
import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'

export const metadata: Metadata = {
  title: SAPUCAI_ACESSIVEL.titulo,
  description: SAPUCAI_ACESSIVEL.frase,
}

interface SapucaiAcessivelLayoutProps {
  children: ReactNode
}

/**
 * Layout compartilhado do Sapucaí Acessível: a página inicial e cada etapa
 * (`antes-de-ir`, `como-chegar`, `na-sapucai`, `como-voltar`) ficam sob o
 * mesmo hero, com o título e a frase da campanha, e o mesmo `<main>`. O hero
 * tem 120px de altura no mobile e 160px a partir de 768px (`md`), com 16px
 * de recuo lateral até 1199px e os 896px inteiros do `max-w-4xl` a partir de
 * 1200px.
 *
 * O hero segue o handoff do Figma (node 166:515, com o ajuste do Handoff 8,
 * node 249:2), sem botão e sem dots: gradiente 135° rosa → lilás → roxo suave
 * → verde-água, raio 16px e só a ilustração nova (16:9) à direita, sem círculos
 * nem ícones de fundo, nas medidas do frame "Hero A" aprovado (249:169,
 * 249:209, 249:265): 145×85 a 17px do topo e 3px da direita no mobile, e
 * 270×152 a 4px do topo e 16px da direita a partir de 768px.
 *
 * A rota é pública para logado e deslogado (`publicRoutes` em
 * `src/middleware.ts`).
 */
export default function SapucaiAcessivelLayout({
  children,
}: Readonly<SapucaiAcessivelLayoutProps>) {
  return (
    <div className="pb-4 min-h-lvh max-w-4xl mx-auto w-full text-foreground flex flex-col">
      <HeaderWrapperClient />
      <main className="flex flex-col">
        <section
          aria-labelledby="sapucai-acessivel-titulo"
          className="relative mx-4 h-30 overflow-clip rounded-2xl bg-sapucai-hero md:h-40 min-[1200px]:mx-0"
        >
          <Image
            src="/banners/home/sapucai-acessivel.png"
            width={1920}
            height={1080}
            alt=""
            sizes="(min-width: 768px) 270px, 145px"
            loading="eager"
            fetchPriority="high"
            draggable={false}
            className="pointer-events-none absolute top-4.25 right-0.75 h-21.25 w-36.25 max-w-none select-none object-contain md:top-1 md:right-4 md:h-38 md:w-67.5"
          />
          <div className="absolute inset-y-0 right-[42%] left-6 flex flex-col justify-center gap-1 md:inset-y-auto md:top-5 md:right-auto md:w-82.5 md:justify-start md:gap-0.5">
            <h1
              id="sapucai-acessivel-titulo"
              className="text-base leading-5 font-medium text-sapucai-titulo md:text-xl md:leading-7"
            >
              {SAPUCAI_ACESSIVEL.titulo}
            </h1>
            <p className="text-xs leading-4 text-sapucai-texto md:text-sm md:leading-5 md:font-light">
              {SAPUCAI_ACESSIVEL.frase}
            </p>
          </div>
        </section>
        {children}
      </main>
    </div>
  )
}
