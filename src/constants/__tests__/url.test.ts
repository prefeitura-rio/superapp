import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildAuthUrl } from '../url'

describe('buildAuthUrl', () => {
  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'https://app.example.rio/api/auth/callback/keycloak'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('pede o escopo openid, para o Keycloak devolver o id_token usado no logout', () => {
    const url = new URL(buildAuthUrl())

    expect(url.searchParams.get('scope')).toBe('openid')
    expect(url.searchParams.get('response_type')).toBe('code')
    expect(url.searchParams.get('client_id')).toBe('test-client')
  })

  it('mantém a URL de retorno no state, só para caminhos do próprio app', () => {
    const valid = new URL(buildAuthUrl('/servicos?x=1'))
    const external = new URL(buildAuthUrl('//evil.example'))

    expect(valid.searchParams.get('state')).toBe(
      encodeURIComponent('/servicos?x=1')
    )
    expect(external.searchParams.has('state')).toBe(false)
  })
})
