import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import { EtapaCard } from './components/etapa-card'

/**
 * Página inicial do Sapucaí Acessível. O hero (título e frase) vem do layout
 * compartilhado; esta página mostra o título das etapas, o texto de apoio e os
 * 4 cards, em grade 2×2 até 1199px e em uma linha a partir de 1200px (handoff
 * do Figma: 24px abaixo do hero, 8px entre o título e o apoio, 16px até os
 * cards e entre as linhas, 8px entre os cards da linha). Como o hero, a seção
 * perde o recuo lateral de 16px a partir de 1200px e ocupa os 896px do layout
 * (cards de 218px).
 */
export default function SapucaiAcessivelPage() {
  return (
    <section
      aria-labelledby="sapucai-acessivel-etapas"
      className="flex flex-col gap-4 px-4 pt-6 min-[1200px]:px-0"
    >
      <div className="flex flex-col gap-2">
        <h2
          id="sapucai-acessivel-etapas"
          className="text-xl leading-6 font-medium text-foreground"
        >
          {SAPUCAI_ACESSIVEL.tituloEtapas}
        </h2>
        <p className="text-sm leading-5 text-foreground-light">
          {SAPUCAI_ACESSIVEL.apoioEtapas}
        </p>
      </div>
      <ul className="grid auto-rows-fr grid-cols-2 gap-x-2 gap-y-4 min-[1200px]:grid-cols-4">
        {SAPUCAI_ACESSIVEL.etapas.map(etapa => (
          <li key={etapa.id} className="h-full">
            <EtapaCard
              etapa={etapa}
              rotuloEmBreve={SAPUCAI_ACESSIVEL.rotuloEmBreve}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
