import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authorizeCadmicroObjectRead } from '@/lib/cadmicro/authorize-object-read'
import { isTimeoutError } from '@/lib/upstream-timeout'
import {
  apiSemResposta,
  restauraTempoLimiteDasApis,
} from '@/test/api-sem-resposta'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

// CPFs sintéticos: quem pede a leitura e o dono do arquivo.
const CPF_DE_QUEM_PEDE = '00000000191'
const CPF_DO_DONO = '99999999999'
const BUCKET = 'bucket-de-teste'
const ARQUIVO_DO_VEICULO = `https://storage.googleapis.com/${BUCKET}/mobilidade/${CPF_DO_DONO}/vehicle/a0f28c74-b297-482b-b6fd-ed43c58aa6c8.png`
const OUTRO_ARQUIVO = `https://storage.googleapis.com/${BUCKET}/mobilidade/${CPF_DO_DONO}/invoice/c2f28c74-b297-482b-b6fd-ed43c58aa6c8.png`
const VEICULO_URL = `${TEST_ENV.BASE_API_URL_RMI}/v1/citizen/${CPF_DE_QUEM_PEDE}/vehicles/veiculo-1`
const CONVITES_URL = `${TEST_ENV.BASE_API_URL_RMI}/v1/citizen/${CPF_DE_QUEM_PEDE}/vehicle-invitations`

vi.mock('@/lib/cadmicro/authenticate-citizen', () => ({
  authenticateCadmicroCitizen: vi.fn(async () => ({
    ok: true,
    cpfDigits: '00000000191',
  })),
}))

beforeEach(() => {
  vi.stubEnv('GCS_BUCKET_NAME', BUCKET)
  vi.stubEnv('GCS_CLIENT_EMAIL', 'sa@example.test')
  vi.stubEnv('GCS_PRIVATE_KEY', 'chave-de-teste')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  restauraTempoLimiteDasApis()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

async function pedir(objectUrl: string) {
  return authorizeCadmicroObjectRead({ objectUrl, vehicleId: 'veiculo-1' })
}

describe('authorizeCadmicroObjectRead: arquivo de outro cidadão, autorizado pelo veículo no RMI', () => {
  it('libera a foto que o veículo do RMI lista', async () => {
    server.use(
      http.get(VEICULO_URL, () =>
        HttpResponse.json({ vehicle_photo_url: ARQUIVO_DO_VEICULO })
      )
    )

    const resultado = await pedir(ARQUIVO_DO_VEICULO)

    expect(resultado.ok).toBe(true)
  })

  it('nega o arquivo que o veículo não lista', async () => {
    server.use(
      http.get(VEICULO_URL, () =>
        HttpResponse.json({ vehicle_photo_url: ARQUIVO_DO_VEICULO })
      )
    )

    const resultado = await pedir(OUTRO_ARQUIVO)

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.response.status).toBe(403)
  })

  it('nega com 403 quando o RMI diz que o veículo não é de quem pede', async () => {
    server.use(
      http.get(VEICULO_URL, () =>
        HttpResponse.json({ error: 'não encontrado' }, { status: 404 })
      ),
      http.get(CONVITES_URL, () => HttpResponse.json({ data: [] }))
    )

    const resultado = await pedir(ARQUIVO_DO_VEICULO)

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.response.status).toBe(403)
      await expect(resultado.response.json()).resolves.toEqual({
        error: 'Sem permissão para acessar este arquivo',
      })
    }
  })

  it('libera a foto do veículo quando há convite pendente', async () => {
    server.use(
      http.get(VEICULO_URL, () =>
        HttpResponse.json({ error: 'não encontrado' }, { status: 404 })
      ),
      http.get(CONVITES_URL, () =>
        HttpResponse.json({
          data: [
            {
              id: 'convite-1',
              vehicle_id: 'veiculo-1',
              status: 'pending',
              vehicle: { vehicle_photo_url: ARQUIVO_DO_VEICULO },
            },
          ],
        })
      )
    )

    const resultado = await pedir(ARQUIVO_DO_VEICULO)

    expect(resultado.ok).toBe(true)
  })

  it('nega outro arquivo mesmo com convite pendente do veículo', async () => {
    server.use(
      http.get(VEICULO_URL, () =>
        HttpResponse.json({ error: 'não encontrado' }, { status: 404 })
      ),
      http.get(CONVITES_URL, () =>
        HttpResponse.json({
          data: [
            {
              id: 'convite-1',
              vehicle_id: 'veiculo-1',
              status: 'pending',
              vehicle: { vehicle_photo_url: ARQUIVO_DO_VEICULO },
            },
          ],
        })
      )
    )

    const resultado = await pedir(OUTRO_ARQUIVO)

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.response.status).toBe(403)
  })

  it('RMI sem responder: nega a leitura com 504 JSON, sem liberar o arquivo', async () => {
    apiSemResposta('rmi')

    const resultado = await pedir(ARQUIVO_DO_VEICULO)

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.response.status).toBe(504)
      await expect(resultado.response.json()).resolves.toEqual({
        error: 'upstream_timeout',
      })
    }
  })

  it('falha de rede que não é tempo limite continua subindo, como antes', async () => {
    server.use(http.get(VEICULO_URL, () => HttpResponse.error()))

    const erro = await pedir(ARQUIVO_DO_VEICULO).catch((e: unknown) => e)

    expect(erro).toBeInstanceOf(Error)
    expect(isTimeoutError(erro)).toBe(false)
  })
})
