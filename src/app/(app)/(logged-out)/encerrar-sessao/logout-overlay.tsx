'use client'

import { useEffect, useRef } from 'react'
import { runSynchronizedLogout } from '@/hooks/use-logout'

/**
 * Véu sobre a home enquanto o logout do Liferay roda. A query string é
 * ignorada: não há URL de retorno.
 *
 * Um prerender não pode deslogar o cidadão. O logout só começa quando a
 * página está de fato ativa.
 */
export function LogoutOverlay() {
  const started = useRef(false)

  useEffect(() => {
    const start = () => {
      if (started.current) return
      started.current = true
      void runSynchronizedLogout({ continueOnLocalFailure: true })
    }

    if (isDocumentPrerendering()) {
      document.addEventListener('prerenderingchange', start, { once: true })
      return () => {
        document.removeEventListener('prerenderingchange', start)
      }
    }

    start()
  }, [])

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-black/60">
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-white border-t-transparent"
        aria-hidden="true"
      />
      <h1 className="text-lg font-medium text-white">Encerrando sessão</h1>
    </div>
  )
}

function isDocumentPrerendering(): boolean {
  return (
    'prerendering' in document &&
    (document as Document & { prerendering?: boolean }).prerendering === true
  )
}
