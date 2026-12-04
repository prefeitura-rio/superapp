import { BARREIRAS_CAMINHO_METRO } from '@/constants/sapucai-barreiras-metro'
import {
  fraseDestaquesSetor,
  fraseNumerosSetor,
  rotuloLinhaMetro,
  SAPUCAI_COMO_CHEGAR_METRO,
  type SetorSapucaiId,
  type SetorSapucaiMetro,
  type SetorSapucaiTrem,
} from '@/constants/sapucai-como-chegar'
import { cn } from '@/lib/utils'
import { BarreirasCaminho } from './barreiras-caminho'
import { MapaRotaSetor } from './mapa-rota-setor'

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
 * os números dos setores numa linha de texto corrido ("Setores 2, 4, 6, 8, 10
 * e 12", 16/20, decisão de design da DEV-955 no lugar dos círculos) e a
 * estação de desembarque (22/28 Medium). No metrô, também a saída, a linha e
 * a acessibilidade da estação; no trem, só a estação (PREF-822). Padding 16px, 12px entre os
 * blocos e raio 16px. O `h-full` deixa os cards com a mesma altura quando
 * ficam lado a lado. O setor do metrô com `rota` (os dois, Handoff 6 e DEV-968) mostra
 * ainda a frase da rota e o mapa com a legenda, os únicos com toque: a partir
 * de 768px, o card vira duas colunas, informações à esquerda (mín. 260px) e
 * mapa à direita, 24px entre elas. Abaixo da legenda, na mesma coluna do
 * mapa e 12px depois dela, o bloco "Barreiras identificadas no caminho" do
 * lado (DEV-969).
 */
export function SetorCard({ setor }: SetorCardProps) {
  const { prefixoSetor, rotuloDesembarque, rotuloAcessibilidade } =
    SAPUCAI_COMO_CHEGAR_METRO
  const tituloId = `sapucai-setor-${setor.id}`

  const rota = ehSetorMetro(setor) ? setor.rota : undefined

  return (
    <article
      aria-labelledby={tituloId}
      data-setor={setor.id}
      className={cn(
        'flex h-full flex-col gap-3 rounded-2xl p-4 text-sapucai-texto',
        FUNDO_DO_SETOR[setor.id],
        rota &&
          'md:grid md:grid-cols-[minmax(260px,2fr)_minmax(0,3fr)] md:items-start md:gap-6'
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h4
            id={tituloId}
            className="text-xs leading-4 font-medium tracking-[0.04em] uppercase text-sapucai-titulo"
          >
            {`${prefixoSetor} ${setor.setor}`}
          </h4>
          <p className="text-base leading-5 text-sapucai-titulo">
            {fraseNumerosSetor(setor.numeros)}
          </p>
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
        {rota && <p className="text-[13px] leading-4.5">{rota.texto}</p>}
      </div>
      {rota && (
        <div className="flex flex-col gap-3">
          <MapaRotaSetor rota={rota} />
          <BarreirasCaminho
            id={setor.id}
            barreiras={BARREIRAS_CAMINHO_METRO[setor.id]}
          />
        </div>
      )}
    </article>
  )
}
