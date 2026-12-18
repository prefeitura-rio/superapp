'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { AllVagas } from './all-vagas'
import { AreaCandidato } from './area-candidato/area-candidato'
import { RecentlyAddedVagas } from './recently-added-vagas'
import { useVagasRecomendadas } from './use-vagas-recomendadas'
import type { VagaCardData } from './vaga-card'
import { VagasParaVoce } from './vagas-para-voce'

/** As faixas de destaque só aparecem na primeira página da listagem. */
function useIsFirstPage() {
  const searchParams = useSearchParams()
  const pageParam = Number.parseInt(searchParams.get('page') ?? '1', 10)
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1
  return page === 1
}

function DestaquesOnFirstPage({
  recentVagas,
}: {
  recentVagas: VagaCardData[]
}) {
  const vagasParaVoce = useVagasRecomendadas()
  if (!useIsFirstPage()) return null

  return (
    <>
      <RecentlyAddedVagas vagas={recentVagas} />
      <VagasParaVoce vagas={vagasParaVoce} />
    </>
  )
}

interface EmpregosPageClientProps {
  recentVagas: VagaCardData[]
}

/**
 * As recomendadas ("Vagas com o seu perfil") não vêm por prop: são buscadas no
 * navegador, porque o HTML desta página pode sair do cache público do CDN.
 */
export function EmpregosPageClient({ recentVagas }: EmpregosPageClientProps) {
  return (
    <>
      <h1 className="sr-only">Trabalho</h1>
      <div className="px-4 pb-4">
        <AreaCandidato />
      </div>
      <Suspense fallback={null}>
        <DestaquesOnFirstPage recentVagas={recentVagas} />
      </Suspense>
      <Suspense fallback={null}>
        <AllVagas />
      </Suspense>
    </>
  )
}
