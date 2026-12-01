import type { ComponentType } from 'react'
import {
  CalendarIcon,
  CheckCircleIcon,
  IdCardIcon,
  PcdIcon,
  XCircleIcon,
} from '@/assets/icons'
import { ClockIcon } from '@/assets/icons/clock-icon'
import type {
  SapucaiAntesDeIrBloco,
  SapucaiAntesDeIrCard,
  SapucaiAntesDeIrCardId,
} from '@/constants/sapucai-antes-de-ir'
import type { IconProps } from '@/types/icons'

/**
 * Ícone de cada card, do design system (`src/assets/icons`): o Figma avisa
 * que os ícones desenhados lá são aproximações. Decorativos: o título do card
 * já diz o assunto, e "pode" e "não pode" nunca dependem só do ícone ou da cor.
 */
const ICONE_DO_CARD: Record<
  SapucaiAntesDeIrCardId,
  ComponentType<IconProps>
> = {
  horarios: ClockIcon,
  'o-que-levar-para-entrar': IdCardIcon,
  'pode-levar': CheckCircleIcon,
  'nao-pode-levar': XCircleIcon,
  'se-voce-tem-deficiencia': PcdIcon,
  'planeje-sua-visita': CalendarIcon,
}

const LISTA_COM_MARCADOR =
  'flex list-disc flex-col gap-1.5 pl-5 text-sm leading-5 text-foreground'

interface AntesDeIrCardProps {
  card: SapucaiAntesDeIrCard
}

/**
 * Conteúdo de um card do carrossel "Antes de ir" (Figma 167:2, "Cards do
 * carrossel"): ícone em círculo de 40px (#e4e4e7), título 18/24 Medium e os
 * blocos na ordem das constantes, 12px entre cada um. Listas são `ul`/`ol` de
 * verdade, para o leitor de tela contar os itens.
 */
export function AntesDeIrCard({ card }: AntesDeIrCardProps) {
  const Icone = ICONE_DO_CARD[card.id]

  return (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sapucai-chip text-sapucai-texto">
        <Icone aria-hidden="true" focusable="false" className="size-6" />
      </span>
      <h3 className="text-lg leading-6 font-medium text-foreground">
        {card.titulo}
      </h3>
      {card.blocos.map((bloco, index) => (
        <Bloco key={`${bloco.tipo}-${index}`} bloco={bloco} />
      ))}
    </>
  )
}

function Bloco({ bloco }: { bloco: SapucaiAntesDeIrBloco }) {
  switch (bloco.tipo) {
    case 'texto':
      return <p className="text-sm leading-5 text-foreground">{bloco.texto}</p>
    case 'lista':
      return (
        <ul className={LISTA_COM_MARCADOR}>
          {bloco.itens.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )
    case 'lista-numerada':
      return (
        <ol className="flex flex-col gap-3">
          {bloco.itens.map((item, index) => (
            <li key={item.rotulo} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sapucai-titulo text-xs leading-4 text-sapucai-claro"
              >
                {index + 1}
              </span>
              <span className="text-sm leading-5 text-foreground">
                <span className="font-medium">
                  {item.texto ? `${item.rotulo}:` : item.rotulo}
                </span>
                {item.texto ? ` ${item.texto}` : null}
              </span>
            </li>
          ))}
        </ol>
      )
    case 'horarios':
      return (
        <ul className="flex gap-2">
          {bloco.horarios.map(horario => (
            <li
              key={horario.hora}
              className="flex flex-1 flex-col gap-0.5 rounded-xl border-[1.4px] border-terciary p-3"
            >
              <span className="text-[28px] leading-8 font-medium text-sapucai-titulo">
                {horario.hora}
              </span>
              <span className="text-[13px] leading-[18px] text-foreground-light">
                {horario.texto}
              </span>
            </li>
          ))}
        </ul>
      )
    case 'grupos-etiquetas':
      return (
        <>
          {bloco.grupos.map(grupo => (
            <div key={grupo.titulo} className="flex flex-col gap-1.5">
              {/* Caixa alta só no estilo: o leitor de tela lê a palavra. */}
              <h4 className="text-xs leading-4 font-medium uppercase text-foreground-light">
                {grupo.titulo}
              </h4>
              <ul className="flex flex-wrap gap-1.5">
                {grupo.itens.map(item => (
                  <li
                    key={item}
                    className="rounded-full bg-sapucai-chip px-3 py-1.5 text-[13px] leading-4 text-sapucai-texto"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )
    case 'aviso':
      return (
        <p className="text-[13px] leading-[18px] text-foreground-light">
          {bloco.texto}
        </p>
      )
    case 'itens-rotulados':
      return (
        <ul className={LISTA_COM_MARCADOR}>
          {bloco.itens.map(item => (
            <li key={item.rotulo}>
              <span className="font-medium">{item.rotulo}:</span> {item.texto}
            </li>
          ))}
        </ul>
      )
    default: {
      const tipoDesconhecido: never = bloco
      return tipoDesconhecido
    }
  }
}
