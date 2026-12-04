import { describe, expect, it } from 'vitest'
import { buildLlmsTxt } from './llms-txt'

const CATEGORIES = [
  { name: 'Tributos', categorySlug: 'tributos' },
  // Slug como vem da API, com espaços.
  { name: 'Licenças e Alvarás', categorySlug: 'licencas e alvaras' },
]

function build(overrides: Partial<Parameters<typeof buildLlmsTxt>[0]> = {}) {
  return buildLlmsTxt({
    baseUrl: 'https://pref.rio',
    categories: CATEGORIES,
    salesforce: true,
    ...overrides,
  })
}

/** Links Markdown `[título](url)` do arquivo. */
function links(text: string) {
  return [...text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(m => ({
    title: m[1],
    url: m[2],
  }))
}

describe('buildLlmsTxt', () => {
  // O Lighthouse reprova o llms.txt sem H1 ou sem links.
  it('começa com o H1 do site e um resumo em blockquote', () => {
    const lines = build().split('\n')

    expect(lines[0]).toBe('# Pref.Rio')
    expect(lines.find(l => l.startsWith('> '))).toContain(
      'Prefeitura do Rio de Janeiro'
    )
  })

  it('usa só um H1 e organiza os links em seções H2', () => {
    const text = build()

    expect(text.match(/^# /gm)).toHaveLength(1)
    expect(text.match(/^## .+$/gm)).toEqual([
      '## Serviços',
      '## Oportunidades',
      '## Atendimento',
      '## Informações',
      '## Optional',
    ])
  })

  it('lista uma página por categoria de serviço, com URL absoluta', () => {
    expect(links(build())).toEqual(
      expect.arrayContaining([
        { title: 'Todos os serviços', url: 'https://pref.rio/servicos' },
        {
          title: 'Tributos',
          url: 'https://pref.rio/servicos/categoria/tributos',
        },
        {
          title: 'Licenças e Alvarás',
          url: 'https://pref.rio/servicos/categoria/licencas%20e%20alvaras',
        },
      ])
    )
  })

  it('monta os links a partir da origem do ambiente, sem barra dupla', () => {
    const text = build({ baseUrl: 'https://staging.app.dados.rio/' })

    expect(text).toContain('(https://staging.app.dados.rio/faq)')
    expect(text).not.toContain('rio//')
  })

  it('cada link é um item de lista no formato da especificação', () => {
    const items = build()
      .split('\n')
      .filter(line => line.startsWith('- '))

    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect(item).toMatch(/^- \[[^\]]+\]\(https:\/\/[^\s)]+\)(: \S.*)?$/)
    }
  })

  it('não aponta para páginas que exigem login', () => {
    const urls = links(build()).map(l => l.url)

    for (const privada of [
      '/carteira',
      '/minhas-solicitacoes',
      '/meu-perfil',
      '/servicos/trabalho/curriculo',
    ]) {
      expect(urls.some(url => url.endsWith(privada))).toBe(false)
    }
  })

  it('sem FEATURE_SALESFORCE, deixa de fora as páginas que dependem dela', () => {
    const text = build({ salesforce: false })

    expect(text).not.toContain('/carta-de-servicos')
    expect(text).not.toContain('/termos-de-uso')
    expect(text).not.toContain('/consulta-protocolo')
    expect(text).not.toContain('## Atendimento')
    expect(text).toContain('/faq')
  })

  it('sem categorias (API fora do ar), ainda traz o H1 e os links fixos', () => {
    const text = build({ categories: [] })

    expect(text.startsWith('# Pref.Rio')).toBe(true)
    expect(text).toContain('(https://pref.rio/servicos)')
    expect(text).toContain('(https://pref.rio/servicos/cursos)')
  })
})
