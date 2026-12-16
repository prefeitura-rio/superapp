import { redirect } from 'next/navigation'
import { InvitePage } from './invite-page'

interface PageProps {
  params: Promise<{ conductorId: string }>
  searchParams: Promise<{ vehicleId?: string; inviter?: string }>
}

export default async function Page({ params, searchParams }: PageProps) {
  const { conductorId } = await params
  const { vehicleId, inviter } = await searchParams

  if (!vehicleId) {
    redirect('/carteira?mobilidade=true')
  }

  return (
    <InvitePage
      conductorId={conductorId}
      vehicleId={vehicleId}
      inviterDisplayName={inviter ?? 'alguém'}
    />
  )
}
