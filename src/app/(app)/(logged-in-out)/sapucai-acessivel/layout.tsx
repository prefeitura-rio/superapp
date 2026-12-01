import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import HeaderWrapperClient from '@/app/components/header-wrapper-client'

const SAPUCAI_ACESSIVEL_TITLE = 'Sapucaí Acessível'
const SAPUCAI_ACESSIVEL_TAGLINE = 'Acessibilidade do início ao fim do Carnaval'

export const metadata: Metadata = {
  title: SAPUCAI_ACESSIVEL_TITLE,
  description: SAPUCAI_ACESSIVEL_TAGLINE,
}

interface SapucaiAcessivelLayoutProps {
  children: ReactNode
}

/**
 * Layout compartilhado do Sapucaí Acessível: a página inicial e cada etapa
 * (`antes-de-ir`, `como-chegar`, `na-sapucai`, `como-voltar`) ficam sob o
 * mesmo hero, com o título e a frase da campanha, e o mesmo `<main>`.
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
          className="flex flex-col gap-1 px-4 pt-2 pb-6"
        >
          <h1
            id="sapucai-acessivel-titulo"
            className="text-3xl font-medium leading-9 text-foreground"
          >
            {SAPUCAI_ACESSIVEL_TITLE}
          </h1>
          <p className="text-sm text-muted-foreground">
            {SAPUCAI_ACESSIVEL_TAGLINE}
          </p>
        </section>
        {children}
      </main>
    </div>
  )
}
