import type { Metadata } from 'next'
import { SAPUCAI_COMO_CHEGAR_CABECALHO } from '@/constants/sapucai-acessivel'
import {
  SAPUCAI_COMO_CHEGAR_METRO,
  SETORES_SAPUCAI_METRO,
} from '@/constants/sapucai-como-chegar'
import { EtapaNavegacao } from '../components/etapa-navegacao'
import {
  COMO_CHEGAR_TITULO_ID,
  ComoChegarCabecalho,
} from './components/como-chegar-cabecalho'
import { EstacoesAcessibilidade } from './components/estacoes-acessibilidade'
import { SetorCard } from './components/setor-card'
import { TransporteChips } from './components/transporte-chips'

export const metadata: Metadata = {
  title: SAPUCAI_COMO_CHEGAR_CABECALHO.tituloPagina,
}

/**
 * Etapa "Como chegar" do Sapucaí Acessível, aba Metrô (Figma 167:1020). O
 * hero, com a ilustração oficial, vem do layout compartilhado; esta página
 * mostra, 24px abaixo dele, o título e o texto de apoio da etapa (20/24 Medium
 * e 14/20, 8px entre eles), os chips "Como você vai?" (Metrô, a página atual,
 * e Trem, que leva à aba Trem em `como-chegar/trem`) e "De metrô: qual é o seu
 * setor?" com os cards dos setores PAR e ÍMPAR, 20px entre os blocos. Os cards
 * ficam empilhados em todas as larguras: a partir de 768px cada card usa a
 * largura toda em duas colunas, com o mapa da rota à direita (Handoff 6,
 * DEV-965 e DEV-968). Depois deles, "Acessibilidade nas estações
 * do metrô": o seletor das 41 estações e os 3 cards de recursos (DEV-897).
 * Como o hero, a seção perde o recuo lateral de 16px a partir de 1200px e
 * ocupa os 896px do layout. No fim, logo depois da fonte do MetrôRio,
 * "Anterior" (Antes de ir) e "Próxima" (Na Sapucaí), que não navega enquanto
 * a etapa não tem página (Figma 167:1497, DEV-898).
 *
 * A flag `FEATURE_SAPUCAI_ACESSIVEL` (404 quando desligada) e a rota pública
 * valem para todo `/sapucai-acessivel/*` em `src/middleware.ts`.
 */
export default function SapucaiComoChegarPage() {
  const { tituloSetores, apoioSetores } = SAPUCAI_COMO_CHEGAR_METRO

  return (
    <>
      <section
        aria-labelledby={COMO_CHEGAR_TITULO_ID}
        className="flex flex-col gap-5 px-4 pt-6 min-[1200px]:px-0"
      >
        <ComoChegarCabecalho />
        <TransporteChips ativo="metro" />
        <section
          aria-labelledby="sapucai-como-chegar-setores"
          className="flex flex-col gap-2"
        >
          <h3
            id="sapucai-como-chegar-setores"
            className="text-base leading-6 font-medium text-foreground"
          >
            {tituloSetores}
          </h3>
          <p className="text-sm leading-5 text-foreground">{apoioSetores}</p>
          <ul className="flex flex-col gap-3">
            {SETORES_SAPUCAI_METRO.map(setor => (
              <li key={setor.id}>
                <SetorCard setor={setor} />
              </li>
            ))}
          </ul>
        </section>
        <EstacoesAcessibilidade />
      </section>
      <EtapaNavegacao etapaAtual="como-chegar" />
    </>
  )
}
