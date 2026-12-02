'use client'

import { useState, useSyncExternalStore } from 'react'
import { SwiperWrapper } from '@/components/ui/custom/swiper-wrapper'
import {
  SAPUCAI_ANTES_DE_IR,
  type SapucaiAntesDeIrConteudo,
} from '@/constants/sapucai-antes-de-ir'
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

interface AntesDeIrCarrosselProps {
  conteudo?: SapucaiAntesDeIrConteudo
}

/**
 * Carrossel dos 6 cards da etapa "Antes de ir" (PREF-781, Figma 167:2), no
 * padrão do ui kit: o `SwiperWrapper` do carrossel de categorias da home.
 *
 * - Fica na largura do hero: 16px de margem até 1199px e os 896px do layout a
 *   partir de 1200px. Os cards têm 300px (`slidesPerView="auto"`) e são
 *   cortados nessa borda, como no Figma: em 360px, 1 card e a borda do
 *   próximo; em 768px, 2 e um pedaço do terceiro; em 1200px, 3, o último
 *   cortado.
 * - Setas ‹ › do `SwiperWrapper`: só o ícone de 28px, sem círculo, 28px para
 *   fora do container e a 40% da altura; cinza e desabilitada no início e no
 *   fim, "Slide anterior" e "Próximo slide". Toque e arraste são do Swiper.
 * - Sem pontos nem contador visíveis (DEV-908): a paginação do
 *   `SwiperWrapper` fica desligada, e o card ativo é anunciado só ao leitor de
 *   tela, numa região `aria-live` invisível.
 * - Cada card tem a própria altura (o `.swiper-slide` não estica).
 * - Acessibilidade (PREF-782): as setas têm alvo de 44px (o ícone segue com
 *   28px) e, com `prefers-reduced-motion`, a troca de card é instantânea
 *   (`speed` 0), sem a animação de deslize.
 */
export function AntesDeIrCarrossel({
  conteudo = SAPUCAI_ANTES_DE_IR,
}: AntesDeIrCarrosselProps) {
  const { cards, rotuloCarrossel } = conteudo
  const total = cards.length
  const [ativo, setAtivo] = useState(0)
  const movimentoReduzido = usePrefereMovimentoReduzido()

  if (total === 0) return null

  const indiceAtivo = Math.min(ativo, total - 1)

  return (
    // As setas ficam fora do swiper, sobre a margem de 16px: até 1199px a
    // margem é menor que elas, e o `overflow-x-clip` evita a rolagem lateral
    // da página. A partir de 1200px sobram 152px de cada lado.
    // O ícone da seta pede 28px (`h-7 w-7`), mas o `Button` do ui kit fixa
    // 16px em todo svg sem classe `size-*`; o `size-7!` devolve os 28px. O
    // botão do `SwiperWrapper` tem 40px; o `size-11!` dá o alvo de 44px.
    <section
      aria-roledescription="carrossel"
      aria-label={rotuloCarrossel}
      className="overflow-x-clip px-4 pt-4 min-[1200px]:overflow-x-visible min-[1200px]:px-0 [&_.swiper~button]:size-11! [&_.swiper~button_svg]:size-7!"
    >
      <SwiperWrapper
        slidesPerView="auto"
        spaceBetween={ESPACO_ENTRE_CARDS}
        showArrows
        showPagination={false}
        speed={movimentoReduzido ? 0 : undefined}
        onSlideChange={swiper => setAtivo(swiper.activeIndex)}
        // Com `slidesPerView="auto"`, o Swiper mede a largura do slide, que o
        // CSS dele fixa em 100%; `w-auto` deixa o card de 300px ditar a
        // largura. O `!` é necessário: o CSS do Swiper não usa cascade layer e
        // vence os utilitários do Tailwind (em `@layer utilities`).
        className="[&_.swiper-slide]:w-auto!"
      >
        {cards.map((card, index) => (
          <div
            key={card.id}
            role="group"
            aria-roledescription="card"
            aria-label={`${index + 1} de ${total}: ${card.titulo}`}
            data-card={card.id}
            data-ativo={index === indiceAtivo ? 'true' : undefined}
            className="flex w-75 flex-col gap-3 rounded-2xl bg-card p-4"
          >
            <AntesDeIrCard card={card} />
          </div>
        ))}
      </SwiperWrapper>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {indiceAtivo + 1} de {total}: {cards[indiceAtivo].titulo}
      </p>
    </section>
  )
}
