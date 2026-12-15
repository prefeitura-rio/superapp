'use client'

import type { VagaCardData } from './vaga-card'
import { VagasCarrossel } from './vagas-carrossel'

interface VagasParaVoceProps {
  vagas: VagaCardData[]
}

/**
 * "Vagas com o seu perfil": vagas recomendadas pela compatibilidade com as habilidades e competências do
 * currículo (só para quem está logado). Sem vagas — deslogado, currículo sem
 * habilidades, nenhuma vaga compatível ou API fora do ar — a seção some.
 */
export function VagasParaVoce({ vagas }: VagasParaVoceProps) {
  return (
    <VagasCarrossel
      titulo="Vagas com o seu perfil"
      vagas={vagas}
      variante="perfil"
    />
  )
}
