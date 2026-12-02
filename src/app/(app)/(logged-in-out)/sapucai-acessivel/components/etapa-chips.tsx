import Link from 'next/link'
import {
  SAPUCAI_ACESSIVEL,
  type SapucaiEtapaId,
} from '@/constants/sapucai-acessivel'
import { cn } from '@/lib/utils'

interface EtapaChipsProps {
  /** Etapa da página atual: o chip dela fica ativo, com `aria-current="page"`. */
  etapaAtual: SapucaiEtapaId
}

const CHIP_BASE =
  'inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-2xl px-4 text-sm leading-5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

/**
 * Chips de navegação entre as etapas do Sapucaí Acessível (`antes-de-ir`,
 * `como-chegar`, `na-sapucai`, `como-voltar`), para ficar abaixo do hero de
 * uma etapa. A página `antes-de-ir` não os usa: o handoff do Figma não tem
 * chips nela (DEV-909). O
 * chip da etapa atual fica em azul-marinho (#13335a) com texto claro e
 * `aria-current="page"`; os demais, em #e4e4e7. Todos têm altura mínima de
 * 44px (alvo de toque). No mobile a linha rola na horizontal; até 1199px tem
 * o recuo de 16px do hero e, a partir de 1200px, ocupa os 896px do layout.
 *
 * Etapa sem página (`disponivel: false`) não navega, como os cards da página
 * inicial (DEV-886): o chip não tem `href`, fica fora da ordem de tabulação,
 * é marcado `aria-disabled` e mostra "em breve".
 */
export function EtapaChips({ etapaAtual }: EtapaChipsProps) {
  const { etapas, rotuloNavegacaoEtapas, rotuloEmBreve } = SAPUCAI_ACESSIVEL

  return (
    <nav
      aria-label={rotuloNavegacaoEtapas}
      className="px-4 pt-6 min-[1200px]:px-0"
    >
      <ul className="-my-1 flex gap-2 overflow-x-auto py-1">
        {etapas.map(etapa => {
          const ativa = etapa.id === etapaAtual

          if (!ativa && !etapa.disponivel) {
            return (
              <li key={etapa.id} className="shrink-0">
                <span
                  role="link"
                  aria-disabled="true"
                  aria-label={`${etapa.titulo}, ${rotuloEmBreve.toLowerCase()}`}
                  data-etapa={etapa.id}
                  className={cn(
                    CHIP_BASE,
                    'bg-sapucai-chip text-sapucai-texto'
                  )}
                >
                  {etapa.titulo}
                  <span className="text-xs leading-4 font-normal">
                    ({rotuloEmBreve.toLowerCase()})
                  </span>
                </span>
              </li>
            )
          }

          return (
            <li key={etapa.id} className="shrink-0">
              <Link
                href={etapa.href}
                aria-current={ativa ? 'page' : undefined}
                data-etapa={etapa.id}
                className={cn(
                  CHIP_BASE,
                  ativa
                    ? 'bg-sapucai-titulo text-sapucai-claro'
                    : 'bg-sapucai-chip text-sapucai-texto hover:bg-sapucai-chip/80'
                )}
              >
                {etapa.titulo}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
