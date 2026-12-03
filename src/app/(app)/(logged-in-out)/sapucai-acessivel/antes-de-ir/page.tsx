import type { Metadata } from 'next'
import { SAPUCAI_ANTES_DE_IR_CABECALHO } from '@/constants/sapucai-acessivel'
import { EtapaNavegacao } from '../components/etapa-navegacao'
import { AntesDeIrCarrossel } from './components/antes-de-ir-carrossel'

export const metadata: Metadata = {
  title: SAPUCAI_ANTES_DE_IR_CABECALHO.tituloPagina,
}

/**
 * Etapa "Antes de ir" do Sapucaí Acessível (Figma 167:2). O hero, com a
 * ilustração oficial, vem do layout compartilhado; esta página mostra, logo
 * abaixo dele, o título e o texto de apoio da etapa (20/24 Medium e 14/20, 8px
 * entre eles, 24px abaixo do hero) e o carrossel com os 6 cards da etapa
 * (PREF-781). Como o hero, perde o recuo lateral de 16px a partir de 1200px e
 * ocupa os 896px do layout. O título e o apoio são do `AntesDeIrCarrossel`,
 * porque as setas do carrossel ficam na linha deles (DEV-922). No fim,
 * "Anterior" (Página Inicial) e "Próxima" (Como chegar), link para a etapa
 * desde que ela foi ao ar, sempre em azul-marinho (PREF-782, DEV-898,
 * DEV-941).
 *
 * Sem os chips das etapas (`EtapaChips`): o handoff do Figma não os tem nesta
 * página (DEV-909); a navegação entre etapas é pelos cards da página inicial.
 */
export default function SapucaiAntesDeIrPage() {
  return (
    <>
      <AntesDeIrCarrossel cabecalho={SAPUCAI_ANTES_DE_IR_CABECALHO} />
      <EtapaNavegacao etapaAtual="antes-de-ir" />
    </>
  )
}
