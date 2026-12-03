import type { Metadata } from 'next'
import {
  SAPUCAI_COMO_CHEGAR_TREM,
  SETOR_IMPAR_SAPUCAI_TREM,
} from '@/constants/sapucai-como-chegar'
import { EtapaNavegacao } from '../../components/etapa-navegacao'
import {
  COMO_CHEGAR_TITULO_ID,
  ComoChegarCabecalho,
} from '../components/como-chegar-cabecalho'
import { EstacoesTremElevador } from '../components/estacoes-trem-elevador'
import { SetorCard } from '../components/setor-card'
import { TransporteChips } from '../components/transporte-chips'

export const metadata: Metadata = {
  title: SAPUCAI_COMO_CHEGAR_TREM.tituloPagina,
}

const SETORES_TITULO_ID = 'sapucai-como-chegar-trem-setores'

/**
 * Etapa "Como chegar" do Sapucaí Acessível, aba Trem (Handoff 5, Figma
 * 167:2367, PREF-822). Mesma estrutura da aba Metrô, sob o mesmo hero: o
 * título e o texto de apoio da etapa, os chips "Como você vai?" com o Trem
 * selecionado (o Metrô volta à aba Metrô) e "De trem: qual é o seu setor?"
 * com um único card, o do setor ÍMPAR: o trem leva à Central do Brasil, que
 * atende os setores ímpares, e os pares não aparecem. Depois, as estações de
 * trem com elevador e a nota da fonte (PREF-823). Sem mapa e sem espaço
 * reservado para ele (PREF-807). No fim, a mesma navegação da aba Metrô:
 * "Anterior" (Antes de ir) e "Próxima" (Na Sapucaí), que não navega enquanto a
 * etapa não tem página (Figma 167:2518, PREF-824).
 *
 * A flag `FEATURE_SAPUCAI_ACESSIVEL` (404 quando desligada) e a rota pública
 * valem para todo `/sapucai-acessivel/*` em `src/middleware.ts`.
 */
export default function SapucaiComoChegarTremPage() {
  const { tituloSetores, apoioSetores } = SAPUCAI_COMO_CHEGAR_TREM

  return (
    <>
      <section
        aria-labelledby={COMO_CHEGAR_TITULO_ID}
        className="flex flex-col gap-5 px-4 pt-6 min-[1200px]:px-0"
      >
        <ComoChegarCabecalho />
        <TransporteChips ativo="trem" />
        <section
          aria-labelledby={SETORES_TITULO_ID}
          className="flex flex-col gap-2"
        >
          <h3
            id={SETORES_TITULO_ID}
            className="text-base leading-6 font-medium text-foreground"
          >
            {tituloSetores}
          </h3>
          <p className="text-sm leading-5 text-foreground">{apoioSetores}</p>
          <SetorCard setor={SETOR_IMPAR_SAPUCAI_TREM} />
        </section>
        <EstacoesTremElevador />
      </section>
      <EtapaNavegacao etapaAtual="como-chegar" />
    </>
  )
}
