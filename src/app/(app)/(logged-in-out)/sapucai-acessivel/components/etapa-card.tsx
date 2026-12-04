import Link from 'next/link'
import type { ComponentType } from 'react'
import { CalendarIcon } from '@/assets/icons/calendar-icon'
import { ChevronRightIcon } from '@/assets/icons/chevron-right-icon'
import { HomeIcon } from '@/assets/icons/home-icon'
import { MapPinIcon } from '@/assets/icons/map-pin-icon'
import { PcdIcon } from '@/assets/icons/pcd-icon'
import type {
  SapucaiEtapa,
  SapucaiEtapaId,
} from '@/constants/sapucai-acessivel'
import { cn } from '@/lib/utils'
import type { IconProps } from '@/types/icons'

interface EtapaVisual {
  Icone: ComponentType<IconProps>
  /** Fundo pastel a 50% (sólido no tema escuro, para o texto continuar legível). */
  fundo: string
}

/**
 * Ícone e cor de cada etapa: rosa, lilás, amarelo e verde-água (o amarelo do
 * "Na Sapucaí" veio da homologação, no lugar do lilás repetido do handoff).
 */
const ETAPA_VISUAL: Record<SapucaiEtapaId, EtapaVisual> = {
  'antes-de-ir': {
    Icone: CalendarIcon,
    fundo:
      'bg-sapucai-rosa/50 hover:bg-sapucai-rosa/80 dark:bg-sapucai-rosa dark:hover:bg-sapucai-rosa/90',
  },
  'como-chegar': {
    Icone: MapPinIcon,
    fundo:
      'bg-sapucai-lilas/50 hover:bg-sapucai-lilas/80 dark:bg-sapucai-lilas dark:hover:bg-sapucai-lilas/90',
  },
  'na-sapucai': {
    Icone: PcdIcon,
    fundo:
      'bg-sapucai-amarelo/50 hover:bg-sapucai-amarelo/80 dark:bg-sapucai-amarelo dark:hover:bg-sapucai-amarelo/90',
  },
  'como-voltar': {
    Icone: HomeIcon,
    fundo:
      'bg-sapucai-verde-agua/50 hover:bg-sapucai-verde-agua/80 dark:bg-sapucai-verde-agua dark:hover:bg-sapucai-verde-agua/90',
  },
}

interface EtapaCardProps {
  etapa: SapucaiEtapa
  /** Rótulo das etapas com `disponivel: false` (ex.: "Em breve"). */
  rotuloEmBreve: string
}

/**
 * Card de uma etapa do Sapucaí Acessível, como no handoff do Figma: ícone de
 * 24px à esquerda e chevron de 16px à direita, título 16/24 e descrição 13/18,
 * fundo pastel, raio 16px e padding 16px. O card inteiro é o link da etapa;
 * os ícones são decorativos. A altura mínima é 124px e o `h-full` faz os
 * cards da mesma linha da grade terem a mesma altura.
 *
 * O nome acessível vem do próprio texto visível, sem `aria-label` (WCAG 2.5.3,
 * DEV-973): quem usa comando de voz ativa o card dizendo o que vê. Os espaços
 * entre os trechos separam as palavras no nome, que os spans lado a lado
 * leriam grudadas; num contêiner flex eles não aparecem na tela.
 *
 * Etapa indisponível (a rota ainda não existe) não navega (DEV-886): o card
 * não tem `href` nem entra na ordem de tabulação, é marcado `aria-disabled` e
 * lido com o "Em breve" que mostra.
 */
export function EtapaCard({ etapa, rotuloEmBreve }: EtapaCardProps) {
  const { Icone, fundo } = ETAPA_VISUAL[etapa.id]

  const className = cn(
    'flex h-full min-h-31 min-w-11 flex-col gap-2 rounded-2xl p-4 text-sapucai-texto transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    fundo
  )
  const conteudo = (
    <>
      <span className="flex items-center justify-between gap-2">
        <Icone
          aria-hidden="true"
          focusable="false"
          data-icone="etapa"
          className="size-6 shrink-0 text-sapucai-titulo"
        />
        <span className="flex items-center gap-2">
          {!etapa.disponivel && (
            <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs leading-4 font-medium text-sapucai-titulo">
              {rotuloEmBreve}
            </span>
          )}
          <ChevronRightIcon
            aria-hidden="true"
            focusable="false"
            data-icone="chevron"
            className="size-4 shrink-0 text-sapucai-titulo"
          />
        </span>
      </span>{' '}
      <span className="flex flex-col gap-0.5">
        <span className="text-base leading-6 font-medium text-sapucai-titulo">
          {etapa.titulo}
        </span>{' '}
        <span className="text-[13px] leading-4.5 text-sapucai-texto">
          {etapa.descricao}
        </span>
      </span>
    </>
  )

  if (!etapa.disponivel) {
    return (
      <div
        role="link"
        aria-disabled="true"
        data-etapa={etapa.id}
        className={className}
      >
        {conteudo}
      </div>
    )
  }

  return (
    <Link href={etapa.href} data-etapa={etapa.id} className={className}>
      {conteudo}
    </Link>
  )
}
