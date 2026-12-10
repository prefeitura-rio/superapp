import { SpanStatusCode, trace } from '@opentelemetry/api'
import {
  type MiddlewareConfig,
  type NextRequest,
  NextResponse,
} from 'next/server'
import { isPreviewCartaServicosEnabled } from '@/constants/venvs'
import { TICKET_FORM_BASE_URL } from './constants/url'
import { applySecurityHeaders, handleExpiredToken, isJwtExpired } from './lib'
import { get1746LogoutOrigin } from './lib/1746-logout'
import {
  isSalesforceServicesEnabled,
  isSapucaiAcessivelEnabled,
} from './lib/feature-flags'
import { redirectToKeycloakLogin } from './lib/keycloak-login'

const publicRoutes = [
  { path: '/', whenAuthenticated: 'next' },
  { path: '/faq', whenAuthenticated: 'next' },
  { path: '/faq/*', whenAuthenticated: 'next' },
  { path: '/busca/*', whenAuthenticated: 'next' },
  { path: '/servicos/*', whenAuthenticated: 'next' },
  { path: '/carta-de-servicos', whenAuthenticated: 'next' },
  { path: '/carta-de-servicos/*', whenAuthenticated: 'next' },
  { path: '/ouvidoria/*', whenAuthenticated: 'next' },
  { path: '/consulta-protocolo', whenAuthenticated: 'next' },
  { path: '/sapucai-acessivel', whenAuthenticated: 'next' },
  { path: '/sapucai-acessivel/*', whenAuthenticated: 'next' },
  { path: '/solicitacoes', whenAuthenticated: 'next' },
  { path: '/solicitacoes/*', whenAuthenticated: 'next' },
  { path: '/autenticacao-necessaria/carteira', whenAuthenticated: 'redirect' },
  { path: '/manifest.json', whenAuthenticated: 'next' },
  { path: '/sessao-expirada', whenAuthenticated: 'next' },
  // O bloco mais abaixo responde a rota de fato (no-store, sem checar o JWT).
  // A entrada aqui registra que ela é pública nos dois estados de login.
  { path: '/encerrar-sessao', whenAuthenticated: 'next' },
  { path: '/politicas-de-uso-de-cookies', whenAuthenticated: 'next' },
  { path: '/termos-de-uso', whenAuthenticated: 'next' },
  { path: '/termos-de-uso/*', whenAuthenticated: 'next' },
  { path: '/mapa-do-site', whenAuthenticated: 'next' },
] as const

/**
 * Páginas sob `/servicos/*` e `/solicitacoes/*` que só existem com login.
 * Elas saem do curinga público e são tratadas como protegidas: o visitante
 * sem login recebe daqui um 307 para o Keycloak, que não fica em cache.
 *
 * Sem isso, a página respondia 200 com meta refresh para o login e levava o
 * `Cache-Control: public` das rotas públicas. O Cloud CDN, cuja chave de cache
 * não inclui cookies, servia esse redirecionamento a quem já tinha feito
 * login, e o usuário ficava preso num loop de login (PREF-768).
 *
 * Ao criar uma página sob esses curingas que exija login no servidor
 * (`redirect(buildAuthUrl(...))`), incluí-la aqui. `[param]` casa com um
 * segmento qualquer.
 */
const loginRequiredRoutes = [
  '/servicos/trabalho/minhas-candidaturas',
  '/servicos/trabalho/curriculo',
  '/servicos/trabalho/[id]/inscricao',
  '/servicos/cursos/meus-cursos',
  '/servicos/cursos/certificados',
  '/servicos/cursos/confirmar-informacoes/[slug]',
  '/servicos/cursos/[slug]/trocar-turma',
  '/solicitacoes/[id]/ouvidoria',
] as const

/**
 * Páginas públicas cuja resposta sem login muda conforme o usuário (redireciona
 * para outro lugar quando não há login). Não podem ir para o cache público:
 * respondem `private, no-store` mesmo sem cookie (PREF-768).
 */
const noPublicCacheRoutes = [
  '/solicitacoes',
  '/servicos/mei/[slug]/proposta',
] as const

/**
 * Rotas antigas que deixaram de existir. 308 porque podem estar salvas ou
 * divulgadas: os menus por módulo foram absorvidos pelo menu global.
 */
const legacyRedirects: Record<string, string> = {
  '/menu': '/',
  '/servicos/cursos/opcoes': '/servicos/cursos',
  '/servicos/trabalho/menu': '/servicos/trabalho',
}

const oportunidadesCariocasLegacyPaths = [
  '/oportunidadescariocas',
  '/oportunidades-cariocas',
  '/oportunidades.cariocas',
] as const

function matchRoute(pathname: string, routePath: string): boolean {
  // Handle exact match
  if (routePath === pathname) {
    return true
  }

  // Handle wildcard match (ending with /*)
  if (routePath.endsWith('/*')) {
    const baseRoute = routePath.slice(0, -2) // Remove /*
    return pathname.startsWith(`${baseRoute}/`) || pathname === baseRoute
  }

  return false
}

/** Casa o caminho com um padrão em que `[param]` vale por um segmento. */
function matchPattern(pathname: string, pattern: string): boolean {
  const pathSegments = pathname.replace(/\/+$/, '').split('/')
  const patternSegments = pattern.split('/')

  return (
    pathSegments.length === patternSegments.length &&
    patternSegments.every((segment, index) =>
      segment.startsWith('[') && segment.endsWith(']')
        ? pathSegments[index] !== ''
        : segment === pathSegments[index]
    )
  )
}

export async function middleware(request: NextRequest) {
  const tracer = trace.getTracer('citizen-portal-middleware', '0.1.0')

  return tracer.startActiveSpan('middleware.request', async span => {
    try {
      const path = request.nextUrl.pathname
      span.setAttribute('http.route', path)
      span.setAttribute('http.method', request.method)

      // Generate nonce for CSP
      const nonce = Buffer.from(crypto.randomUUID()).toString('base64')

      // Define CSP header with nonce support
      const isDevelopment = process.env.NODE_ENV === 'development'

      // SHA256 hashes for inline scripts
      const scriptHashes = [
        'sha256-UnthrFpGFotkvMOTp/ghVMSXoZZj9Y6epaMsaBAbUtg=',
        'sha256-TtbCxulSBIRcXKJGEUTNzReCryzD01lKLU4IQV8Ips0=',
        'sha256-QaDv8TLjywIM3mKcA73bK0btmqNpUfcuwzqZ4U9KTsk=',
        'sha256-J9cZHZf5nVZbsm7Pqxc8RsURv1AIXkMgbhfrZvoOs/A=',
        'sha256-2i23VGwSXeIneeXADlx8fVlrTbTxqR0AZWE0FIC+FDM=',
      ]

      const scriptSrcDirectives = [
        "'self'",
        `'nonce-${nonce}'`,
        "'strict-dynamic'",
        "'wasm-unsafe-eval'",
        ...scriptHashes.map(hash => `'${hash}'`),
        ...(isDevelopment ? ["'unsafe-eval'"] : []),
      ]

      // Origem do logout do 1746 (Salesforce). Em staging, `*.app.dados.rio`
      // já cobre; em produção precisamos liberar `https://1746.pref.rio`.
      const logout1746Origin = get1746LogoutOrigin()
      const connectSrc1746 = logout1746Origin ? ` ${logout1746Origin}` : ''

      const cspHeader = `
  default-src 'self' https://*.apps.rio.gov.br/ https://storage.googleapis.com;
  script-src ${scriptSrcDirectives.join(' ')} https://storage.googleapis.com https://vlibras.gov.br https://cdn.jsdelivr.net;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  img-src 'self' blob: data: https://*.google-analytics.com https://*.googletagmanager.com https://www.googletagmanager.com https://flagcdn.com https://*.doubleclick.net https://*.apps.rio.gov.br https://storage.googleapis.com https://vlibras.gov.br https://cdn.jsdelivr.net;
  font-src 'self' data: https://fonts.gstatic.com https://fonts.googleapis.com https://vlibras.gov.br https://cdn.jsdelivr.net https://storage.googleapis.com;
  connect-src 'self' blob: https://*.google.com/ https://www.google.com/* https://*.acesso.gov.br/ https://auth-idriohom.apps.rio.gov.br/ https://id-staging.rio.gov.br/ https://id.rio.gov.br/ https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.googletagmanager.com https://*.doubleclick.net https://*.app.dados.rio https://storage.googleapis.com https://rio-queue.dados.rio https://cdn.jsdelivr.net https://vlibras.gov.br https://*.vlibras.gov.br${connectSrc1746};
  frame-src 'self' https://*.google.com/ https://www.google.com/* https://*.acesso.gov.br/ https://*.doubleclick.net https://vlibras.gov.br;
  media-src 'self' https://storage.googleapis.com data: blob:;

  object-src 'none';
  base-uri 'self';
  form-action 'self' https://*.acesso.gov.br/ https://*.google-analytics.com https://*.googletagmanager.com https://www.googletagmanager.com https://www.googletagmanager.com/* https://flagcdn.com https://*.doubleclick.net;
  frame-ancestors 'self' https://*.acesso.gov.br/;
  upgrade-insecure-requests;
`.trim()

      // Clean up CSP header
      const contentSecurityPolicyHeaderValue = cspHeader
        .replace(/\s{2,}/g, ' ')
        .trim()

      // Parse the feature flag as a comma-separated list of enabled services.
      // When the flag is 'false' (or absent), all services are visible (staging/dev).
      // In production, only services listed in the flag are enabled.
      // Examples: 'cursos' | 'cursos,empregos' | 'cursos,empregos,mei,cadmicro'
      const _featureFlag = process.env.NEXT_PUBLIC_FEATURE_FLAG ?? 'false'
      const _isProduction = _featureFlag !== 'false'

      // Block access to "mei" routes when MEI is not in the enabled services list
      // Only block routes where "mei" is a complete path segment (e.g., /mei, /servicos/mei)
      // This prevents blocking routes like "meio ambiente" which contains "mei" as a substring
      if (_isProduction && !_featureFlag.split(',').includes('mei')) {
        const pathSegments = path.split('/').filter(Boolean)
        const hasMeiSegment = pathSegments.some(segment => segment === 'mei')

        if (hasMeiSegment) {
          const url = request.nextUrl.clone()
          url.pathname = '/not-found'

          const response = NextResponse.rewrite(url)
          applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
          return response
        }
      }

      // Block access to "trabalho" and "empresas" routes when Empregos is not enabled
      if (_isProduction && !_featureFlag.split(',').includes('empregos')) {
        const pathSegments = path.split('/').filter(Boolean)
        const hasEmpregosSegment = pathSegments.some(
          segment => segment === 'trabalho' || segment === 'empresas'
        )

        if (hasEmpregosSegment) {
          const url = request.nextUrl.clone()
          url.pathname = '/not-found'

          const response = NextResponse.rewrite(url)
          applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
          return response
        }
      }

      // Block access to "cadmicro" routes when CadMicro is not in the enabled services list
      // Only block routes where "cadmicro" is a complete path segment (e.g., /carteira/cadmicro)
      if (_isProduction && !_featureFlag.split(',').includes('cadmicro')) {
        const pathSegments = path.split('/').filter(Boolean)
        const hasCadmicroSegment = pathSegments.some(
          segment => segment === 'cadmicro'
        )

        if (hasCadmicroSegment) {
          const url = request.nextUrl.clone()
          url.pathname = '/not-found'

          const response = NextResponse.rewrite(url)
          applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
          return response
        }
      }

      // Legacy URLs: telas que deixaram de existir (menus por módulo)
      const legacyRedirect = legacyRedirects[path]
      if (legacyRedirect) {
        const url = request.nextUrl.clone()
        url.pathname = legacyRedirect

        const response = NextResponse.redirect(url, 308)
        response.headers.set(
          'Content-Security-Policy',
          contentSecurityPolicyHeaderValue
        )
        return response
      }

      // Legacy URLs: Oportunidades Cariocas → serviços de trabalho
      for (const legacyPath of oportunidadesCariocasLegacyPaths) {
        if (path === legacyPath || path.startsWith(`${legacyPath}/`)) {
          const url = request.nextUrl.clone()
          url.pathname =
            path === legacyPath
              ? '/servicos/trabalho'
              : `/servicos/trabalho${path.slice(legacyPath.length)}`

          const response = NextResponse.redirect(url, 308)
          applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
          return response
        }
      }

      // Block chamados routes when feature flag is disabled
      const isSalesforceEnabled = isSalesforceServicesEnabled()
      const chamadosRoutes = [
        '/minhas-solicitacoes',
        '/consulta-protocolo',
        '/solicitacoes',
      ]
      const isChamadosRoute = chamadosRoutes.some(
        r => path === r || path.startsWith(`${r}/`)
      )

      const cartaRoutes = ['/carta-de-servicos', '/termos-de-uso']
      const isCartaRoute = cartaRoutes.some(
        r => path === r || path.startsWith(`${r}/`)
      )

      if (!isSalesforceEnabled && (isChamadosRoute || isCartaRoute)) {
        const url = request.nextUrl.clone()
        url.pathname = '/not-found'
        const response = NextResponse.rewrite(url)
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        return response
      }

      // Com a integração Salesforce ligada, a Ouvidoria vive no formulário do
      // 1746. 307 + no-store: a flag pode ser desligada de novo, então nem o
      // navegador nem o CDN podem guardar esse redirecionamento.
      const isOuvidoriaRoute =
        path === '/ouvidoria' || path.startsWith('/ouvidoria/')

      if (isSalesforceEnabled && isOuvidoriaRoute) {
        const response = NextResponse.redirect(
          `${TICKET_FORM_BASE_URL}/ouvidoria`,
          307
        )
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        response.headers.set('Cache-Control', 'private, no-store')
        return response
      }

      // Block Dívida Ativa routes when the feature flag is disabled.
      // Boolean flag (not the NEXT_PUBLIC_FEATURE_FLAG allowlist) because the allowlist means
      // "everything visible" when it is 'false', which is its value in dev and staging.
      //
      // The module lives at /divida-ativa (not under /servicos) on purpose: /servicos/* is in
      // publicRoutes, so anything below it is public regardless of the folder it sits in.
      // Outside the allowlist the middleware forces login for the whole module.
      const isDividaAtivaEnabled =
        process.env.NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA === 'true'
      const dividaAtivaRoute = '/divida-ativa'
      const isDividaAtivaRoute =
        path === dividaAtivaRoute || path.startsWith(`${dividaAtivaRoute}/`)

      if (!isDividaAtivaEnabled && isDividaAtivaRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/not-found'

        const response = NextResponse.rewrite(url)
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        return response
      }

      // Before any auth handling, so logged-in and anonymous citizens get the same not-found.
      const sapucaiAcessivelRoute = '/sapucai-acessivel'
      const isSapucaiAcessivelRoute =
        path === sapucaiAcessivelRoute ||
        path.startsWith(`${sapucaiAcessivelRoute}/`)

      if (isSapucaiAcessivelRoute && !isSapucaiAcessivelEnabled()) {
        const url = request.nextUrl.clone()
        url.pathname = '/not-found'

        const response = NextResponse.rewrite(url)
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        return response
      }

      // FUTURE: cadastro de pet — rota desativada até a feature entrar no ar
      if (
        path === '/carteira/pet/adicionar' ||
        path.startsWith('/carteira/pet/adicionar/')
      ) {
        const url = request.nextUrl.clone()
        url.pathname = '/not-found'

        const response = NextResponse.rewrite(url)
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        return response
      }

      const isLoginRequired = loginRequiredRoutes.some(pattern =>
        matchPattern(path, pattern)
      )
      const publicRoute = isLoginRequired
        ? undefined
        : publicRoutes.find(route => matchRoute(path, route.path))
      const authToken = request.cookies.get('access_token')
      const refreshToken = request.cookies.get('refresh_token')

      span.setAttribute('route.public', !!publicRoute)
      span.setAttribute('auth.has_token', !!authToken)
      span.setAttribute('auth.has_refresh_token', !!refreshToken)

      // Log cookie status for debugging auth issues
      if (!authToken && !publicRoute) {
        console.warn('[AUTH_MIDDLEWARE] No access token for protected route', {
          path,
          hasRefreshToken: !!refreshToken,
          allCookies: request.cookies.getAll().map(c => c.name),
        })
      }

      // Set up request headers with nonce and CSP
      const requestHeaders = new Headers(request.headers)
      requestHeaders.set('x-nonce', nonce)
      requestHeaders.set(
        'Content-Security-Policy',
        contentSecurityPolicyHeaderValue
      )

      // Preview shell has no service payload. Keep it out of the public cache
      // and out of search indexes. The draft arrives later via postMessage.
      if (
        path === '/servicos/preview' ||
        path.startsWith('/servicos/preview/')
      ) {
        if (!isPreviewCartaServicosEnabled()) {
          const url = request.nextUrl.clone()
          url.pathname = '/not-found'
          const response = NextResponse.rewrite(url)
          applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
          span.setStatus({ code: SpanStatusCode.OK })
          span.end()
          return response
        }

        requestHeaders.set('x-service-preview', '1')
        const response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        })
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        response.headers.set('X-Robots-Tag', 'noindex, nofollow')
        response.headers.set('Referrer-Policy', 'no-referrer')
        response.headers.set('Cache-Control', 'private, no-store')
        span.setStatus({ code: SpanStatusCode.OK })
        span.end()
        return response
      }

      // Logout disparado pelo Liferay, por navegação de topo. Pública com ou
      // sem cookie: sem isso, quem não tem sessão no Pref.Rio seria mandado ao
      // login e a sessão SSO do Keycloak renasceria. Fica fora da checagem de
      // JWT expirado para o middleware não renovar o token antes do JavaScript
      // da página encerrar a sessão.
      if (path === '/encerrar-sessao') {
        const response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        })
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        response.headers.set('X-Robots-Tag', 'noindex, nofollow')
        response.headers.set('Cache-Control', 'private, no-store')
        span.setStatus({ code: SpanStatusCode.OK })
        span.end()
        return response
      }

      // Special handling for wallet routes
      if (path === '/carteira') {
        span.addEvent('wallet.route.check')
        if (!authToken) {
          // Unauthenticated user trying to access wallet → redirect to auth required page
          span.addEvent('wallet.redirect.unauthenticated')
          const redirectUrl = request.nextUrl.clone()
          redirectUrl.pathname = '/autenticacao-necessaria/carteira'
          redirectUrl.search = ''
          const response = NextResponse.redirect(redirectUrl)
          applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
          span.setStatus({ code: SpanStatusCode.OK })
          span.end()
          return response
        }
        // Authenticated user accessing wallet → continue normally (will be handled below)
      }

      if (!authToken && publicRoute) {
        span.addEvent('public.route.unauthenticated')
        const response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        })
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        // Cache público (2 min, stale por mais 5) só para páginas cujo HTML
        // sem login é o mesmo para todos: o CDN não separa a entrada por cookie.
        const isPerUserPage = noPublicCacheRoutes.some(pattern =>
          matchPattern(path, pattern)
        )
        response.headers.set(
          'Cache-Control',
          isPerUserPage
            ? 'private, no-store'
            : 'public, max-age=120, stale-while-revalidate=300'
        )
        span.setStatus({ code: SpanStatusCode.OK })
        span.end()
        return response
      }

      // Handle other authenticated cases
      if (
        authToken &&
        publicRoute &&
        publicRoute.whenAuthenticated === 'redirect'
      ) {
        span.addEvent('authenticated.redirect')
        // Handle other authenticated cases
        const redirectUrl = request.nextUrl.clone()
        // If authenticated user tries to access wallet auth page → redirect to actual wallet
        if (path === '/autenticacao-necessaria/carteira') {
          redirectUrl.pathname = '/carteira'
          span.setAttribute('redirect.target', '/carteira')
        } else {
          redirectUrl.pathname = '/'
          span.setAttribute('redirect.target', '/')
        }
        const response = NextResponse.redirect(redirectUrl)
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        span.setStatus({ code: SpanStatusCode.OK })
        span.end()
        return response
      }

      // logged-in-out pages (home, courses and jobs)
      if (
        authToken &&
        publicRoute &&
        (path === '/' || path.startsWith('/servicos/cursos'))
      ) {
        // Checar se o JWT está EXPIRADO
        span.addEvent('jwt.expiration.check')
        if (isJwtExpired(authToken.value)) {
          span.addEvent('jwt.expired')
          const result = await handleExpiredToken(
            request,
            refreshToken?.value,
            requestHeaders,
            contentSecurityPolicyHeaderValue
          )
          span.setStatus({ code: SpanStatusCode.OK })
          span.end()
          return result
        }
      }

      if (authToken && !publicRoute) {
        // Check if JWT is expired
        span.addEvent('protected.route.jwt.check')
        if (isJwtExpired(authToken.value)) {
          span.addEvent('jwt.expired')
          const result = await handleExpiredToken(
            request,
            refreshToken?.value,
            requestHeaders,
            contentSecurityPolicyHeaderValue
          )
          span.setStatus({ code: SpanStatusCode.OK })
          span.end()
          return result
        }

        span.addEvent('protected.route.allowed')
        const response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        })
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        span.setStatus({ code: SpanStatusCode.OK })
        span.end()
        return response
      }

      if (!authToken && !publicRoute) {
        // Capture the original URL (pathname + search params) for post-login redirect
        span.addEvent('unauthenticated.redirect_to_login')
        const returnUrl = `${path}${request.nextUrl.search}`
        span.setAttribute('redirect.return_url', returnUrl)
        // Grava o `state` do OAuth no cookie e redireciona ao Keycloak com ele
        // (DEV-1103). A resposta leva `Set-Cookie`.
        const response = redirectToKeycloakLogin(request, returnUrl)
        applySecurityHeaders(response, contentSecurityPolicyHeaderValue)
        // O redirecionamento para o login nunca pode ser reaproveitado por
        // quem volta do callback já com o cookie (PREF-768).
        response.headers.set('Cache-Control', 'private, no-store')
        span.setStatus({ code: SpanStatusCode.OK })
        span.end()
        return response
      }

      span.setStatus({ code: SpanStatusCode.OK })
      span.end()
    } catch (error) {
      span.recordException(error as Error)
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : 'Unknown error',
      })
      span.end()
      throw error
    }
  })
}

export const config: MiddlewareConfig = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, manifest.json, sitemap.xml, robots.txt (metadata files)
     * - llms.txt e /.well-known/* (arquivos lidos por agentes e robôs; sem o
     *   middleware, `/.well-known/*` sem rota responde 404 em vez do 307 para
     *   o login, que o Lighthouse lia como manifesto ARD inválido)
     * - static assets (images, fonts, pdf worker etc.)
     *
     * Asset estático não pode passar pelo middleware: ele redirecionaria
     * visitantes sem login para a página de auth (307) e sobrescreveria o
     * `Cache-Control` definido em `next.config.ts` (PREF-718). Ao incluir uma
     * nova extensão em `staticAssetExtensions`, incluir aqui também.
     */
    {
      source:
        '/((?!api|_next/static|_next/image|favicon.ico|manifest.json|sitemap.xml|robots.txt|llms.txt|\\.well-known/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|avif|ico|ttf|otf|woff|woff2|mjs)).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
