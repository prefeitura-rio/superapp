import { TrainFront, TrainFrontTunnel } from 'lucide-react'
import Link from 'next/link'
import {
  SAPUCAI_ACESSIVEL,
  SAPUCAI_ACESSIVEL_BASE_PATH,
} from '@/constants/sapucai-acessivel'
import { SAPUCAI_COMO_CHEGAR_METRO } from '@/constants/sapucai-como-chegar'
import { cn } from '@/lib/utils'

const CHIP_BASE =
  'flex h-full min-h-14 w-full items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-sm leading-4.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

const TITULO_ID = 'sapucai-como-chegar-transporte'

/**
 * Chips "Como você vai?" da etapa "Como chegar" (Figma 167:1020, "Tablist"):
 * Metrô e Trem lado a lado, cada um com metade da largura, ícone de 24px e
 * texto 14/18, raio 12px e alvo de 56px de altura (nota de comportamento do
 * Figma). Metrô é a página atual: fundo #e9e8f3 e `aria-current="page"`.
 *
 * É navegação, e não `role="tablist"`: a aba Trem troca de página. Enquanto a
 * etapa do trem não existe, o chip não tem `href`, fica fora da ordem de
 * tabulação, é marcado `aria-disabled` e mostra "Em breve", como os chips e
 * cards das etapas (DEV-886). Em telas estreitas, o selo "Em breve" desce para
 * a linha de baixo, dentro do chip, em vez de vazar; os dois chips ficam
 * sempre com a mesma altura.
 *
 * Os ícones vêm do Lucide: o design system (`src/assets/icons`) não tem metrô
 * nem trem.
 */
export function TransporteChips() {
  const { tituloTransporte, transportes } = SAPUCAI_COMO_CHEGAR_METRO
  const { rotuloEmBreve } = SAPUCAI_ACESSIVEL
  const hrefMetro =
    SAPUCAI_ACESSIVEL.etapas.find(etapa => etapa.id === 'como-chegar')?.href ??
    `${SAPUCAI_ACESSIVEL_BASE_PATH}/como-chegar`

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
          <li className="min-w-0 flex-1">
            <Link
              href={hrefMetro}
              aria-current="page"
              data-transporte="metro"
              className={cn(
                CHIP_BASE,
                'border-sapucai-aba bg-sapucai-aba text-sapucai-texto'
              )}
            >
              <TrainFrontTunnel
                aria-hidden="true"
                focusable="false"
                strokeWidth={1.5}
                className="size-6 shrink-0"
              />
              {transportes.metro}
            </Link>
          </li>
          <li className="min-w-0 flex-1">
            <span
              role="link"
              aria-disabled="true"
              aria-label={`${transportes.trem}, ${rotuloEmBreve.toLowerCase()}`}
              data-transporte="trem"
              className={cn(
                CHIP_BASE,
                'whitespace-normal border-border bg-background text-foreground'
              )}
            >
              <TrainFront
                aria-hidden="true"
                focusable="false"
                strokeWidth={1.5}
                className="size-6 shrink-0"
              />
              <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
                {transportes.trem}
                <span className="whitespace-nowrap rounded-full bg-sapucai-chip px-1.5 py-0.5 text-xs leading-4 font-medium text-sapucai-texto">
                  {rotuloEmBreve}
                </span>
              </span>
            </span>
          </li>
        </ul>
      </nav>
    </div>
  )
}
