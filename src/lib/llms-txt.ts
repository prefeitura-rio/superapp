import { TICKET_FORM_BASE_URL } from '@/constants/url'
import { COOKIE_POLICY_ROUTE } from '@/lib/cookie-consent/consent'

/**
 * Conteúdo do `/llms.txt` (https://llmstxt.org): um resumo em Markdown do
 * Pref.Rio, com links para as páginas públicas, para agentes e modelos de
 * linguagem entenderem o site sem varrer o HTML.
 *
 * O formato exige um H1 com o nome do site; o resto é opcional. O Lighthouse
 * (categoria "Navegação agêntica") reprova o arquivo sem H1 ou sem links.
 *
 * Só entram páginas públicas, as mesmas do mapa do site. As que exigem login
 * são citadas no texto, sem link, porque o agente cairia na tela de login.
 */

interface LlmsTxtCategory {
  name: string
  categorySlug: string
}

export interface LlmsTxtInput {
  /** Origem absoluta do ambiente, sem barra final (ex.: `https://pref.rio`). */
  baseUrl: string
  categories: LlmsTxtCategory[]
  /** `FEATURE_SALESFORCE`: Carta de serviços, Termos de uso e solicitações. */
  salesforce: boolean
}

interface LlmsTxtLink {
  title: string
  href: string
  /** Opcional pela especificação: `- [título](url): notas`. */
  notes?: string
}

function link({ title, href, notes }: LlmsTxtLink, baseUrl: string): string {
  const url = href.startsWith('http') ? href : `${baseUrl}${href}`
  return notes ? `- [${title}](${url}): ${notes}` : `- [${title}](${url})`
}

function section(
  title: string,
  links: LlmsTxtLink[],
  baseUrl: string
): string[] {
  if (links.length === 0) return []
  return [`## ${title}`, '', ...links.map(l => link(l, baseUrl)), '']
}

export function buildLlmsTxt({
  baseUrl,
  categories,
  salesforce,
}: LlmsTxtInput): string {
  const base = baseUrl.replace(/\/+$/, '')

  const servicos: LlmsTxtLink[] = [
    {
      title: 'Todos os serviços',
      href: '/servicos',
      notes: 'lista de categorias de serviços da Prefeitura',
    },
    ...categories.map(category => ({
      title: category.name,
      // O slug da API pode ter espaços ("licencas e alvaras"): sem codificar,
      // o link Markdown quebra.
      href: `/servicos/categoria/${encodeURIComponent(category.categorySlug)}`,
    })),
  ]

  const oportunidades: LlmsTxtLink[] = [
    {
      title: 'Cursos',
      href: '/servicos/cursos',
      notes:
        'cursos gratuitos oferecidos pela Prefeitura, com inscrição online',
    },
    {
      title: 'Trabalho',
      href: '/servicos/trabalho',
      notes: 'vagas de emprego divulgadas pela Prefeitura',
    },
  ]

  const atendimento: LlmsTxtLink[] = salesforce
    ? [
        {
          title: 'Consulta de protocolo',
          href: '/consulta-protocolo',
          notes:
            'acompanhamento de uma solicitação ao 1746 pelo número do protocolo, sem login',
        },
        {
          title: 'Ouvidoria',
          href: `${TICKET_FORM_BASE_URL}/ouvidoria`,
          notes: 'reclamações, denúncias, sugestões e elogios à Prefeitura',
        },
        {
          title: 'Lei de Acesso à Informação',
          href: `${TICKET_FORM_BASE_URL}/lai`,
          notes: 'pedidos de informação pública',
        },
      ]
    : []

  const informacoes: LlmsTxtLink[] = [
    ...(salesforce
      ? [
          {
            title: 'Carta de serviços',
            href: '/carta-de-servicos',
            notes:
              'descrição de cada serviço: o que é, quem pode pedir, prazos e como solicitar',
          },
        ]
      : []),
    {
      title: 'Perguntas frequentes',
      href: '/faq',
      notes: 'dúvidas comuns sobre o Pref.Rio e a conta de acesso',
    },
    {
      title: 'Mapa do site',
      href: '/mapa-do-site',
      notes: 'todas as páginas públicas, organizadas por assunto',
    },
  ]

  const opcional: LlmsTxtLink[] = [
    ...(salesforce
      ? [
          {
            title: 'Termos de uso e política de privacidade',
            href: '/termos-de-uso',
            notes: 'regras de uso do Pref.Rio e tratamento de dados pessoais',
          },
        ]
      : []),
    {
      title: 'Política de cookies',
      href: COOKIE_POLICY_ROUTE,
      notes: 'cookies usados pelo site e como mudar a escolha',
    },
    {
      title: 'A Prefeitura',
      href: 'https://prefeitura.rio',
      notes: 'site institucional da Prefeitura do Rio',
    },
  ]

  return [
    '# Pref.Rio',
    '',
    '> Portal de serviços da Prefeitura do Rio de Janeiro para o cidadão. Reúne informações sobre os serviços municipais, solicitações ao 1746, cursos gratuitos e vagas de trabalho.',
    '',
    'O conteúdo está em português do Brasil. Algumas áreas exigem login com a conta gov.br: carteira de documentos digitais, Minhas solicitações, currículo e inscrições em cursos e vagas.',
    '',
    ...section('Serviços', servicos, base),
    ...section('Oportunidades', oportunidades, base),
    ...section('Atendimento', atendimento, base),
    ...section('Informações', informacoes, base),
    ...section('Optional', opcional, base),
  ].join('\n')
}
