import Image from 'next/image'
import type { LegendaRotaSetorMetro } from '@/constants/sapucai-como-chegar'
import { MAPAS_METRO_SAPUCAI } from '@/constants/sapucai-mapas-metro'

const { meninaCadeiraDeRodas, iconeMetro } = MAPAS_METRO_SAPUCAI.legenda

interface ItensLegendaMapaProps {
  legenda: LegendaRotaSetorMetro
}

/**
 * Os três itens da legenda do mapa da rota, com ícones de 28px e 12px até o
 * texto: a menina em cadeira de rodas num círculo de borda #0b6cb8, o selo do
 * metrô e o traço roxo da rota. A mesma legenda do card (DEV-965) e do mapa
 * ampliado (DEV-966); quem usa põe a lista em volta.
 */
export function ItensLegendaMapa({ legenda }: ItensLegendaMapaProps) {
  return (
    <>
      <li className="flex items-center gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-sapucai-foco bg-white">
          <Image
            src={meninaCadeiraDeRodas.src}
            alt=""
            width={meninaCadeiraDeRodas.largura}
            height={meninaCadeiraDeRodas.altura}
            sizes="28px"
            className="h-full w-auto object-contain"
          />
        </span>
        {legenda.acessivel}
      </li>
      <li className="flex items-center gap-3">
        <Image
          src={iconeMetro.src}
          alt=""
          width={iconeMetro.largura}
          height={iconeMetro.altura}
          sizes="28px"
          className="size-7 shrink-0"
        />
        {legenda.estacao}
      </li>
      <li className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex w-7 shrink-0 items-center justify-center"
        >
          <span className="h-2 w-7 rounded-sm bg-sapucai-rota" />
        </span>
        {legenda.rota}
      </li>
    </>
  )
}
