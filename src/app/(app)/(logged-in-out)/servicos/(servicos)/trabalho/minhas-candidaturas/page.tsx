import { redirect } from 'next/navigation'
import { MinhasCandidaturasPageClient } from '@/app/components/empregos/minhas-candidaturas-page-client'
import { buildAuthUrl } from '@/constants/url'
import { getUserInfoFromToken } from '@/lib/user-info'

export default async function MinhasCandidaturasPage() {
  const userAuthInfo = await getUserInfoFromToken()

  if (!userAuthInfo.cpf) {
    return redirect(buildAuthUrl('/servicos/trabalho/minhas-candidaturas'))
  }

  return <MinhasCandidaturasPageClient />
}
