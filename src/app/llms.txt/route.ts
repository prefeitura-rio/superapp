import { fetchCategories } from '@/lib/categories'
import { isSalesforceServicesEnabled } from '@/lib/feature-flags'
import { buildLlmsTxt } from '@/lib/llms-txt'

/**
 * `/llms.txt`: resumo do Pref.Rio em Markdown para agentes e modelos de
 * linguagem (https://llmstxt.org). O conteúdo está em `src/lib/llms-txt.ts`.
 *
 * Dinâmico porque `FEATURE_SALESFORCE` é lida em runtime e as categorias vêm
 * da API; o CDN guarda a resposta por uma hora.
 */
export async function GET(request: Request) {
  const body = buildLlmsTxt({
    baseUrl: resolveBaseUrl(request),
    categories: await fetchCategories(),
    salesforce: isSalesforceServicesEnabled(),
  })

  return new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}

/**
 * Origem dos links: `NEXT_PUBLIC_HOME_URL` do ambiente (`https://pref.rio/`
 * em produção). Sem ela, a origem da própria requisição.
 */
function resolveBaseUrl(request: Request): string {
  const homeUrl = process.env.NEXT_PUBLIC_HOME_URL?.trim()
  if (homeUrl) {
    try {
      return new URL(homeUrl).origin
    } catch {
      // valor inválido: cai na origem da requisição
    }
  }
  return new URL(request.url).origin
}
