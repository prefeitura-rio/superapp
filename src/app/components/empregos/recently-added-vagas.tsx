'use client'

import type { VagaCardData } from './vaga-card'
import { VagasCarrossel } from './vagas-carrossel'

interface RecentlyAddedVagasProps {
  vagas: VagaCardData[]
}

export function RecentlyAddedVagas({ vagas }: RecentlyAddedVagasProps) {
  return <VagasCarrossel titulo="Mais recentes" vagas={vagas.slice(0, 4)} />
}
