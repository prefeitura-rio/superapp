import Link from 'next/link'
import { ChevronLeftIcon } from '@/assets/icons/chevron-left-icon'
import { ChevronRightIcon } from '@/assets/icons/chevron-right-icon'
import {
  SAPUCAI_ACESSIVEL,
  SAPUCAI_ACESSIVEL_BASE_PATH,
  type SapucaiEtapaId,
} from '@/constants/sapucai-acessivel'
import { cn } from '@/lib/utils'

export interface DestinoEtapa {
  titulo: string
  href: string
  disponivel: boolean
}

export interface DestinosDaEtapa {
  anterior: DestinoEtapa | null
  proxima: DestinoEtapa | null
}

/**
 * Destinos de "Anterior" e "Próxima" pela ordem da jornada: a primeira etapa
 * volta à página inicial e a última não tem próxima.
 */
export function destinosDaEtapa(etapaAtual: SapucaiEtapaId): DestinosDaEtapa {
  const { etapas, navegacaoEtapa } = SAPUCAI_ACESSIVEL
  const indice = etapas.findIndex(etapa => etapa.id === etapaAtual)
  if (indice === -1) return { anterior: null, proxima: null }

  const etapaAnterior = etapas[indice - 1]
  const etapaProxima = etapas[indice + 1]

  return {
    anterior: etapaAnterior
      ? {
          titulo: etapaAnterior.titulo,
          href: etapaAnterior.href,
          disponivel: etapaAnterior.disponivel,
        }
      : {
          titulo: navegacaoEtapa.tituloInicio,
          href: SAPUCAI_ACESSIVEL_BASE_PATH,
          disponivel: true,
        },
    proxima: etapaProxima
      ? {
          titulo: etapaProxima.titulo,
          href: etapaProxima.href,
          disponivel: etapaProxima.disponivel,
        }
      : null,
  }
}

const BOTAO_BASE =
  'flex min-h-16 flex-1 basis-0 items-center gap-1 rounded-2xl py-2.5 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

type Direcao = 'anterior' | 'proxima'

interface VisualDoBotao {
  /** Fundo, recuo e cor do botão com destino disponível. */
  ativo: string
  hover: string
  rotulo: string
  icone: string
  /** Sem página: cinza com "(em breve)"; senão, o visual de `ativo`. */
  cinzaQuandoIndisponivel: boolean
}

/**
 * Anterior em #f1f1f4 e Próxima em azul-marinho (Figma 167:154 e 167:160).
 * O rótulo da Próxima é #f8fafc a 80% sobre o azul-marinho: o #cbd5e1 do
 * Figma. A Próxima segue azul-marinho também enquanto a etapa seguinte não
 * tem página, sem o cinza "(em breve)" (Homologação 3, Figma 267:2,
 * DEV-941); a Anterior não muda.
 */
const VISUAL: Record<Direcao, VisualDoBotao> = {
  anterior: {
    ativo: 'bg-card pr-3 pl-2 text-foreground',
    hover: 'hover:bg-card/80',
    rotulo: 'text-foreground-light',
    icone: 'text-foreground',
    cinzaQuandoIndisponivel: true,
  },
  proxima: {
    ativo: 'justify-end bg-sapucai-titulo pr-2 pl-3 text-sapucai-claro',
    hover: 'hover:bg-sapucai-titulo/90',
    rotulo: 'text-sapucai-claro/80',
    icone: 'text-sapucai-claro',
    cinzaQuandoIndisponivel: false,
  },
}

const RECUO_INDISPONIVEL: Record<Direcao, string> = {
  anterior: 'pr-3 pl-2',
  proxima: 'justify-end pr-2 pl-3',
}

interface BotaoEtapaProps {
  direcao: Direcao
  rotulo: string
  destino: DestinoEtapa
  rotuloEmBreve: string
}

function BotaoEtapa({
  direcao,
  rotulo,
  destino,
  rotuloEmBreve,
}: BotaoEtapaProps) {
  const visual = VISUAL[direcao]
  const emCinza = !destino.disponivel && visual.cinzaQuandoIndisponivel
  const Icone = direcao === 'anterior' ? ChevronLeftIcon : ChevronRightIcon
  const icone = (
    <Icone
      aria-hidden="true"
      focusable="false"
      className={cn(
        'size-7 shrink-0',
        emCinza ? 'text-sapucai-texto' : visual.icone
      )}
    />
  )
  const texto = (
    <span className="flex flex-col">
      <span className={cn('text-sm leading-5', !emCinza && visual.rotulo)}>
        {emCinza ? `${rotulo} (${rotuloEmBreve})` : rotulo}
      </span>
      <span className="text-lg leading-6 font-medium">{destino.titulo}</span>
    </span>
  )
  const conteudo =
    direcao === 'anterior' ? (
      <>
        {icone}
        {texto}
      </>
    ) : (
      <>
        {texto}
        {icone}
      </>
    )

  if (!destino.disponivel) {
    return (
      <span
        role="link"
        aria-disabled="true"
        aria-label={
          emCinza
            ? `${rotulo}: ${destino.titulo}, ${rotuloEmBreve}`
            : `${rotulo}: ${destino.titulo}`
        }
        data-navegacao={direcao}
        className={cn(
          BOTAO_BASE,
          emCinza
            ? [
                RECUO_INDISPONIVEL[direcao],
                'cursor-not-allowed bg-sapucai-chip text-sapucai-texto',
              ]
            : visual.ativo
        )}
      >
        {conteudo}
      </span>
    )
  }

  return (
    <Link
      href={destino.href}
      aria-label={`${rotulo}: ${destino.titulo}`}
      data-navegacao={direcao}
      className={cn(BOTAO_BASE, visual.ativo, visual.hover)}
    >
      {conteudo}
    </Link>
  )
}

interface EtapaNavegacaoProps {
  etapaAtual: SapucaiEtapaId
}

/**
 * Navegação entre etapas no fim da página de uma etapa (Figma 167:153): dois
 * botões de mesma largura, 8px entre eles, raio 16px e 64px de altura
 * (175 × 64 no celular, 444 × 64 no desktop), com o chevron de 28px do lado
 * do destino, na cor do título. Cada um mostra o rótulo (14/20) e o nome do
 * destino (18/24 Medium), e é lido como "Anterior: Página Inicial"
 * (Homologação 4, DEV-958). Recuo de 16px até 1199px e os 896px do layout a
 * partir de 1200px, como o hero. Vão fixo de 16px acima, até o conteúdo da
 * etapa (Homologação 3, Figma 267:2, DEV-942).
 *
 * Destino sem página (`disponivel: false`) não navega, como os cards e os
 * chips das etapas (DEV-886): sem `href`, fora da ordem de tabulação e
 * `aria-disabled`. A "Anterior" fica em cinza com "em breve"; a "Próxima"
 * mantém o azul-marinho do Handoff 3 (DEV-941). Vira link sozinho quando a
 * etapa passar a `disponivel: true`, junto com a rota dela.
 */
export function EtapaNavegacao({ etapaAtual }: EtapaNavegacaoProps) {
  const { navegacaoEtapa, rotuloEmBreve } = SAPUCAI_ACESSIVEL
  const { anterior, proxima } = destinosDaEtapa(etapaAtual)
  const emBreve = rotuloEmBreve.toLowerCase()

  return (
    <nav
      aria-label={navegacaoEtapa.rotulo}
      className="flex gap-2 px-4 pt-4 pb-16 min-[1200px]:px-0"
    >
      {anterior && (
        <BotaoEtapa
          direcao="anterior"
          rotulo={navegacaoEtapa.anterior}
          destino={anterior}
          rotuloEmBreve={emBreve}
        />
      )}
      {proxima && (
        <BotaoEtapa
          direcao="proxima"
          rotulo={navegacaoEtapa.proxima}
          destino={proxima}
          rotuloEmBreve={emBreve}
        />
      )}
    </nav>
  )
}
