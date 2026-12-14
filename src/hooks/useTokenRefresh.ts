'use client'

import { useEffect, useRef } from 'react'

const REFRESH_CHECK_INTERVAL_MS = 60_000

/**
 * Enquanto a aba está aberta, pergunta ao servidor se o access token precisa
 * de renovação. O endpoint não chama o Keycloak se ainda há mais de 60 s de
 * vida — não rotaciona o refresh à toa.
 *
 * Não dispara no mount: a navegação que abriu a página já passou pelo
 * middleware. A checagem periódica e o retorno da aba (timer atrasado em
 * background) cobrem o access curto.
 */
export function useTokenRefresh() {
  const intervalRef = useRef<number | undefined>(undefined)
  const stoppedRef = useRef(false)
  const inFlightRef = useRef(false)

  useEffect(() => {
    stoppedRef.current = false

    const checkAndRefresh = async () => {
      if (stoppedRef.current || inFlightRef.current) return
      inFlightRef.current = true
      try {
        const statusResponse = await fetch('/api/user/auth-status', {
          cache: 'no-store',
        })
        const statusData = await statusResponse.json()

        if (!statusData.isLoggedIn) {
          stoppedRef.current = true
          if (intervalRef.current !== undefined) {
            window.clearInterval(intervalRef.current)
          }
          return
        }

        await fetch('/api/auth/refresh', {
          method: 'POST',
          cache: 'no-store',
        })
      } catch (error) {
        console.error(
          '[useTokenRefresh] Error during token refresh check',
          error
        )
      } finally {
        inFlightRef.current = false
      }
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkAndRefresh()
      }
    }

    intervalRef.current = window.setInterval(
      checkAndRefresh,
      REFRESH_CHECK_INTERVAL_MS
    )
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      stoppedRef.current = true
      if (intervalRef.current !== undefined) {
        window.clearInterval(intervalRef.current)
      }
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}
