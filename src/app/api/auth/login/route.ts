import { type NextRequest, NextResponse } from 'next/server'
import { isSpeculativeRequest } from '@/lib/auth-logout'
import { redirectToKeycloakLogin } from '@/lib/keycloak-login'
import { sanitizeReturnPath } from '@/lib/oauth-state'

/**
 * Requisição interna do roteador do Next.js (`RSC: 1`, `Next-Router-Prefetch`):
 * um `<Link>` ou um `redirect()` de página, durante uma navegação do app, tenta
 * abrir esta rota como se fosse uma página. Ela não é: a resposta é um redirect
 * para outro site.
 */
function isNextRouterRequest(request: NextRequest): boolean {
  return (
    request.headers.has('rsc') || request.headers.has('next-router-prefetch')
  )
}

/**
 * `GET /api/auth/login?returnUrl=/pagina`: começa o login na Identidade
 * Carioca. Grava um `state` aleatório num cookie httpOnly de vida curta (junto
 * da página de volta, que só vale se for caminho do próprio app) e redireciona
 * ao Keycloak com esse `state`. O callback só conclui o login quando o `state`
 * da URL é o do cookie (DEV-1103).
 *
 * Todas as páginas e botões que pedem login apontam para cá (`buildAuthUrl`).
 *
 * Requisições que não são a navegação do usuário não gravam cookie nem
 * redirecionam, porque não podem trocar o `state` de um login em andamento:
 * - pré-carregamento do navegador (prefetch/prerender): 503, fora de 2xx
 *   porque o Chrome guarda um prefetch 2xx e o reaproveita na navegação real;
 * - requisição do roteador do Next.js: 204. Como não é uma resposta de página,
 *   o Next descarta a navegação interna e abre esta mesma URL por navegação
 *   completa, que aí sim redireciona ao Keycloak.
 */
export async function GET(request: NextRequest) {
  if (isSpeculativeRequest(request)) {
    return new NextResponse(null, {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  if (isNextRouterRequest(request)) {
    return new NextResponse(null, {
      status: 204,
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  return redirectToKeycloakLogin(
    request,
    sanitizeReturnPath(request.nextUrl.searchParams.get('returnUrl'))
  )
}
