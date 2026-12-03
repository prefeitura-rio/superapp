import Image from 'next/image'
import { SearchIcon20 } from '@/assets/icons/search-icon'
import {
  type RotaSetorMetro,
  SAPUCAI_COMO_CHEGAR_METRO,
} from '@/constants/sapucai-como-chegar'
import { MAPAS_METRO_SAPUCAI } from '@/constants/sapucai-mapas-metro'

const { meninaCadeiraDeRodas, iconeMetro } = MAPAS_METRO_SAPUCAI.legenda

interface MapaRotaSetorProps {
  rota: RotaSetorMetro
}

/**
 * Mapa da rota a pé até o setor e a legenda dele (Handoff 6, Figma 206:7 e
 * 206:124). No mobile, fica 16px abaixo da frase da rota (os 12px do card mais
 * 4px). O mapa ocupa a largura do bloco na proporção do arquivo, com
 * fundo cinza enquanto carrega, e é todo link para o mapa ampliado; o botão
 * "Ampliar mapa" fica no canto inferior direito (8px no mobile, 12px a partir
 * de 768px). A legenda, numa caixa branca 16px abaixo do mapa, tem a menina em
 * cadeira de rodas, o selo do metrô e o traço da rota, de 28px.
 */
export function MapaRotaSetor({ rota }: MapaRotaSetorProps) {
  const { ampliarMapa, rotuloLegenda } = SAPUCAI_COMO_CHEGAR_METRO

  return (
    <div className="mt-1 flex flex-col gap-4 md:mt-0" data-mapa-rota>
      <div className="relative w-full bg-sapucai-mapa">
        <a
          href={rota.hrefAmpliado}
          aria-label={rota.rotuloLinkMapa}
          className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sapucai-foco"
        >
          <Image
            src={rota.mapa.src}
            alt={rota.alt}
            width={rota.mapa.largura}
            height={rota.mapa.altura}
            sizes="(min-width: 1200px) 504px, (min-width: 768px) 60vw, 100vw"
            className="block h-auto w-full"
          />
        </a>
        <a
          href={rota.hrefAmpliado}
          className="absolute right-2 bottom-2 inline-flex h-11 items-center gap-1.5 rounded-full bg-sapucai-titulo px-4 text-sm font-medium text-sapucai-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sapucai-foco md:right-3 md:bottom-3"
        >
          <SearchIcon20 aria-hidden="true" className="size-4 shrink-0" />
          {ampliarMapa}
        </a>
      </div>
      <ul
        aria-label={rotuloLegenda}
        className="flex flex-col gap-2.5 rounded-xl bg-white px-3.5 py-3 text-[13px] leading-4.5 text-sapucai-texto"
      >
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
          {rota.legenda.acessivel}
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
          {rota.legenda.estacao}
        </li>
        <li className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex w-7 shrink-0 items-center justify-center"
          >
            <span className="h-2 w-7 rounded-sm bg-sapucai-rota" />
          </span>
          {rota.legenda.rota}
        </li>
      </ul>
    </div>
  )
}
