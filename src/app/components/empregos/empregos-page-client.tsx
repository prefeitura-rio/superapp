'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { AllVagas } from './all-vagas'
import { AreaCandidato } from './area-candidato/area-candidato'
import { RecentlyAddedVagas } from './recently-added-vagas'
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
  vagasParaVoce,
  recentVagas,
}: {
  vagasParaVoce: VagaCardData[]
  recentVagas: VagaCardData[]
}) {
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
  /** Recomendadas ao cidadão logado; vazio esconde a seção "Vagas com o seu perfil". */
  vagasParaVoce?: VagaCardData[]
}

export function EmpregosPageClient({
  recentVagas,
  vagasParaVoce = [],
}: EmpregosPageClientProps) {
  return (
    <>
      <h1 className="sr-only">Trabalho</h1>
      <div className="px-4 pb-4">
        <AreaCandidato />
      </div>
      <Suspense fallback={null}>
        <DestaquesOnFirstPage
          vagasParaVoce={vagasParaVoce}
          recentVagas={recentVagas}
        />
      </Suspense>
      <Suspense fallback={null}>
        <AllVagas />
      </Suspense>
    </>
  )
}
