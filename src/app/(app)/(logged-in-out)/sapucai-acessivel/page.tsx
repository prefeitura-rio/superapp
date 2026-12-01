import { SAPUCAI_ACESSIVEL } from '@/constants/sapucai-acessivel'
import { EtapaCard } from './components/etapa-card'

/**
 * Página inicial do Sapucaí Acessível. O hero (título e frase) vem do layout
 * compartilhado; esta página mostra os 4 cards das etapas, em grade 2×2 até
 * 1199px e em uma linha a partir de 1200px.
 */
export default function SapucaiAcessivelPage() {
  return (
    <section aria-label="Etapas" className="px-4">
      <ul className="grid auto-rows-fr grid-cols-2 gap-3 min-[1200px]:grid-cols-4">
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
