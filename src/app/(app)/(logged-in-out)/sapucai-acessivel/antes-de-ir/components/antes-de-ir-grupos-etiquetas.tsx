'use client'

import { useId, useState } from 'react'
import { ChevronDownIcon } from '@/assets/icons'
import type { SapucaiGrupoEtiquetas } from '@/constants/sapucai-antes-de-ir'
import { cn } from '@/lib/utils'

interface GruposDeEtiquetasProps {
  grupos: readonly SapucaiGrupoEtiquetas[]
}

/**
 * Grupos de etiquetas do card "Se você tem deficiência" em acordeão
 * (Homologação 3, Figma 267:142 e 267:165, DEV-942). Recolhido, o card fica
 * com a altura dos outros, sem abrir vão antes dos botões da etapa.
 *
 * - Cada grupo é uma caixa branca de 12px de raio; a linha dele é um botão
 *   com o título 13/18 Medium em azul-marinho, a contagem de itens e a seta,
 *   com `aria-expanded` e 44px de altura de toque. O nome vem do texto
 *   visível, sem `aria-label` (WCAG 2.5.3, DEV-973): "Para se identificar 3
 *   itens", com o espaço entre os spans (invisível no flex) e o "itens" só
 *   para o leitor de tela depois da contagem.
 * - Um grupo aberto por vez: abrir outro fecha o anterior; clicar no aberto
 *   o fecha. Todos começam recolhidos.
 * - A abertura anima só a altura (`grid-template-rows` 0fr → 1fr, 280ms,
 *   `ease`); com `prefers-reduced-motion`, sem animação.
 * - O painel recolhido continua no DOM (nada some, só fica recolhido), mas é
 *   `inert`: não recebe foco nem é lido pelo leitor de tela.
 */
export function GruposDeEtiquetas({ grupos }: GruposDeEtiquetasProps) {
  const prefixo = useId()
  const [aberto, setAberto] = useState<number | null>(null)

  return (
    <>
      {grupos.map((grupo, indice) => {
        const expandido = aberto === indice
        const idBotao = `${prefixo}-grupo-${indice}`
        const idPainel = `${prefixo}-painel-${indice}`
        const total = grupo.itens.length

        return (
          <div
            key={grupo.titulo}
            data-grupo-etiquetas={expandido ? 'aberto' : 'recolhido'}
            className="rounded-xl bg-white"
          >
            <h4 className="text-[13px] leading-[18px] font-medium text-sapucai-titulo">
              <button
                type="button"
                id={idBotao}
                aria-expanded={expandido}
                aria-controls={idPainel}
                onClick={() => setAberto(expandido ? null : indice)}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="flex-1">{grupo.titulo}</span>{' '}
                <span className="text-xs leading-[17px] font-normal text-terciary-foreground">
                  {total}
                </span>{' '}
                <span className="sr-only">
                  {total === 1 ? 'item' : 'itens'}
                </span>
                <ChevronDownIcon
                  aria-hidden="true"
                  focusable="false"
                  className={cn(
                    'size-4 shrink-0 text-sapucai-titulo',
                    expandido && 'rotate-180'
                  )}
                />
              </button>
            </h4>
            <div
              id={idPainel}
              role="region"
              aria-labelledby={idBotao}
              inert={!expandido}
              className={cn(
                'grid transition-[grid-template-rows] duration-280 ease-[ease] motion-reduce:transition-none',
                expandido ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <ul className="flex flex-wrap gap-1.5 px-3 pb-2.5">
                  {grupo.itens.map(item => (
                    <li
                      key={item}
                      className="rounded-2xl bg-sapucai-chip px-2.5 py-1.5 text-xs leading-[17px] text-sapucai-texto"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )
      })}
    </>
  )
}
