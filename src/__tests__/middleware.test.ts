import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { TICKET_FORM_BASE_URL } from '../constants/url'
import { CSS } from '../lib/accessibility-plugin/ui/styles'
import {
  decodeOAuthStateCookie,
  getOAuthStateCookieName,
  isWellFormedOAuthState,
} from '../lib/oauth-state'
import { middleware } from '../middleware'

function requestFor(path: string): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'))
}

function rewriteTarget(response: Response | undefined): string | null {
  return response?.headers.get('x-middleware-rewrite') ?? null
}

function redirectTarget(response: Response | undefined): string | null {
  return response?.headers.get('location') ?? null
}

/**
 * O `state` que o redirect de login leva ao Keycloak e o cookie que o guarda
 * (DEV-1103): o `state` da URL é aleatório, o cookie leva o mesmo valor e a
 * página de volta.
 */
function oauthStateOf(response: Response | undefined) {
  const queryState = new URL(redirectTarget(response) ?? '').searchParams.get(
    'state'
  )
  const cookie = (
    response as { cookies?: { get(n: string): { value: string } | undefined } }
  )?.cookies?.get(getOAuthStateCookieName())
  return { queryState, cookie: decodeOAuthStateCookie(cookie?.value) }
}

describe('middleware — gating de Dívida Ativa', () => {
  beforeEach(() => {
    // Ausente é o estado padrão do gating: sem a flag, o módulo não existe para o cidadão.
    vi.stubEnv('NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA', undefined)

    // `/divida-ativa` está fora da allowlist pública, então todo teste com a flag ligada e
    // sem cookie termina no redirect de login. Sem estas variáveis o `buildAuthUrl` monta
    // "undefined/auth?..." e o middleware estoura com Invalid URL.
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/auth/callback'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe('flag ausente (padrão: módulo oculto)', () => {
    test('reescreve a raiz do módulo para /not-found', async () => {
      const response = await middleware(requestFor('/divida-ativa'))

      expect(rewriteTarget(response)).toContain('/not-found')
    })

    test('reescreve uma rota filha para /not-found', async () => {
      const response = await middleware(requestFor('/divida-ativa/imoveis'))

      expect(rewriteTarget(response)).toContain('/not-found')
    })

    test('reescreve uma rota neta para /not-found', async () => {
      const response = await middleware(
        requestFor('/divida-ativa/parcelamento/01234567890')
      )

      expect(rewriteTarget(response)).toContain('/not-found')
    })

    test('não bloqueia rota que apenas começa com o mesmo texto', async () => {
      const response = await middleware(requestFor('/divida-ativa-simulador'))

      expect(rewriteTarget(response)).toBeNull()
    })

    test('não interfere em outros serviços', async () => {
      const response = await middleware(requestFor('/servicos/mei'))

      expect(rewriteTarget(response)).toBeNull()
    })

    test('a resposta bloqueada carrega o header de CSP', async () => {
      const response = await middleware(requestFor('/divida-ativa'))

      expect(rewriteTarget(response)).toContain('/not-found')
      expect(response?.headers.get('Content-Security-Policy')).toContain(
        "default-src 'self'"
      )
      expect(response?.headers.get('Permissions-Policy')).toBe(
        'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
      )
      expect(response?.headers.get('Cross-Origin-Resource-Policy')).toBe(
        'same-site'
      )
      expect(response?.headers.get('Cross-Origin-Opener-Policy')).toBeNull()
    })

    test('o gating vem antes da checagem de auth: anônimo não é mandado ao login', async () => {
      const response = await middleware(requestFor('/divida-ativa'))

      expect(rewriteTarget(response)).toContain('/not-found')
      expect(redirectTarget(response)).toBeNull()
    })
  })

  describe('flag habilitada', () => {
    beforeEach(() => {
      vi.stubEnv('NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA', 'true')
    })

    test('a raiz do módulo não é mais reescrita para /not-found', async () => {
      const response = await middleware(requestFor('/divida-ativa'))

      expect(rewriteTarget(response)).toBeNull()
    })

    test('as rotas filhas não são mais reescritas para /not-found', async () => {
      const response = await middleware(requestFor('/divida-ativa/imoveis'))

      expect(rewriteTarget(response)).toBeNull()
    })

    test('mantém o módulo oculto para qualquer valor diferente de "true"', async () => {
      vi.stubEnv('NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA', 'TRUE')

      const response = await middleware(requestFor('/divida-ativa'))

      expect(rewriteTarget(response)).toContain('/not-found')
    })
  })

  // O módulo exige login. A proteção não vem do grupo de rotas `(logged-in)` — nome de pasta
  // não tem efeito no middleware — e sim de `/divida-ativa` estar FORA da allowlist
  // `publicRoutes`. Mover o módulo para baixo de `/servicos/*` o tornaria público de novo.
  describe('login obrigatório (flag habilitada, cidadão anônimo)', () => {
    beforeEach(() => {
      vi.stubEnv('NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA', 'true')
    })

    test('redireciona a raiz do módulo para o login', async () => {
      const response = await middleware(requestFor('/divida-ativa'))

      expect(redirectTarget(response)).toContain('auth.example.gov.br')
    })

    test('redireciona rota filha para o login', async () => {
      const response = await middleware(requestFor('/divida-ativa/imoveis'))

      expect(redirectTarget(response)).toContain('auth.example.gov.br')
    })

    test('preserva a rota de origem para voltar depois do login', async () => {
      const response = await middleware(
        requestFor('/divida-ativa/parcelamento/01234567890')
      )

      // A página de volta vai no cookie, não no `state` que o Keycloak devolve.
      const { queryState, cookie } = oauthStateOf(response)

      expect(cookie?.returnPath).toBe('/divida-ativa/parcelamento/01234567890')
      expect(queryState).not.toContain('divida-ativa')
    })

    test('a rota pública de serviços continua acessível sem login', async () => {
      const response = await middleware(requestFor('/servicos/mei'))

      expect(redirectTarget(response)).toBeNull()
    })
  })
})

describe('middleware — gating do Sapucaí Acessível', () => {
  const validToken = [
    'eyJhbGciOiJIUzI1NiJ9',
    btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })),
    'assinatura',
  ].join('.')

  function loggedInRequestFor(path: string): NextRequest {
    const request = requestFor(path)
    request.cookies.set('access_token', validToken)
    return request
  }

  const sapucaiPaths = [
    '/sapucai-acessivel',
    '/sapucai-acessivel/',
    '/sapucai-acessivel/antes-de-ir',
    '/sapucai-acessivel/como-chegar',
    '/sapucai-acessivel/como-chegar/trem',
    '/sapucai-acessivel/etapa',
    '/sapucai-acessivel/etapa/detalhe',
  ]

  beforeEach(() => {
    vi.stubEnv('FEATURE_SAPUCAI_ACESSIVEL', undefined)
    // Fora da allowlist pública, a rota sem cookie cai no login: o `buildAuthUrl` precisa delas.
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/auth/callback'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe.each([
    ['ausente', undefined],
    ['"false"', 'false'],
    ['diferente de "true"', 'TRUE'],
  ])('flag %s (desligada)', (_label, value) => {
    beforeEach(() => {
      vi.stubEnv('FEATURE_SAPUCAI_ACESSIVEL', value)
    })

    test.each(sapucaiPaths)(
      '%s sem login reescreve para /not-found com CSP',
      async path => {
        const response = await middleware(requestFor(path))

        expect(rewriteTarget(response)).toContain('/not-found')
        expect(redirectTarget(response)).toBeNull()
        expect(response?.headers.get('Content-Security-Policy')).toContain(
          "default-src 'self'"
        )
      }
    )

    test.each(sapucaiPaths)(
      '%s com login reescreve para /not-found com CSP',
      async path => {
        const response = await middleware(loggedInRequestFor(path))

        expect(rewriteTarget(response)).toContain('/not-found')
        expect(redirectTarget(response)).toBeNull()
        expect(response?.headers.get('Content-Security-Policy')).toContain(
          "default-src 'self'"
        )
      }
    )

    test('não bloqueia rota que apenas começa com o mesmo texto', async () => {
      const response = await middleware(
        loggedInRequestFor('/sapucai-acessivel-2026')
      )

      expect(rewriteTarget(response)).toBeNull()
    })

    test('não interfere em outras rotas', async () => {
      const response = await middleware(requestFor('/servicos/cursos'))

      expect(rewriteTarget(response)).toBeNull()
    })
  })

  describe('flag "true" (ligada)', () => {
    beforeEach(() => {
      vi.stubEnv('FEATURE_SAPUCAI_ACESSIVEL', 'true')
    })

    test.each(sapucaiPaths)('%s sem login não vira not-found', async path => {
      const response = await middleware(requestFor(path))

      expect(rewriteTarget(response)).toBeNull()
    })

    test.each(sapucaiPaths)('%s com login segue para a página', async path => {
      const response = await middleware(loggedInRequestFor(path))

      expect(rewriteTarget(response)).toBeNull()
      expect(redirectTarget(response)).toBeNull()
    })
  })
})

describe('middleware — Termos de uso', () => {
  beforeEach(() => {
    // Se a rota caísse no login, o `buildAuthUrl` precisaria destas variáveis.
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/auth/callback'
    )
  })

  describe('middleware — superfícies Salesforce', () => {
    beforeEach(() => {
      vi.stubEnv('FEATURE_SALESFORCE', 'false')
    })

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    test.each([
      '/minhas-solicitacoes',
      '/consulta-protocolo',
      '/solicitacoes',
      '/solicitacoes/RIO-123',
      '/carta-de-servicos',
      '/carta-de-servicos/2951',
    ])('%s reescreve para /not-found quando desabilitada', async path => {
      const response = await middleware(requestFor(path))

      expect(rewriteTarget(response)).toContain('/not-found')
      expect(redirectTarget(response)).toBeNull()
    })

    test('/servicos permanece acessível pelo fallback legado', async () => {
      const response = await middleware(requestFor('/servicos'))

      expect(rewriteTarget(response)).toBeNull()
    })

    test('/ouvidoria continua acessível quando desabilitada', async () => {
      const response = await middleware(requestFor('/ouvidoria'))

      expect(rewriteTarget(response)).toBeNull()
      expect(redirectTarget(response)).toBeNull()
    })

    test.each(['/ouvidoria', '/ouvidoria/', '/ouvidoria/reclamacao'])(
      '%s redireciona para a Ouvidoria do 1746 quando habilitada',
      async path => {
        vi.stubEnv('FEATURE_SALESFORCE', 'true')

        const response = await middleware(requestFor(path))

        expect(response?.status).toBe(307)
        expect(redirectTarget(response)).toBe(
          `${TICKET_FORM_BASE_URL}/ouvidoria`
        )
        expect(response?.headers.get('cache-control')).toBe('private, no-store')
      }
    )

    test('o redirect da Ouvidoria não repassa a query string', async () => {
      vi.stubEnv('FEATURE_SALESFORCE', 'true')

      const response = await middleware(requestFor('/ouvidoria?utm=x'))

      expect(redirectTarget(response)).toBe(`${TICKET_FORM_BASE_URL}/ouvidoria`)
    })

    test('o redirect da Ouvidoria vale também para quem está logado', async () => {
      vi.stubEnv('FEATURE_SALESFORCE', 'true')

      const response = await middleware(
        new NextRequest(new URL('/ouvidoria', 'http://localhost:3000'), {
          headers: { cookie: 'access_token=qualquer' },
        })
      )

      expect(redirectTarget(response)).toBe(`${TICKET_FORM_BASE_URL}/ouvidoria`)
    })

    test('/solicitacoes/[id]/ouvidoria não é afetada pelo redirect', async () => {
      vi.stubEnv('FEATURE_SALESFORCE', 'true')

      const response = await middleware(
        requestFor('/solicitacoes/RIO-123/ouvidoria')
      )

      expect(redirectTarget(response)).not.toBe(
        `${TICKET_FORM_BASE_URL}/ouvidoria`
      )
    })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test.each(['/termos-de-uso', '/termos-de-uso/prefrio-site'])(
    '%s abre sem login',
    async path => {
      const response = await middleware(requestFor(path))

      expect(redirectTarget(response)).toBeNull()
    }
  )
})

describe('middleware — CSP do VLibras', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('a rota pública libera o iframe do widget em frame-src', async () => {
    const response = await middleware(requestFor('/'))
    const csp = response?.headers.get('Content-Security-Policy') ?? ''
    const frameSrc = csp
      .split(';')
      .find(directive => directive.includes('frame-src'))

    expect(frameSrc).toContain('https://vlibras.gov.br')
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/)
  })

  test('a rota pública envia Permissions-Policy e CORP, sem COOP', async () => {
    const response = await middleware(requestFor('/'))

    expect(response?.headers.get('Permissions-Policy')).toBe(
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
    )
    expect(response?.headers.get('Cross-Origin-Resource-Policy')).toBe(
      'same-site'
    )
    expect(response?.headers.get('Cross-Origin-Opener-Policy')).toBeNull()
  })

  test('não libera ferramentas de terceiros removidas (Hotjar, iframe do GTM)', async () => {
    const response = await middleware(requestFor('/'))
    const csp = response?.headers.get('Content-Security-Policy') ?? ''
    const frameSrc = csp
      .split(';')
      .find(directive => directive.includes('frame-src'))

    expect(csp).not.toMatch(/hotjar/i)
    expect(frameSrc).not.toContain('googletagmanager.com')
    // O gtag.js do Google Analytics continua vindo do googletagmanager.com.
    expect(csp).toMatch(/connect-src[^;]*https:\/\/www\.googletagmanager\.com/)
  })

  test('libera a origem do logout do 1746 em connect-src quando configurada', async () => {
    vi.stubEnv(
      'NEXT_PUBLIC_1746_LOGOUT_URL',
      'https://1746.pref.rio/solicitacaovforcesite/secur/logout.jsp'
    )

    const response = await middleware(requestFor('/'))
    const csp = response?.headers.get('Content-Security-Policy') ?? ''
    const connectSrc = csp
      .split(';')
      .find(directive => directive.includes('connect-src'))

    expect(connectSrc).toContain('https://1746.pref.rio')
  })

  test('token inválido na home ainda envia os cabeçalhos', async () => {
    const request = requestFor('/')
    request.cookies.set('access_token', 'nao-e-jwt')

    const response = await middleware(request)

    expect(redirectTarget(response)).toContain('/sessao-expirada')
    expect(response?.headers.get('Permissions-Policy')).toBe(
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
    )
    expect(response?.headers.get('Cross-Origin-Resource-Policy')).toBe(
      'same-site'
    )
  })
})

describe('middleware — CSP das fontes do plugin de acessibilidade', () => {
  function fontSrcSources(csp: string): string[] {
    const directive = csp
      .split(';')
      .map(part => part.trim())
      .find(part => part.startsWith('font-src '))
    return directive ? directive.split(/\s+/).slice(1) : []
  }

  // URLs de todas as declarações @font-face do CSS do plugin (o mesmo CSS publicado no bucket).
  function fontFaceUrls(css: string): string[] {
    const blocks = css.match(/@font-face\s*{[^}]*}/g) ?? []
    return blocks.flatMap(block =>
      [...block.matchAll(/url\(\s*['"]?(https?:\/\/[^'")\s]+)['"]?\s*\)/g)].map(
        match => match[1]
      )
    )
  }

  test('toda fonte declarada pelo plugin é permitida em font-src', async () => {
    const response = await middleware(requestFor('/'))
    const sources = fontSrcSources(
      response?.headers.get('Content-Security-Policy') ?? ''
    )
    const urls = fontFaceUrls(CSS)

    expect(urls.length).toBeGreaterThan(0)
    for (const url of urls) {
      expect(sources).toContain(new URL(url).origin)
    }
  })

  test('a fonte OpenDyslexic do jsDelivr (DEV-138) continua permitida', async () => {
    const response = await middleware(requestFor('/'))
    const sources = fontSrcSources(
      response?.headers.get('Content-Security-Policy') ?? ''
    )

    expect(sources).toContain('https://cdn.jsdelivr.net')
  })
})

describe('middleware — menus por módulo absorvidos pelo menu global', () => {
  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/auth/callback'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test.each([
    // DEV-932: a rota /menu virou diálogo de novo (PR #885); a URL antiga não
    // pode cair no login do Keycloak.
    ['/menu', '/'],
    ['/servicos/cursos/opcoes', '/servicos/cursos'],
    ['/servicos/trabalho/menu', '/servicos/trabalho'],
  ])('%s responde 308 para %s', async (from, to) => {
    const response = await middleware(requestFor(from))

    expect(response?.status).toBe(308)
    expect(new URL(redirectTarget(response) ?? '').pathname).toBe(to)
  })

  test('/menu redireciona para / também com login', async () => {
    const request = requestFor('/menu')
    request.cookies.set('access_token', 'token')

    const response = await middleware(request)

    expect(response?.status).toBe(308)
    expect(new URL(redirectTarget(response) ?? '').pathname).toBe('/')
  })

  test('mantém a query string no redirect', async () => {
    const response = await middleware(
      requestFor('/servicos/trabalho/menu?utm_source=app')
    )

    const target = new URL(redirectTarget(response) ?? '')
    expect(target.pathname).toBe('/servicos/trabalho')
    expect(target.searchParams.get('utm_source')).toBe('app')
  })

  test.each([
    '/servicos/cursos',
    '/servicos/trabalho',
    '/servicos/trabalho/menu-de-vagas',
    // A página antiga de termos continua existindo (fonte do texto v1.0).
    '/servicos/trabalho/termos-de-uso',
  ])('%s não é redirecionada', async path => {
    const response = await middleware(requestFor(path))

    expect(response?.status).not.toBe(308)
    expect(redirectTarget(response)).toBeNull()
  })
})

// PREF-768: o Cloud CDN não separa a entrada de cache por cookie. Uma página que manda o
// visitante sem login para o Keycloak não pode sair com `Cache-Control: public`, senão quem
// volta do callback já logado recebe o mesmo redirecionamento e fica num loop de login.
describe('middleware — páginas que exigem login sob rotas públicas (PREF-768)', () => {
  const validToken = [
    'eyJhbGciOiJIUzI1NiJ9',
    btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })),
    'assinatura',
  ].join('.')

  beforeEach(() => {
    vi.stubEnv('FEATURE_SALESFORCE', 'true')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/auth/callback'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const loginRequiredPaths = [
    '/servicos/trabalho/minhas-candidaturas',
    '/servicos/trabalho/curriculo',
    '/servicos/trabalho/abc-123/inscricao',
    '/servicos/cursos/meus-cursos',
    '/servicos/cursos/certificados',
    '/servicos/cursos/confirmar-informacoes/curso-de-python',
    '/servicos/cursos/curso-de-python/trocar-turma',
    '/solicitacoes/RIO-123/ouvidoria',
  ]

  test.each(loginRequiredPaths)(
    '%s sem login responde 307 para o Keycloak, fora do cache',
    async path => {
      const response = await middleware(requestFor(path))

      expect(response?.status).toBe(307)
      expect(redirectTarget(response)).toContain('auth.example.gov.br')
      expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
    }
  )

  test('preserva caminho e query para voltar depois do login', async () => {
    const response = await middleware(
      requestFor(
        '/servicos/cursos/confirmar-informacoes/curso-de-python?classId=42'
      )
    )

    const { cookie } = oauthStateOf(response)
    expect(cookie?.returnPath).toBe(
      '/servicos/cursos/confirmar-informacoes/curso-de-python?classId=42'
    )
  })

  test.each(loginRequiredPaths)(
    '%s com login segue para a página sem cache público',
    async path => {
      const request = requestFor(path)
      request.cookies.set('access_token', validToken)

      const response = await middleware(request)

      expect(redirectTarget(response)).toBeNull()
      expect(response?.headers.get('Cache-Control')).toBeNull()
    }
  )

  test('token expirado numa página que exige login passa pela renovação', async () => {
    const request = requestFor('/servicos/cursos/meus-cursos')
    request.cookies.set('access_token', 'nao-e-jwt')

    const response = await middleware(request)

    expect(redirectTarget(response)).toContain('/sessao-expirada')
  })

  test.each([
    '/servicos/trabalho',
    '/servicos/trabalho/abc-123',
    '/servicos/cursos',
    '/servicos/cursos/curso-de-python',
    '/servicos/cursos/confirmar-informacoes',
    '/solicitacoes/RIO-123',
  ])('%s continua pública e com cache público', async path => {
    const response = await middleware(requestFor(path))

    expect(redirectTarget(response)).toBeNull()
    expect(response?.headers.get('Cache-Control')).toBe(
      'public, max-age=120, stale-while-revalidate=300'
    )
  })

  test.each(['/solicitacoes', '/servicos/mei/abrir-empresa/proposta'])(
    '%s é pública, mas a resposta sem login não vai para o cache público',
    async path => {
      const response = await middleware(requestFor(path))

      expect(redirectTarget(response)).toBeNull()
      expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
    }
  )
})

describe('middleware — /encerrar-sessao', () => {
  const validToken = [
    'eyJhbGciOiJIUzI1NiJ9',
    btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })),
    'assinatura',
  ].join('.')

  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/auth/callback'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('sem login não redireciona para o Keycloak e fica fora do cache', async () => {
    const response = await middleware(requestFor('/encerrar-sessao'))

    expect(redirectTarget(response)).toBeNull()
    expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
  })

  test('com login segue para a página, sem cache público', async () => {
    const request = requestFor('/encerrar-sessao')
    request.cookies.set('access_token', validToken)

    const response = await middleware(request)

    expect(redirectTarget(response)).toBeNull()
    expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
  })

  test('token expirado não passa pela renovação nem pela sessão expirada', async () => {
    const request = requestFor('/encerrar-sessao')
    request.cookies.set('access_token', 'nao-e-jwt')

    const response = await middleware(request)

    expect(redirectTarget(response)).toBeNull()
    expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
  })

  test('ignora a query string e não redireciona para fora', async () => {
    const response = await middleware(
      requestFor('/encerrar-sessao?redirect=https://evil.example')
    )

    expect(redirectTarget(response)).toBeNull()
    expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
  })
})

describe('middleware — state do OAuth no redirect de login (DEV-1103)', () => {
  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL',
      'https://auth.example.gov.br/realms/idrio/protocol/openid-connect'
    )
    vi.stubEnv('NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID', 'test-client')
    vi.stubEnv(
      'NEXT_PUBLIC_IDENTIDADE_CARIOCA_REDIRECT_URI',
      'http://localhost:3000/api/auth/callback/keycloak'
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('página protegida sem login: 307 ao /auth com state aleatório e o mesmo valor no cookie httpOnly', async () => {
    const response = await middleware(requestFor('/meu-perfil'))

    expect(response?.status).toBe(307)
    const location = new URL(redirectTarget(response) ?? '')
    expect(location.host).toBe('auth.example.gov.br')
    expect(location.pathname).toBe('/realms/idrio/protocol/openid-connect/auth')
    expect(location.searchParams.get('client_id')).toBe('test-client')
    expect(location.searchParams.get('response_type')).toBe('code')
    expect(location.searchParams.get('scope')).toBe('openid')

    const { queryState, cookie } = oauthStateOf(response)
    expect(isWellFormedOAuthState(queryState)).toBe(true)
    expect(cookie?.state).toBe(queryState)
    expect(cookie?.returnPath).toBe('/meu-perfil')

    const setCookie = response?.headers.get('set-cookie') ?? ''
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=lax/i)
    expect(setCookie).toMatch(/Max-Age=1800/i)
    expect(setCookie).toMatch(/Path=\//)
    expect(response?.headers.get('Cache-Control')).toBe('private, no-store')
  })

  test('cada ida ao login gera um state diferente', async () => {
    const first = oauthStateOf(await middleware(requestFor('/meu-perfil')))
    const second = oauthStateOf(await middleware(requestFor('/meu-perfil')))

    expect(first.queryState).not.toBe(second.queryState)
  })

  test('o state da URL não é a página de volta (não é previsível)', async () => {
    const { queryState } = oauthStateOf(
      await middleware(requestFor('/meu-perfil'))
    )

    expect(queryState).not.toContain('meu-perfil')
    expect(decodeURIComponent(queryState ?? '')).not.toBe('/meu-perfil')
  })

  test('cookie de state íntegro de um login em andamento é reaproveitado e renovado', async () => {
    const first = await middleware(requestFor('/meu-perfil'))
    const firstState = oauthStateOf(first).queryState

    const request = requestFor('/carteira/pet')
    request.cookies.set(
      getOAuthStateCookieName(),
      first?.cookies.get(getOAuthStateCookieName())?.value ?? ''
    )
    const second = await middleware(request)

    const { queryState, cookie } = oauthStateOf(second)
    expect(queryState).toBe(firstState)
    expect(cookie?.state).toBe(firstState)
    expect(cookie?.returnPath).toBe('/carteira/pet')
  })

  test('cookie de state malformado é descartado e vira um state novo', async () => {
    const request = requestFor('/meu-perfil')
    request.cookies.set(getOAuthStateCookieName(), 'lixo')

    const { queryState, cookie } = oauthStateOf(await middleware(request))

    expect(isWellFormedOAuthState(queryState)).toBe(true)
    expect(cookie?.state).toBe(queryState)
  })

  test('página de volta que não é caminho do app não vai para o cookie', async () => {
    // `new URL('//host/x', base)` trocaria o host; o caminho com barra dupla
    // precisa vir inteiro na URL da requisição.
    const response = await middleware(
      new NextRequest('http://localhost:3000//evil.example/meu-perfil')
    )

    expect(response?.status).toBe(307)
    expect(oauthStateOf(response).cookie?.returnPath).toBeNull()
  })

  test('em produção o cookie é __Host-, Secure e sem Domain', async () => {
    vi.stubEnv('NODE_ENV', 'production')

    const response = await middleware(requestFor('/meu-perfil'))

    const setCookie = response?.headers.get('set-cookie') ?? ''
    expect(setCookie).toMatch(/^__Host-oauth_state=/)
    expect(setCookie).toMatch(/Secure/i)
    expect(setCookie).toMatch(/Path=\//)
    expect(setCookie).not.toMatch(/Domain=/i)
  })
})
