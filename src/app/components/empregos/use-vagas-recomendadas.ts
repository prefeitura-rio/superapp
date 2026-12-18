'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuthHeader } from '@/providers/auth-header-provider'
import type { VagaCardData } from './vaga-card'

export const VAGAS_RECOMENDADAS_KEY = ['vagas-recomendadas'] as const

export async function fetchVagasRecomendadas(): Promise<VagaCardData[]> {
  const res = await fetch('/api/user/empregos/vagas-recomendadas', {
    cache: 'no-store',
  })
  if (!res.ok) return []
  const body = (await res.json()) as { vagas?: unknown }
  return Array.isArray(body.vagas) ? (body.vagas as VagaCardData[]) : []
}

/**
 * Vagas da seção "Vagas com o seu perfil", buscadas no navegador para quem
 * está logado. O HTML de `/servicos/trabalho` pode vir do cache público do
 * CDN (o mesmo de quem não fez login), então a seção não pode depender dele.
 * Sem login, ou enquanto carrega, a lista é vazia e a seção fica escondida.
 */
export function useVagasRecomendadas(): VagaCardData[] {
  const { data: auth } = useAuthHeader()
  const logado = auth.isLoggedIn

  const { data } = useQuery({
    queryKey: VAGAS_RECOMENDADAS_KEY,
    queryFn: fetchVagasRecomendadas,
    enabled: logado,
    staleTime: 60 * 1000,
  })

  return logado ? (data ?? []) : []
}
