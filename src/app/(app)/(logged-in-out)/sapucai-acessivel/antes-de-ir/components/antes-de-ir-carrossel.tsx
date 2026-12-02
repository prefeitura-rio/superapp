'use client'

import { type FocusEvent, useRef, useState, useSyncExternalStore } from 'react'
import type { Swiper as SwiperType } from 'swiper/types'
import { ChevronLeftIcon, ChevronRightIcon } from '@/assets/icons'
import { SwiperWrapper } from '@/components/ui/custom/swiper-wrapper'
import {
  SAPUCAI_ANTES_DE_IR_CABECALHO,
  type SapucaiEtapaCabecalho,
} from '@/constants/sapucai-acessivel'
import {
  SAPUCAI_ANTES_DE_IR,
  type SapucaiAntesDeIrConteudo,
} from '@/constants/sapucai-antes-de-ir'
import { cn } from '@/lib/utils'
import { AntesDeIrCard } from './antes-de-ir-card'

/** Espaço entre os cards (Figma 167:2: gap de 8px na faixa). */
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

const ID_TITULO = 'sapucai-antes-de-ir-titulo'
const ID_CARROSSEL = 'sapucai-antes-de-ir-carrossel'

/**
 * Seta do padrão "Mais recentes" (Trabalho/vagas): o desenho tem 24px (o
 * chevron de ~6×12px do ícone), e a área de toque de 44×44px vem de um
 * `::after` que cresce 10px para cima e para baixo, sem aumentar o desenho.
 * Na largura, as duas áreas ficam lado a lado, sem uma cobrir a outra, e a
 * da próxima termina a 16px da borda do conteúdo: até 1199px, é a margem da
 * página, e nada passa da tela (sem rolagem lateral).
 */
const CLASSE_SETA =
  'relative flex size-6 cursor-pointer items-center justify-center rounded-sm outline-none after:absolute after:-inset-y-2.5 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-disabled:cursor-default'

/**
 * Foco num botão de dentro de um card (o acordeão do card de deficiência,
 * DEV-942): o navegador rola o `.swiper` (overflow hidden) para mostrar o
 * botão, o que desalinha a faixa do `translate` do Swiper e as setas. Desfaz
 * essa rolagem e, quando o foco vem do teclado (`:focus-visible`) e o card
 * não está inteiro na vista, leva a faixa até ele, pelo Swiper. O clique do
 * mouse não move a faixa.
 */
function mostraCardFocado(swiper: SwiperType | null, alvo: EventTarget) {
  if (!swiper?.el || !(alvo instanceof HTMLElement)) return
  const slide = alvo.closest<HTMLElement>('.swiper-slide')
  if (!slide) return
  swiper.el.scrollLeft = 0
  if (!alvo.matches(':focus-visible')) return
  const indice = swiper.slides.indexOf(slide)
  const faixa = swiper.el.getBoundingClientRect()
  const card = slide.getBoundingClientRect()
  if (indice >= 0 && (card.left < faixa.left || card.right > faixa.right))
    swiper.slideTo(indice)
}

interface Bordas {
  inicio: boolean
  fim: boolean
}

interface AntesDeIrCarrosselProps {
  conteudo?: SapucaiAntesDeIrConteudo
  cabecalho?: SapucaiEtapaCabecalho
}

/**
 * Título, texto de apoio e carrossel dos 6 cards da etapa "Antes de ir"
 * (PREF-781, Figma 167:2). A faixa é o `SwiperWrapper` do ui kit; as setas
 * seguem o padrão "Mais recentes" de Trabalho/vagas (DEV-922), e não as setas
 * laterais do wrapper.
 *
 * - Cabeçalho: título 20/24 Medium e apoio, 8px entre eles, 24px abaixo do
 *   hero. A partir de 768px (`md`), as setas ficam na linha do título, à
 *   direita, e o apoio tem 14/20. Abaixo disso, ficam na linha do apoio, que
 *   cai para 12/16 e ocupa 2 linhas; o título mantém a largura toda.
 * - Setas ‹ ›: só o chevron, sem círculo, fundo nem borda; 24px entre elas
 *   (centro a centro), encostadas na borda direita do conteúdo. Ativa em
 *   `text-foreground`, desabilitada em `text-muted-foreground`, com
 *   `aria-disabled` e ainda focável. Cada clique rola um card, na transição do
 *   Swiper; arrastar continua valendo e as setas acompanham. Se todos os cards
 *   cabem na tela, as duas somem.
 * - A faixa fica na largura do hero: 16px de margem até 1199px e os 896px do
 *   layout a partir de 1200px. Os cards têm 300px (`slidesPerView="auto"`) e
 *   são cortados nessa borda, como no Figma.
 * - Sem pontos nem contador visíveis (DEV-908): o card ativo é anunciado só ao
 *   leitor de tela, numa região `aria-live` invisível.
 * - Movimento reduzido (PREF-782): com `prefers-reduced-motion`, a troca de
 *   card é instantânea (`speed` 0), sem a animação de deslize.
 * - Altura (Homologação 3, Figma 267:2, DEV-942): todos os cards têm a mesma
 *   altura, a do mais alto, e no mínimo 330px (a do card "Se você tem
 *   deficiência" recolhido), com o conteúdo no topo. Quando um grupo do
 *   acordeão abre, o card cresce e os outros e a faixa crescem junto.
 */
export function AntesDeIrCarrossel({
  conteudo = SAPUCAI_ANTES_DE_IR,
  cabecalho = SAPUCAI_ANTES_DE_IR_CABECALHO,
}: AntesDeIrCarrosselProps) {
  const { cards, rotuloCarrossel } = conteudo
  const total = cards.length
  const swiperRef = useRef<SwiperType | null>(null)
  const [ativo, setAtivo] = useState(0)
  const movimentoReduzido = usePrefereMovimentoReduzido()
  const [bordas, setBordas] = useState<Bordas>({ inicio: true, fim: false })

  const sincronizarBordas = (swiper: SwiperType) =>
    setBordas(atual =>
      atual.inicio === swiper.isBeginning && atual.fim === swiper.isEnd
        ? atual
        : { inicio: swiper.isBeginning, fim: swiper.isEnd }
    )

  const mostraSetas = total > 0 && !(bordas.inicio && bordas.fim)
  const indiceAtivo = Math.min(ativo, Math.max(total - 1, 0))

  return (
    <>
      <section
        aria-labelledby={ID_TITULO}
        className="grid grid-cols-[1fr_auto] items-center gap-2 px-4 pt-6 min-[1200px]:px-0"
      >
        <h2
          id={ID_TITULO}
          className="col-span-2 text-xl leading-6 font-medium text-foreground md:col-span-1"
        >
          {cabecalho.titulo}
        </h2>
        <p
          className={cn(
            'row-start-2 text-xs leading-4 text-foreground-light md:col-span-2 md:text-sm md:leading-5',
            mostraSetas ? 'col-start-1' : 'col-span-2'
          )}
        >
          {cabecalho.apoio}
        </p>
        {mostraSetas && (
          // O `-mr-2` encosta o traço do chevron (9px para dentro da caixa de
          // 24px do ícone) na borda do conteúdo.
          <div className="col-start-2 row-start-2 -mr-2 flex md:row-start-1">
            <SetaDoCarrossel
              direcao="anterior"
              desabilitada={bordas.inicio}
              onClick={() => swiperRef.current?.slidePrev()}
            />
            <SetaDoCarrossel
              direcao="proximo"
              desabilitada={bordas.fim}
              onClick={() => swiperRef.current?.slideNext()}
            />
          </div>
        )}
      </section>
      {total > 0 && (
        <section
          id={ID_CARROSSEL}
          aria-roledescription="carrossel"
          aria-label={rotuloCarrossel}
          className="px-4 pt-4 min-[1200px]:px-0"
          onFocus={(evento: FocusEvent<HTMLElement>) => {
            const { target } = evento
            // Depois da rolagem que o navegador faz ao focar.
            requestAnimationFrame(() =>
              mostraCardFocado(swiperRef.current, target)
            )
          }}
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
            onSlideChange={swiper => setAtivo(swiper.activeIndex)}
            // Com `slidesPerView="auto"`, o Swiper mede a largura do slide,
            // que o CSS dele fixa em 100%; `w-auto` deixa o card de 300px
            // ditar a largura. `h-auto` tira a altura de 100% do slide: a
            // faixa (flex) estica todos até o mais alto, e os cards
            // acompanham quando um grupo do acordeão abre (DEV-942). O `!` é
            // necessário: o CSS do Swiper não usa cascade layer e vence os
            // utilitários do Tailwind (em `@layer utilities`).
            className="[&_.swiper-slide]:h-auto! [&_.swiper-slide]:w-auto!"
          >
            {cards.map((card, index) => (
              <div
                key={card.id}
                role="group"
                aria-roledescription="card"
                aria-label={`${index + 1} de ${total}: ${card.titulo}`}
                data-card={card.id}
                data-ativo={index === indiceAtivo ? 'true' : undefined}
                className="flex h-full min-h-82.5 w-75 flex-col justify-start gap-3 rounded-2xl bg-card p-4"
              >
                <AntesDeIrCard card={card} />
              </div>
            ))}
          </SwiperWrapper>
          <p aria-live="polite" aria-atomic="true" className="sr-only">
            {indiceAtivo + 1} de {total}: {cards[indiceAtivo].titulo}
          </p>
        </section>
      )}
    </>
  )
}

interface SetaDoCarrosselProps {
  direcao: 'anterior' | 'proximo'
  desabilitada: boolean
  onClick: () => void
}

function SetaDoCarrossel({
  direcao,
  desabilitada,
  onClick,
}: SetaDoCarrosselProps) {
  const Icone = direcao === 'anterior' ? ChevronLeftIcon : ChevronRightIcon
  return (
    <button
      type="button"
      aria-label={direcao === 'anterior' ? 'Card anterior' : 'Próximo card'}
      aria-controls={ID_CARROSSEL}
      aria-disabled={desabilitada}
      onClick={() => {
        if (!desabilitada) onClick()
      }}
      className={cn(
        CLASSE_SETA,
        direcao === 'anterior'
          ? // 32px à esquerda e 12px para dentro: 32 + 24 - 12 = 44px.
            'after:-left-8 after:right-3'
          : // 12px à esquerda e 8px à direita: 12 + 24 + 8 = 44px; com o
            // `-mr-2` do par, a área acaba 16px depois da borda do conteúdo.
            'after:-left-3 after:-right-2'
      )}
    >
      <Icone
        aria-hidden="true"
        className={cn(
          'size-6',
          desabilitada ? 'text-muted-foreground' : 'text-foreground'
        )}
      />
    </button>
  )
}
