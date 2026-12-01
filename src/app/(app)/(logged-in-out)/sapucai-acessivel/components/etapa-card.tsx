import type { SapucaiEtapa } from '@/constants/sapucai-acessivel'
import Link from 'next/link'

interface EtapaCardProps {
  etapa: SapucaiEtapa
  /** Rótulo das etapas com `disponivel: false` (ex.: "Em breve"). */
  rotuloEmBreve: string
}

/**
 * Card de uma etapa do Sapucaí Acessível. O card inteiro é o link da etapa,
 * lido como "título + descrição" (e "em breve" quando a etapa ainda não está
 * disponível). A altura mínima é 124px e o `h-full` faz os cards da mesma
 * linha da grade terem a mesma altura.
 */
export function EtapaCard({ etapa, rotuloEmBreve }: EtapaCardProps) {
  const nomeAcessivel = [
    etapa.titulo,
    etapa.descricao,
    etapa.disponivel ? null : rotuloEmBreve.toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <Link
      href={etapa.href}
      aria-label={nomeAcessivel}
      data-etapa={etapa.id}
      className="flex h-full min-h-31 min-w-11 flex-col gap-2 rounded-xl bg-card p-4 text-card-foreground transition-colors hover:bg-secondary active:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {!etapa.disponivel && (
        <span className="self-start rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
          {rotuloEmBreve}
        </span>
      )}
      <span className="text-base font-medium leading-5">{etapa.titulo}</span>
      <span className="text-sm text-muted-foreground">{etapa.descricao}</span>
    </Link>
  )
}
