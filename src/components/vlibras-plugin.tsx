'use client'

import Script from 'next/script'
import { useEffect } from 'react'
import { watchVLibrasLandmark } from '@/lib/vlibras-landmark'

interface VLibrasPluginProps {
  nonce?: string
}

export function VLibrasPlugin({ nonce }: VLibrasPluginProps) {
  useEffect(() => watchVLibrasLandmark(), [])

  return (
    <Script
      src="https://vlibras.gov.br/app/vlibras-plugin.js"
      strategy="afterInteractive"
      nonce={nonce}
    />
  )
}
