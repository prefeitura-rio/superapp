'use client'

import { ChevronsUpDown, TrainFront } from 'lucide-react'
import {
  type ComponentType,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Swiper as SwiperType } from 'swiper/types'
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
} from '@/assets/icons'
import { SwiperWrapper } from '@/components/ui/custom/swiper-wrapper'
import {
  CARDS_RECURSOS_METRO,
  type CardRecursosMetro,
  type CardRecursosMetroId,
  cabecalhoEstacaoMetro,
  ESTACAO_METRO_INICIAL,
  ESTACOES_METRO_EM_ORDEM_ALFABETICA,
  type EstacaoMetro,
  SAPUCAI_ESTACOES_METRO,
} from '@/constants/sapucai-como-chegar'
import { cn } from '@/lib/utils'

/**
 * Ícone de cada card (decorativo: o título diz o assunto). O olho vem do
 * design system; elevador e trem não existem em `src/assets/icons`, então vêm
 * do Lucide.
 */
const ICONE_DO_CARD: Record<
  CardRecursosMetroId,
  ComponentType<{ className?: string; 'aria-hidden'?: 'true' }>
> = {
  'subir-e-descer': ChevronsUpDown,
  'para-quem-nao-enxerga': EyeIcon,
  'na-plataforma': TrainFront,
}

const ESPACO_ENTRE_CARDS = 8

const MOVIMENTO_REDUZIDO = '(prefers-reduced-motion: reduce)'

function assinaMovimentoReduzido(onChange: () => void) {
  const query = window.matchMedia?.(MOVIMENTO_REDUZIDO)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

function usePrefereMovimentoReduzido() {
  return useSyncExternalStore(
    assinaMovimentoReduzido,
    () => window.matchMedia?.(MOVIMENTO_REDUZIDO).matches ?? false,
    () => false
  )
}

/**
 * Seta de 28px (o chevron de 20px do Figma) com área de toque de 44×44px num
 * `::after`, sem aumentar o desenho. Com 8px entre as setas, a área da
 * anterior cresce 16px para fora e a da próxima também, sem se cobrirem.
 */
const CLASSE_SETA =
  'relative flex size-7 cursor-pointer items-center justify-center rounded-sm outline-none after:absolute after:-inset-y-2 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-disabled:cursor-default'

interface Bordas {
  inicio: boolean
  fim: boolean
}

function estacaoPorNome(nome: string): EstacaoMetro {
  return (
    ESTACOES_METRO_EM_ORDEM_ALFABETICA.find(item => item.nome === nome) ??
    ESTACOES_METRO_EM_ORDEM_ALFABETICA[0]
  )
}

/**
 * Seção "Acessibilidade nas estações do metrô" da etapa "Como chegar" (Figma
 * 167:1020, PREF-804): seletor nativo das 41 estações, cabeçalho da estação
 * escolhida com as setas, e a faixa com os 3 cards de recursos, todos com a
 * altura do maior. A faixa segue o carrossel de "Antes de ir": `SwiperWrapper`
 * com cards de 300px, setas que rolam um card e somem quando tudo cabe, troca
 * instantânea com movimento reduzido. Trocar de estação volta ao primeiro
 * card. No fim, a nota de fonte com o link para a página do MetrôRio.
 */
export function EstacoesAcessibilidade() {
  const { titulo, apoio, rotuloSeletor, rotuloCarrossel, fonte } =
    SAPUCAI_ESTACOES_METRO
  const idBase = useId()
  const idTitulo = `${idBase}-titulo`
  const idSeletor = `${idBase}-seletor`
  const idCarrossel = `${idBase}-carrossel`

  const [nomeEstacao, setNomeEstacao] = useState<string>(ESTACAO_METRO_INICIAL)
  const estacao = estacaoPorNome(nomeEstacao)
  const cabecalho = cabecalhoEstacaoMetro(estacao)

  const swiperRef = useRef<SwiperType | null>(null)
  const movimentoReduzido = usePrefereMovimentoReduzido()
  const [bordas, setBordas] = useState<Bordas>({ inicio: true, fim: false })
  const sincronizarBordas = (swiper: SwiperType) =>
    setBordas(atual =>
      atual.inicio === swiper.isBeginning && atual.fim === swiper.isEnd
        ? atual
        : { inicio: swiper.isBeginning, fim: swiper.isEnd }
    )
  const mostraSetas = !(bordas.inicio && bordas.fim)
  const total = CARDS_RECURSOS_METRO.length

  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h3
          id={idTitulo}
          className="text-base leading-6 font-medium text-foreground"
        >
          {titulo}
        </h3>
        <p className="text-sm leading-5 text-foreground-light">{apoio}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={idSeletor}
          className="text-xs leading-4 font-medium uppercase text-foreground-light"
        >
          {rotuloSeletor}
        </label>
        <div className="relative">
          <select
            id={idSeletor}
            value={estacao.nome}
            onChange={evento => {
              setNomeEstacao(evento.target.value)
              swiperRef.current?.slideTo(0, movimentoReduzido ? 0 : undefined)
            }}
            className="h-12 w-full cursor-pointer appearance-none rounded-xl border-[1.4px] border-terciary bg-card pr-11 pl-4 text-sm leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {ESTACOES_METRO_EM_ORDEM_ALFABETICA.map(item => (
              <option key={item.nome} value={item.nome}>
                {item.nome}
              </option>
            ))}
          </select>
          <ChevronDownIcon
            aria-hidden="true"
            focusable="false"
            className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-foreground"
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <p className="text-base leading-6 font-medium text-sapucai-titulo">
            {cabecalho.nome}
          </p>
          <p className="text-[13px] leading-4.5 text-foreground-light">
            {cabecalho.subtitulo}
          </p>
        </div>
        {mostraSetas && (
          <div className="flex shrink-0 gap-2">
            <SetaDoCarrossel
              direcao="anterior"
              controla={idCarrossel}
              desabilitada={bordas.inicio}
              onClick={() => swiperRef.current?.slidePrev()}
            />
            <SetaDoCarrossel
              direcao="proximo"
              controla={idCarrossel}
              desabilitada={bordas.fim}
              onClick={() => swiperRef.current?.slideNext()}
            />
          </div>
        )}
      </div>
      <section
        id={idCarrossel}
        aria-roledescription="carrossel"
        aria-label={rotuloCarrossel}
      >
        <SwiperWrapper
          slidesPerView="auto"
          spaceBetween={ESPACO_ENTRE_CARDS}
          showArrows={false}
          showPagination={false}
          speed={movimentoReduzido ? 0 : undefined}
          onSwiper={swiper => {
            swiperRef.current = swiper
          }}
          onEdgesChange={sincronizarBordas}
          // `w-auto` deixa o card de 300px ditar a largura do slide e `h-auto`
          // faz os slides esticarem na faixa (flex), para os 3 cards ficarem
          // com a altura do maior. O `!` vence o CSS do Swiper, que não usa
          // cascade layer.
          className="[&_.swiper-slide]:h-auto! [&_.swiper-slide]:w-auto!"
        >
          {CARDS_RECURSOS_METRO.map((card, indice) => (
            <CardRecursos
              key={card.id}
              card={card}
              estacao={estacao}
              rotulo={`${indice + 1} de ${total}: ${card.titulo}`}
            />
          ))}
        </SwiperWrapper>
      </section>
      <p className="pt-2 text-xs leading-4 text-foreground-light">
        {fonte.texto}{' '}
        <a
          href={fonte.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {fonte.link} <span className="sr-only">{fonte.rotuloNovaAba}</span>
        </a>
      </p>
    </section>
  )
}

interface CardRecursosProps {
  card: CardRecursosMetro
  estacao: EstacaoMetro
  rotulo: string
}

function CardRecursos({ card, estacao, rotulo }: CardRecursosProps) {
  const { rotuloTem, rotuloNaoTem } = SAPUCAI_ESTACOES_METRO
  const Icone = ICONE_DO_CARD[card.id]

  return (
    <div
      role="group"
      aria-roledescription="card"
      aria-label={rotulo}
      data-card={card.id}
      className="flex h-full w-75 flex-col gap-3 rounded-2xl bg-card p-4"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sapucai-chip text-sapucai-titulo">
        <Icone aria-hidden="true" className="size-6" />
      </span>
      <div className="flex flex-col gap-0.5">
        <h4 className="text-lg leading-6 font-medium text-foreground">
          {card.titulo}
        </h4>
        <p className="text-[13px] leading-4.5 text-foreground-light">
          {card.apoio}
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {card.recursos.map(({ recurso, nome }) => {
          const tem = estacao.recursos[recurso]
          return (
            <li
              key={recurso}
              data-recurso={recurso}
              data-tem={tem}
              className="flex items-center gap-3"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] leading-6 font-medium',
                  tem
                    ? 'bg-sapucai-tem text-sapucai-claro'
                    : 'bg-sapucai-nao-tem text-foreground-light'
                )}
              >
                {tem ? '✓' : '–'}
              </span>
              <span
                className={cn(
                  'text-sm leading-5',
                  tem ? 'text-foreground' : 'text-foreground-light'
                )}
              >
                {nome}
                <span className="sr-only">
                  {`: ${tem ? rotuloTem : rotuloNaoTem}`}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

interface SetaDoCarrosselProps {
  direcao: 'anterior' | 'proximo'
  controla: string
  desabilitada: boolean
  onClick: () => void
}

function SetaDoCarrossel({
  direcao,
  controla,
  desabilitada,
  onClick,
}: SetaDoCarrosselProps) {
  const Icone = direcao === 'anterior' ? ChevronLeftIcon : ChevronRightIcon
  return (
    <button
      type="button"
      aria-label={direcao === 'anterior' ? 'Card anterior' : 'Próximo card'}
      aria-controls={controla}
      aria-disabled={desabilitada}
      onClick={() => {
        if (!desabilitada) onClick()
      }}
      className={cn(
        CLASSE_SETA,
        direcao === 'anterior'
          ? 'after:-left-4 after:right-0'
          : 'after:-right-4 after:left-0'
      )}
    >
      <Icone
        aria-hidden="true"
        className={cn(
          'size-5',
          desabilitada ? 'text-muted-foreground' : 'text-foreground'
        )}
      />
    </button>
  )
}
