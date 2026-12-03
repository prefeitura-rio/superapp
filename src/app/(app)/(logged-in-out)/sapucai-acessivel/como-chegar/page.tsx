import type { Metadata } from 'next'
import { SAPUCAI_COMO_CHEGAR_CABECALHO } from '@/constants/sapucai-acessivel'
import {
  SAPUCAI_COMO_CHEGAR_METRO,
  SETORES_SAPUCAI_METRO,
} from '@/constants/sapucai-como-chegar'
import { EtapaNavegacao } from '../components/etapa-navegacao'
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
 * e 14/20, 8px entre eles), os chips "Como você vai?" (Metrô e Trem) e "De
 * metrô: qual é o seu setor?" com os cards dos setores PAR e ÍMPAR, 20px entre
 * os blocos. Os cards ficam empilhados no mobile e lado a lado, com a mesma
 * altura, a partir de 768px (`md`). Depois deles, "Acessibilidade nas estações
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
        aria-labelledby="sapucai-como-chegar-titulo"
        className="flex flex-col gap-5 px-4 pt-6 min-[1200px]:px-0"
      >
        <div className="flex flex-col gap-2">
          <h2
            id="sapucai-como-chegar-titulo"
            className="text-xl leading-6 font-medium text-foreground"
          >
            {SAPUCAI_COMO_CHEGAR_CABECALHO.titulo}
          </h2>
          <p className="text-sm leading-5 text-foreground-light">
            {SAPUCAI_COMO_CHEGAR_CABECALHO.apoio}
          </p>
        </div>
        <TransporteChips />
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
          <ul className="flex flex-col gap-3 md:flex-row">
            {SETORES_SAPUCAI_METRO.map(setor => (
              <li key={setor.id} className="md:flex-1">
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
