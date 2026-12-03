import {
  fraseDestaquesSetor,
  rotuloLinhaMetro,
  SAPUCAI_COMO_CHEGAR_METRO,
  type SetorSapucaiId,
  type SetorSapucaiMetro,
  type SetorSapucaiTrem,
} from '@/constants/sapucai-como-chegar'
import { cn } from '@/lib/utils'

/**
 * Fundo de cada grupo, como no Figma: rosa (PAR) e lilás (ÍMPAR) a 50%
 * (sólidos no tema escuro, para o texto, de cor fixa, continuar legível).
 */
const FUNDO_DO_SETOR: Record<SetorSapucaiId, string> = {
  par: 'bg-sapucai-rosa/50 dark:bg-sapucai-rosa',
  impar: 'bg-sapucai-lilas/50 dark:bg-sapucai-lilas',
}

function ehSetorMetro(
  setor: SetorSapucaiTrem | SetorSapucaiMetro
): setor is SetorSapucaiMetro {
  return 'linha' in setor
}

interface SetorCardProps {
  setor: SetorSapucaiTrem | SetorSapucaiMetro
}

/**
 * Card de setor da etapa "Como chegar" (Figma 167:1020 e 167:2639, "Card
 * setor"): o grupo ("SETOR PAR", 12/16 Medium em caixa alta só no estilo) com
 * os números dos setores em círculos de 32px e a estação de desembarque
 * (22/28 Medium). No metrô, também a saída, a linha e a acessibilidade da
 * estação; no trem, só a estação (PREF-822). Padding 16px, 12px entre os
 * blocos e raio 16px. Informativo: não tem toque. O `h-full` deixa os cards
 * com a mesma altura quando ficam lado a lado.
 */
export function SetorCard({ setor }: SetorCardProps) {
  const {
    prefixoSetor,
    rotuloNumerosSetor,
    rotuloDesembarque,
    rotuloAcessibilidade,
  } = SAPUCAI_COMO_CHEGAR_METRO
  const tituloId = `sapucai-setor-${setor.id}`

  return (
    <article
      aria-labelledby={tituloId}
      data-setor={setor.id}
      className={cn(
        'flex h-full flex-col gap-3 rounded-2xl p-4 text-sapucai-texto',
        FUNDO_DO_SETOR[setor.id]
      )}
    >
      <div className="flex flex-col gap-2">
        <h4
          id={tituloId}
          className="text-xs leading-4 font-medium tracking-[0.04em] uppercase text-sapucai-titulo"
        >
          {`${prefixoSetor} ${setor.setor}`}
        </h4>
        <ul aria-label={rotuloNumerosSetor} className="flex flex-wrap gap-1.5">
          {setor.numeros.map(numero => (
            <li
              key={numero}
              className="flex size-8 items-center justify-center rounded-full border-[1.4px] border-sapucai-titulo text-sm leading-4.5 text-sapucai-titulo"
            >
              {numero}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col">
        <p className="text-[13px] leading-4.5">{rotuloDesembarque}</p>
        <p className="text-[22px] leading-7 font-medium text-sapucai-titulo">
          {setor.estacao}
        </p>
        {ehSetorMetro(setor) && (
          <p className="text-[13px] leading-4.5">
            {`${setor.saida} · ${rotuloLinhaMetro(setor.linha)}`}
          </p>
        )}
      </div>
      {ehSetorMetro(setor) && (
        <p className="text-[13px] leading-4.5">
          <span className="font-medium">{rotuloAcessibilidade}</span>{' '}
          {fraseDestaquesSetor(setor.destaques)}
        </p>
      )}
    </article>
  )
}
