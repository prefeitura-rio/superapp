import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOGIN_MARKER_COOKIE } from '@/lib/analytics/login-marker'
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_VERSION,
  serializeCookieConsent,
} from '@/lib/cookie-consent/consent'
import { LOGIN_LOOP_COOKIE } from '@/lib/login-loop-guard'
import {
  encodeOAuthStateCookie,
  generateOAuthState,
  getOAuthStateCookieName,
} from '@/lib/oauth-state'
import { GET as startLogin } from '../../../login/route'
import { GET } from '../route'

// JWT com nome, CPF e e-mail no payload: nada disso pode sair no marcador.
const ACCESS_TOKEN = [
  'eyJhbGciOiJIUzI1NiJ9',
  btoa(
    JSON.stringify({
      name: 'Maria da Silva',
      preferred_username: '12345678901',
      email: 'maria@example.com',
    })
  ),
  'assinatura',
].join('.')

const STATE_COOKIE = getOAuthStateCookieName()

/** Cookie que `/api/auth/login` grava ao começar o login (DEV-1103). */
function stateCookieHeader(state: string, returnPath?: string | null) {
  return `${STATE_COOKIE}=${encodeURIComponent(
    encodeOAuthStateCookie(state, returnPath)
  )}`
}

/**
 * Retorno legítimo do Keycloak: o `state` da URL é o que este navegador
 * gravou no cookie ao começar o login, com a página de volta junto.
 */
function callbackRequest(
  consent?: { analytics: boolean },
  {
    returnPath = '/carteira',
    origin = 'http://localhost:3000',
  }: { returnPath?: string | null; origin?: string } = {}
) {
  const state = generateOAuthState()
  const cookies = [stateCookieHeader(state, returnPath)]
  if (consent) {
    cookies.push(
      `${COOKIE_CONSENT_COOKIE}=${serializeCookieConsent({
        version: COOKIE_CONSENT_VERSION,
        updatedAt: '2026-11-26T12:00:00.000Z',
        ...consent,
      })}`
    )
  }
  return new NextRequest(
    `${origin}/api/auth/callback/keycloak?code=abc&state=${state}`,
    { headers: { cookie: cookies.join('; ') } }
  )
}

beforeEach(() => {
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
    'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
  )
  vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'superapp')
  vi.stubEnv('IDENTIDADE_CARIOCA_CLIENT_SECRET', 'segredo')
  vi.stubEnv(
    'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
    'http://localhost:3000/api/auth/callback/keycloak'
  )
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({ access_token: ACCESS_TOKEN, refresh_token: 'refresh' })
    )
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('callback do Keycloak — marcador de login para o GA', () => {
  it('sem consentimento de análise não cria o marcador', async () => {
    const res = await GET(callbackRequest())

    expect(res.headers.get('location')).toBe('http://localhost:3000/carteira')
    expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
    expect(res.cookies.get(LOGIN_MARKER_COOKIE)).toBeUndefined()
  })

  it('com recusa de análise não cria o marcador', async () => {
    const res = await GET(callbackRequest({ analytics: false }))

    expect(res.cookies.get(LOGIN_MARKER_COOKIE)).toBeUndefined()
  })

  it('com consentimento cria o marcador sem nenhum dado pessoal', async () => {
    const res = await GET(callbackRequest({ analytics: true }))

    const marker = res.cookies.get(LOGIN_MARKER_COOKIE)
    expect(marker?.value).toBe('1')
    const setCookie = res.headers.get('set-cookie') ?? ''
    for (const pii of ['Maria', '12345678901', '123.456.789-01', 'maria@']) {
      expect(setCookie).not.toContain(pii)
    }
  })
})

describe('callback do Keycloak — id_token do logout (PREF-755)', () => {
  it('guarda o id_token em cookie httpOnly com a vida do refresh (1 dia se o refresh não tiver exp)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          access_token: ACCESS_TOKEN,
          refresh_token: 'refresh',
          id_token: 'id.token.sintetico',
        })
      )
    )

    const res = await GET(callbackRequest())

    const cookie = res.cookies.get('id_token')
    expect(cookie?.value).toBe('id.token.sintetico')
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.maxAge).toBe(24 * 60 * 60)
    expect(cookie?.path).toBe('/')
  })

  it('sem id_token na resposta do Keycloak, não cria o cookie', async () => {
    const res = await GET(callbackRequest())

    expect(res.cookies.get('id_token')).toBeUndefined()
  })
})

describe('callback do Keycloak — trava de loop de login (PREF-768)', () => {
  function callbackWithLoopCount(count?: string) {
    const state = generateOAuthState()
    const cookies = [stateCookieHeader(state, '/servicos/cursos/meus-cursos')]
    if (count !== undefined) {
      cookies.push(`${LOGIN_LOOP_COOKIE}=${count}`)
    }
    return new NextRequest(
      `http://localhost:3000/api/auth/callback/keycloak?code=abc&state=${state}`,
      { headers: { cookie: cookies.join('; ') } }
    )
  }

  it('o primeiro retorno segue para a página de volta e começa a contagem', async () => {
    const res = await GET(callbackWithLoopCount())

    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/servicos/cursos/meus-cursos'
    )
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.value).toBe('1')
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.maxAge).toBe(60)
  })

  it('o segundo retorno na janela ainda segue para a página de volta', async () => {
    const res = await GET(callbackWithLoopCount('1'))

    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/servicos/cursos/meus-cursos'
    )
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.value).toBe('2')
  })

  it('o terceiro retorno na janela vai para a home, logado, e zera a contagem', async () => {
    const res = await GET(callbackWithLoopCount('2'))

    expect(res.headers.get('location')).toBe('http://localhost:3000/')
    expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.maxAge).toBe(0)
  })

  it('valor inválido no cookie conta como primeiro retorno', async () => {
    const res = await GET(callbackWithLoopCount('abc'))

    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/servicos/cursos/meus-cursos'
    )
    expect(res.cookies.get(LOGIN_LOOP_COOKIE)?.value).toBe('1')
  })
})

describe('callback do Keycloak — login que falha não vira laço de redirecionamentos', () => {
  // Antes, a falha mandava de volta à tela de login do Keycloak. Com a sessão
  // ainda viva lá, o Keycloak devolvia na hora um código novo, que falhava de
  // novo, até o navegador desistir ("too many redirects"). Foi o que aconteceu
  // em staging na troca para a Identidade Carioca v2.
  const KEYCLOAK_HOST = 'auth.example.gov.br'

  function expectHomeSemLogin(
    res: Response & { cookies: { get(name: string): unknown } }
  ) {
    const location = res.headers.get('location') ?? ''
    expect(location).toBe('http://localhost:3000/')
    expect(location).not.toContain(KEYCLOAK_HOST)
    expect(res.cookies.get('access_token')).toBeUndefined()
    expect(res.cookies.get('refresh_token')).toBeUndefined()
  }

  function logsDe(spy: { mock: { calls: unknown[][] } }) {
    return JSON.stringify(spy.mock.calls)
  }

  it('troca do código recusada pelo Keycloak: vai para a home e registra o motivo', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            error: 'unauthorized_client',
            error_description: 'Invalid client or Invalid client credentials',
          },
          { status: 401 }
        )
      )
    )

    const res = await GET(callbackRequest())

    expectHomeSemLogin(res)
    expect(error).toHaveBeenCalledWith(
      '[AUTH_CALLBACK] Troca do código pelo token falhou',
      expect.objectContaining({
        status: 401,
        tokenHost: KEYCLOAK_HOST,
        clientId: 'superapp',
        error: 'unauthorized_client',
        errorDescription: 'Invalid client or Invalid client credentials',
      })
    )
    // Nem o código de autorização nem o segredo do client vão para o log.
    expect(logsDe(error)).not.toContain('segredo')
    expect(logsDe(error)).not.toContain('"abc"')
  })

  it('resposta de erro sem JSON: vai para a home e registra só o status', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => new Response('<html>Bad Gateway</html>', { status: 502 })
      )
    )

    const res = await GET(callbackRequest())

    expectHomeSemLogin(res)
    expect(error).toHaveBeenCalledWith(
      '[AUTH_CALLBACK] Troca do código pelo token falhou',
      expect.objectContaining({ status: 502, error: undefined })
    )
    expect(logsDe(error)).not.toContain('Bad Gateway')
  })

  it('Keycloak fora do ar (fetch lança): vai para a home, não para o login', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      })
    )

    const res = await GET(callbackRequest())

    expectHomeSemLogin(res)
    expect(error).toHaveBeenCalledWith(
      '[AUTH_CALLBACK] Erro inesperado no retorno do login',
      { message: 'fetch failed' }
    )
  })

  it('login cancelado (retorno com error e sem code): vai para a home sem chamar o Keycloak', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET(
      new NextRequest(
        'http://localhost:3000/api/auth/callback/keycloak?error=access_denied&error_description=User%20cancelled'
      )
    )

    expectHomeSemLogin(res)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(
      '[AUTH_CALLBACK] Retorno do login sem código',
      { error: 'access_denied', errorDescription: 'User cancelled' }
    )
  })

  it('usa a origem do redirect_uri configurado, não a da requisição interna', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'https://staging.app.dados.rio/api/auth/callback/keycloak'
    )
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ error: 'invalid_grant' }, { status: 400 })
      )
    )

    const res = await GET(
      callbackRequest(undefined, { origin: 'http://10.0.0.12:3000' })
    )

    expect(res.headers.get('location')).toBe('https://staging.app.dados.rio/')
  })

  it('sem redirect_uri configurado, usa a origem da requisição', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI', '')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ error: 'invalid_grant' }, { status: 400 })
      )
    )

    const res = await GET(callbackRequest())

    expect(res.headers.get('location')).toBe('http://localhost:3000/')
  })
})

describe('callback do Keycloak — state do OAuth (DEV-1103)', () => {
  // Sem esta conferência, quem abrir `/api/auth/callback/keycloak?code=<código
  // da conta do atacante>` entra na conta do atacante: o callback trocava
  // qualquer `code` por token e usava o `state` só como página de volta.
  const KEYCLOAK_HOST = 'auth.example.gov.br'

  let fetchMock: ReturnType<typeof vi.fn>
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    fetchMock = vi.fn(async () =>
      Response.json({ access_token: ACCESS_TOKEN, refresh_token: 'refresh' })
    )
    vi.stubGlobal('fetch', fetchMock)
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  function requestWith({ query, cookie }: { query: string; cookie?: string }) {
    return new NextRequest(
      `http://localhost:3000/api/auth/callback/keycloak?code=codigo-do-atacante${query}`,
      { headers: cookie ? { cookie } : {} }
    )
  }

  function expectRecusado(
    res: Awaited<ReturnType<typeof GET>>,
    reason: string
  ) {
    // O login não conclui: nem troca de código, nem sessão, e a pessoa volta à home.
    expect(fetchMock).not.toHaveBeenCalled()
    expect(res.status).toBe(307)
    const location = res.headers.get('location') ?? ''
    expect(location).toBe('http://localhost:3000/')
    expect(location).not.toContain(KEYCLOAK_HOST)
    expect(res.cookies.get('access_token')).toBeUndefined()
    expect(res.cookies.get('refresh_token')).toBeUndefined()
    expect(res.cookies.get('id_token')).toBeUndefined()
    expect(warn).toHaveBeenCalledWith(
      '[AUTH_CALLBACK] Retorno do login recusado: state inválido',
      { reason }
    )
    // Nem o código nem o state vão para o log.
    expect(JSON.stringify(warn.mock.calls)).not.toContain('codigo-do-atacante')
  }

  it('sem cookie de state (navegador que não começou o login): recusa e não troca o código', async () => {
    const state = generateOAuthState()

    const res = await GET(requestWith({ query: `&state=${state}` }))

    expectRecusado(res, 'missing_cookie')
    expect(JSON.stringify(warn.mock.calls)).not.toContain(state)
  })

  it('sem state na URL: recusa', async () => {
    const res = await GET(
      requestWith({
        query: '',
        cookie: stateCookieHeader(generateOAuthState(), '/carteira'),
      })
    )

    expectRecusado(res, 'missing_query_state')
  })

  it('state da URL diferente do cookie: recusa', async () => {
    const res = await GET(
      requestWith({
        query: `&state=${generateOAuthState()}`,
        cookie: stateCookieHeader(generateOAuthState(), '/carteira'),
      })
    )

    expectRecusado(res, 'mismatch')
  })

  it('formato antigo (página de volta no state, sem cookie): recusa', async () => {
    const res = await GET(requestWith({ query: '&state=%252Fmeu-perfil' }))

    expectRecusado(res, 'missing_cookie')
  })

  it('formato antigo com cookie íntegro de outro login: recusa', async () => {
    const res = await GET(
      requestWith({
        query: '&state=%252Fmeu-perfil',
        cookie: stateCookieHeader(generateOAuthState(), '/carteira'),
      })
    )

    expectRecusado(res, 'mismatch')
  })

  it.each([
    ['vazio', `${STATE_COOKIE}=`],
    ['lixo', `${STATE_COOKIE}=lixo`],
    [
      'só a página de volta',
      `${STATE_COOKIE}=${encodeURIComponent('/carteira')}`,
    ],
  ])('cookie de state %s: recusa', async (_, cookie) => {
    const res = await GET(
      requestWith({ query: `&state=${generateOAuthState()}`, cookie })
    )

    expectRecusado(res, 'missing_cookie')
  })

  it('state curto demais (fora do formato) no cookie e na URL: recusa', async () => {
    const res = await GET(
      requestWith({
        query: '&state=abc',
        cookie: `${STATE_COOKIE}=abc.%2Fcarteira`,
      })
    )

    expectRecusado(res, 'missing_cookie')
  })

  it('retorno recusado não apaga o state de um login legítimo em andamento', async () => {
    const res = await GET(
      requestWith({
        query: `&state=${generateOAuthState()}`,
        cookie: stateCookieHeader(generateOAuthState(), '/carteira'),
      })
    )

    expect(res.cookies.get(STATE_COOKIE)).toBeUndefined()
    expect(res.headers.get('set-cookie')).toBeNull()
  })

  it('state conferido: troca o código, volta à página gravada no cookie e apaga o state (uso único)', async () => {
    const res = await GET(
      callbackRequest(undefined, { returnPath: '/meu-perfil?aba=2' })
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const init = fetchMock.mock.calls[0]?.[1] as { body: URLSearchParams }
    const body = init.body
    expect(body.get('code')).toBe('abc')
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/meu-perfil?aba=2'
    )
    expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
    expect(res.cookies.get('refresh_token')?.value).toBe('refresh')
    expect(res.cookies.get(STATE_COOKIE)).toMatchObject({
      value: '',
      maxAge: 0,
    })
  })

  it('state conferido, sem página de volta: vai para a home logado', async () => {
    const res = await GET(callbackRequest(undefined, { returnPath: null }))

    expect(res.headers.get('location')).toBe('http://localhost:3000/')
    expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
  })

  it.each(['https://evil.example/', '//evil.example', '/\\evil.example'])(
    'página de volta adulterada no cookie (%s) não vira destino: vai para a home',
    async returnPath => {
      const state = generateOAuthState()

      const res = await GET(
        new NextRequest(
          `http://localhost:3000/api/auth/callback/keycloak?code=abc&state=${state}`,
          {
            headers: {
              cookie: `${STATE_COOKIE}=${encodeURIComponent(`${state}.${returnPath}`)}`,
            },
          }
        )
      )

      expect(res.headers.get('location')).toBe('http://localhost:3000/')
      expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
    }
  )

  it('state conferido mas troca do código recusada: o state é consumido e não há sessão', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: 'invalid_grant' }, { status: 400 })
    )

    const res = await GET(callbackRequest())

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(res.headers.get('location')).toBe('http://localhost:3000/')
    expect(res.cookies.get('access_token')).toBeUndefined()
    expect(res.cookies.get(STATE_COOKIE)).toMatchObject({
      value: '',
      maxAge: 0,
    })
  })

  it('o log do loop de login leva só o caminho da página de volta, nunca o state nem a query', async () => {
    const state = generateOAuthState()

    await GET(
      new NextRequest(
        `http://localhost:3000/api/auth/callback/keycloak?code=abc&state=${state}`,
        {
          headers: {
            cookie: [
              stateCookieHeader(state, '/solicitacoes/1/ouvidoria?cpf=123'),
              `${LOGIN_LOOP_COOKIE}=2`,
            ].join('; '),
          },
        }
      )
    )

    const logs = JSON.stringify(warn.mock.calls)
    expect(logs).toContain('/solicitacoes/1/ouvidoria')
    expect(logs).not.toContain('cpf=123')
    expect(logs).not.toContain(state)
  })

  it('ponta a ponta: o state emitido por /api/auth/login é o que o callback aceita', async () => {
    const login = await startLogin(
      new NextRequest(
        'http://localhost:3000/api/auth/login?returnUrl=%2Fservicos%2Fcursos%2Fmeus-cursos'
      )
    )
    const state = new URL(login.headers.get('location') ?? '').searchParams.get(
      'state'
    )
    const cookie = login.cookies.get(STATE_COOKIE)

    const res = await GET(
      new NextRequest(
        `http://localhost:3000/api/auth/callback/keycloak?code=abc&state=${state}`,
        {
          headers: {
            cookie: `${STATE_COOKIE}=${encodeURIComponent(cookie?.value ?? '')}`,
          },
        }
      )
    )

    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/servicos/cursos/meus-cursos'
    )
    expect(res.cookies.get('access_token')?.value).toBe(ACCESS_TOKEN)
  })

  it('o ataque do relato: link de callback com o code do atacante, navegador da vítima sem login em andamento', async () => {
    const res = await GET(
      new NextRequest(
        'http://localhost:3000/api/auth/callback/keycloak?code=codigo-do-atacante'
      )
    )

    expect(fetchMock).not.toHaveBeenCalled()
    expect(res.cookies.get('access_token')).toBeUndefined()
    expect(res.headers.get('location')).toBe('http://localhost:3000/')
  })

  it('em produção lê o cookie __Host-oauth_state', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const state = generateOAuthState()

    const res = await GET(
      new NextRequest(
        `http://localhost:3000/api/auth/callback/keycloak?code=abc&state=${state}`,
        {
          headers: {
            cookie: `__Host-oauth_state=${encodeURIComponent(`${state}./carteira`)}`,
          },
        }
      )
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(res.headers.get('location')).toBe('http://localhost:3000/carteira')
    expect(res.headers.get('set-cookie')).toMatch(/__Host-oauth_state=;/)
  })
})
