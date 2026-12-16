import { redirect } from 'next/navigation'
import { calculateAge } from '@/lib/calculate-age'
import { getDalCitizenCpf } from '@/lib/dal'
import { getUserInfoFromToken } from '@/lib/user-info'
import { InvitePage } from './invite-page'

interface PageProps {
  params: Promise<{ conductorId: string }>
  searchParams: Promise<{
    vehicleId?: string
    inviter?: string
    underage?: string
  }>
}

export default async function Page({ params, searchParams }: PageProps) {
  const { conductorId } = await params
  const { vehicleId, inviter, underage } = await searchParams

  if (!vehicleId) {
    redirect('/carteira?mobilidade=true')
  }

  // DELETAR antes do merge
  let isUnderage = underage === '1'

  if (!isUnderage)
    try {
      const userAuth = await getUserInfoFromToken()
      if (userAuth.cpf) {
        const citizenRes = await getDalCitizenCpf(userAuth.cpf)
        if (citizenRes.status === 200 && citizenRes.data?.nascimento?.data) {
          const age = calculateAge(citizenRes.data.nascimento.data)
          if (age !== null && age < 16) {
            isUnderage = true
          }
        }
      }
    } catch {
      // falha silenciosa — se não conseguir checar, deixa o client tentar normalmente
    }

  return (
    <InvitePage
      conductorId={conductorId}
      vehicleId={vehicleId}
      inviterDisplayName={inviter ?? 'alguém'}
      isUnderage={isUnderage}
    />
  )
}
