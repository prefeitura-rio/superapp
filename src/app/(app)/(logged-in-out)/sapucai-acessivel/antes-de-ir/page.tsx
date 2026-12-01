import type { Metadata } from 'next'
import { SAPUCAI_ANTES_DE_IR_CABECALHO } from '@/constants/sapucai-acessivel'
import { EtapaChips } from '../components/etapa-chips'
import { AntesDeIrCarrossel } from './components/antes-de-ir-carrossel'

export const metadata: Metadata = {
  title: SAPUCAI_ANTES_DE_IR_CABECALHO.tituloPagina,
}

/**
 * Etapa "Antes de ir" do Sapucaí Acessível (Figma 167:2). O hero, com a
 * ilustração oficial, vem do layout compartilhado; esta página mostra os chips
 * das etapas, com "Antes de ir" ativo, e o título e o texto de apoio da etapa
 * (20/24 Medium e 14/20, 8px entre eles, 24px abaixo do bloco anterior). Como
 * o hero, perde o recuo lateral de 16px a partir de 1200px e ocupa os 896px
 * do layout. Abaixo, o carrossel com os 6 cards da etapa (PREF-781).
 */
export default function SapucaiAntesDeIrPage() {
  return (
    <>
      <EtapaChips etapaAtual="antes-de-ir" />
      <section
        aria-labelledby="sapucai-antes-de-ir-titulo"
        className="flex flex-col gap-2 px-4 pt-6 min-[1200px]:px-0"
      >
        <h2
          id="sapucai-antes-de-ir-titulo"
          className="text-xl leading-6 font-medium text-foreground"
        >
          {SAPUCAI_ANTES_DE_IR_CABECALHO.titulo}
        </h2>
        <p className="text-sm leading-5 text-foreground-light">
          {SAPUCAI_ANTES_DE_IR_CABECALHO.apoio}
        </p>
      </section>
      <AntesDeIrCarrossel />
    </>
  )
}
