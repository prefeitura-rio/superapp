import HeaderWrapperClient from '@/app/components/header-wrapper-client'
import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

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
 * tem 120px de altura no mobile e 160px a partir de 768px (`md`).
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
          className="flex h-30 flex-col justify-center gap-1 px-4 md:h-40"
        >
          <h1
            id="sapucai-acessivel-titulo"
            className="text-3xl font-medium leading-9 text-foreground"
          >
            {SAPUCAI_ACESSIVEL.titulo}
          </h1>
          <p className="text-sm text-muted-foreground">
            {SAPUCAI_ACESSIVEL.frase}
          </p>
        </section>
        {children}
      </main>
    </div>
  )
}
