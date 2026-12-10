import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
import { getE2EAccessToken } from './fixtures/auth'

/**
 * `getE2EAccessToken` troca o `E2E_REFRESH_TOKEN` por um access token novo da
 * Identidade Carioca v2 (que vale 5 minutos), para as chamadas diretas à API
 * que um spec faz com `Authorization: Bearer`. O Keycloak aqui é um servidor
 * local: o teste não depende de segredo nem de rede.
 */

interface PedidoRecebido {
  path: string
  form: URLSearchParams
}

interface KeycloakFalso {
  baseUrl: string
  pedidos: PedidoRecebido[]
  responder: (status: number, corpo: Record<string, unknown>) => void
  fechar: () => Promise<void>
}

const SEGREDO = 'segredo-do-client-falso'
const REFRESH = 'refresh-falso'

const VARIAVEIS = [
  'E2E_ACCESS_TOKEN',
  'E2E_REFRESH_TOKEN',
  'IDENTIDADE_CARIOCA_CLIENT_SECRET',
  'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
  'NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID',
] as const

async function iniciarKeycloakFalso(): Promise<KeycloakFalso> {
  const pedidos: PedidoRecebido[] = []
  let resposta: { status: number; corpo: Record<string, unknown> } = {
    status: 200,
    corpo: { access_token: 'token-novo', expires_in: 300 },
  }

  const server: Server = createServer((req, res) => {
    const partes: Buffer[] = []
    req.on('data', (parte: Buffer) => partes.push(parte))
    req.on('end', () => {
      pedidos.push({
        path: req.url ?? '',
        form: new URLSearchParams(Buffer.concat(partes).toString('utf8')),
      })
      res.writeHead(resposta.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(resposta.corpo))
    })
  })
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
  const { port } = server.address() as AddressInfo

  return {
    baseUrl: `http://127.0.0.1:${port}/realms/rio/protocol/openid-connect`,
    pedidos,
    responder: (status, corpo) => {
      resposta = { status, corpo }
    },
    fechar: () =>
      new Promise<void>((ok, falha) =>
        server.close(erro => (erro ? falha(erro) : ok()))
      ),
  }
}

test.describe('E2E — access token renovado (getE2EAccessToken)', () => {
  const originais = new Map<string, string | undefined>()
  let keycloak: KeycloakFalso

  test.beforeEach(async () => {
    for (const nome of VARIAVEIS) originais.set(nome, process.env[nome])
    keycloak = await iniciarKeycloakFalso()
    process.env.E2E_ACCESS_TOKEN = 'token-estatico-expirado'
    process.env.E2E_REFRESH_TOKEN = REFRESH
    process.env.IDENTIDADE_CARIOCA_CLIENT_SECRET = SEGREDO
    process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL = keycloak.baseUrl
    process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID = 'superapp'
  })

  test.afterEach(async () => {
    await keycloak.fechar()
    for (const nome of VARIAVEIS) {
      const valor = originais.get(nome)
      if (valor === undefined) delete process.env[nome]
      else process.env[nome] = valor
    }
  })

  test('troca o refresh token por um access token novo, não devolve o estático', async () => {
    keycloak.responder(200, { access_token: 'token-novo-1', expires_in: 300 })

    const token = await getE2EAccessToken()

    expect(token).toBe('token-novo-1')
    expect(keycloak.pedidos).toHaveLength(1)
    expect(keycloak.pedidos[0].path).toBe(
      '/realms/rio/protocol/openid-connect/token'
    )
    expect(Object.fromEntries(keycloak.pedidos[0].form)).toEqual({
      grant_type: 'refresh_token',
      client_id: 'superapp',
      client_secret: SEGREDO,
      refresh_token: REFRESH,
    })
  })

  test('reaproveita o token enquanto vale e renova perto de expirar', async () => {
    process.env.E2E_REFRESH_TOKEN = 'refresh-do-cache'
    keycloak.responder(200, { access_token: 'token-cache', expires_in: 300 })

    expect(await getE2EAccessToken()).toBe('token-cache')
    expect(await getE2EAccessToken()).toBe('token-cache')
    expect(keycloak.pedidos).toHaveLength(1)

    // Um token que vale menos que a margem de segurança nunca é reaproveitado.
    process.env.E2E_REFRESH_TOKEN = 'refresh-quase-expirado'
    keycloak.responder(200, { access_token: 'token-curto', expires_in: 10 })

    expect(await getE2EAccessToken()).toBe('token-curto')
    keycloak.responder(200, { access_token: 'token-renovado', expires_in: 300 })
    expect(await getE2EAccessToken()).toBe('token-renovado')
    expect(keycloak.pedidos).toHaveLength(3)
  })

  test('chamadas simultâneas dividem uma única troca', async () => {
    process.env.E2E_REFRESH_TOKEN = 'refresh-simultaneo'
    keycloak.responder(200, { access_token: 'token-unico', expires_in: 300 })

    const tokens = await Promise.all([
      getE2EAccessToken(),
      getE2EAccessToken(),
      getE2EAccessToken(),
    ])

    expect(tokens).toEqual(['token-unico', 'token-unico', 'token-unico'])
    expect(keycloak.pedidos).toHaveLength(1)
  })

  test('sem refresh token ou sem client secret, usa o token estático sem chamar o Keycloak', async () => {
    delete process.env.E2E_REFRESH_TOKEN
    expect(await getE2EAccessToken()).toBe('token-estatico-expirado')

    process.env.E2E_REFRESH_TOKEN = REFRESH
    delete process.env.IDENTIDADE_CARIOCA_CLIENT_SECRET
    expect(await getE2EAccessToken()).toBe('token-estatico-expirado')

    expect(keycloak.pedidos).toHaveLength(0)
  })

  test('refresh token sem a URL ou o client id do IdP: erro que diz o que falta', async () => {
    delete process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL
    delete process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID

    const erro = await getE2EAccessToken().then(
      () => null,
      (e: Error) => e
    )

    expect(erro?.message).toContain('NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL')
    expect(erro?.message).toContain('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID')
    expect(keycloak.pedidos).toHaveLength(0)
  })

  test('Keycloak recusa: falha com o status, sem vazar segredo, e a próxima chamada tenta de novo', async () => {
    process.env.E2E_REFRESH_TOKEN = 'refresh-recusado'
    keycloak.responder(400, {
      error: 'invalid_grant',
      error_description: 'Token is not active',
    })

    const erro = await getE2EAccessToken().then(
      () => null,
      (e: Error) => e
    )

    expect(erro?.message).toContain('400')
    expect(erro?.message).toContain('invalid_grant')
    expect(erro?.message).not.toContain(SEGREDO)
    expect(erro?.message).not.toContain('refresh-recusado')

    keycloak.responder(200, { access_token: 'token-depois', expires_in: 300 })
    expect(await getE2EAccessToken()).toBe('token-depois')
    expect(keycloak.pedidos).toHaveLength(2)
  })

  test('resposta sem access_token é erro, não token vazio', async () => {
    process.env.E2E_REFRESH_TOKEN = 'refresh-sem-token'
    keycloak.responder(200, { expires_in: 300 })

    await expect(getE2EAccessToken()).rejects.toThrow(/access_token/)
  })
})
