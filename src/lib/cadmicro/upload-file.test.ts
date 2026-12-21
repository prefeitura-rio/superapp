import { describe, expect, it } from 'vitest'
import { isCadmicroContentTypeAllowedForKind } from '@/lib/cadmicro/file-types'
import { validateCadmicroFile } from '@/lib/cadmicro/upload-file'

function file(name: string, type: string, size = 1024) {
  return new File([new Uint8Array(size)], name, { type })
}

describe('validateCadmicroFile', () => {
  it('aceita PNG e JPEG na foto do veículo', () => {
    expect(validateCadmicroFile(file('bike.png', 'image/png'), 'vehicle')).toBe(
      null
    )
    expect(
      validateCadmicroFile(file('bike.jpg', 'image/jpeg'), 'vehicle')
    ).toBe(null)
  })

  it('rejeita PDF e vídeo na foto do veículo', () => {
    expect(
      validateCadmicroFile(file('bike.pdf', 'application/pdf'), 'vehicle')
    ).toBe('Formato inválido. Use PNG ou JPEG.')
    expect(validateCadmicroFile(file('bike.mp4', 'video/mp4'), 'vehicle')).toBe(
      'Formato inválido. Use PNG ou JPEG.'
    )
  })

  it('ainda aceita PDF no número de série e na nota fiscal', () => {
    expect(
      validateCadmicroFile(file('serial.pdf', 'application/pdf'), 'serial')
    ).toBe(null)
    expect(
      validateCadmicroFile(file('nota.pdf', 'application/pdf'), 'invoice')
    ).toBe(null)
  })
})

describe('isCadmicroContentTypeAllowedForKind', () => {
  it('bloqueia PDF só no kind vehicle', () => {
    expect(
      isCadmicroContentTypeAllowedForKind('vehicle', 'application/pdf')
    ).toBe(false)
    expect(isCadmicroContentTypeAllowedForKind('vehicle', 'image/png')).toBe(
      true
    )
    expect(
      isCadmicroContentTypeAllowedForKind('invoice', 'application/pdf')
    ).toBe(true)
  })
})
