import { type LucideIcon, TrainFront, TrainFrontTunnel } from 'lucide-react'
import Link from 'next/link'
import {
  HREF_TRANSPORTE_SAPUCAI,
  SAPUCAI_COMO_CHEGAR_METRO,
  type TransporteSapucaiId,
} from '@/constants/sapucai-como-chegar'
import { cn } from '@/lib/utils'

const CHIP_BASE =
  'flex h-full min-h-14 w-full items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-sm leading-4.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

const TITULO_ID = 'sapucai-como-chegar-transporte'

const TRANSPORTES: readonly { id: TransporteSapucaiId; Icone: LucideIcon }[] = [
  { id: 'metro', Icone: TrainFrontTunnel },
  { id: 'trem', Icone: TrainFront },
]

interface TransporteChipsProps {
  /** Aba da página atual. */
  ativo: TransporteSapucaiId
}

/**
 * Chips "Como você vai?" da etapa "Como chegar" (Figma 167:1020 e 167:2623,
 * "Tablist"): Metrô e Trem lado a lado, cada um com metade da largura, ícone
 * de 24px e texto 14/18, raio 12px e alvo de 56px de altura (nota de
 * comportamento do Figma). O chip da página atual (`ativo`) tem fundo #e9e8f3
 * e `aria-current="page"`.
 *
 * É navegação, e não `role="tablist"`: cada aba é uma página (o Metrô na rota
 * da etapa e o Trem em `como-chegar/trem`, PREF-822), e as duas usam este
 * mesmo componente. Os dois chips são links, na ordem de tabulação.
 *
 * Os ícones vêm do Lucide: o design system (`src/assets/icons`) não tem metrô
 * nem trem.
 */
export function TransporteChips({ ativo }: TransporteChipsProps) {
  const { tituloTransporte, transportes } = SAPUCAI_COMO_CHEGAR_METRO

  return (
    <div className="flex flex-col gap-2">
      <h3
        id={TITULO_ID}
        className="text-base leading-6 font-medium text-foreground"
      >
        {tituloTransporte}
      </h3>
      <nav aria-labelledby={TITULO_ID}>
        <ul className="flex gap-2">
          {TRANSPORTES.map(({ id, Icone }) => {
            const atual = id === ativo
            return (
              <li key={id} className="min-w-0 flex-1">
                <Link
                  href={HREF_TRANSPORTE_SAPUCAI[id]}
                  aria-current={atual ? 'page' : undefined}
                  data-transporte={id}
                  className={cn(
                    CHIP_BASE,
                    atual
                      ? 'border-sapucai-aba bg-sapucai-aba text-sapucai-texto'
                      : 'border-border bg-background text-foreground'
                  )}
                >
                  <Icone
                    aria-hidden="true"
                    focusable="false"
                    strokeWidth={1.5}
                    className="size-6 shrink-0"
                  />
                  {transportes[id]}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
