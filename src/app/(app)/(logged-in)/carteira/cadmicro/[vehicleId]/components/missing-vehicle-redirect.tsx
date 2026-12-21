'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Conclui o render RSC em vez de notFound()/redirect(), que abortam a árvore
 * e disparam o overlay de desenvolvimento do Next.js em Performance.measure.
 */
export function MissingVehicleRedirect() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/carteira?mobilidade=true')
  }, [router])

  return null
}
