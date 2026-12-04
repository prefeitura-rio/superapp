import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fetchCategories = vi.fn()
vi.mock('@/lib/categories', () => ({
  fetchCategories: () => fetchCategories(),
}))

import { GET } from '../route'

function request(url = 'http://localhost:3000/llms.txt') {
  return new Request(url)
}

beforeEach(() => {
  fetchCategories.mockResolvedValue([
    { name: 'Tributos', categorySlug: 'tributos' },
  ])
  vi.stubEnv('FEATURE_SALESFORCE', 'true')
  vi.stubEnv('NEXT_PUBLIC_HOME_URL', 'https://pref.rio/')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('GET /llms.txt', () => {
  it('responde Markdown com o H1 do site', async () => {
    const response = await GET(request())

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe(
      'text/markdown; charset=utf-8'
    )
    expect((await response.text()).startsWith('# Pref.Rio\n')).toBe(true)
  })

  it('pode ir para o cache público do CDN', async () => {
    const response = await GET(request())

    expect(response.headers.get('Cache-Control')).toContain('public')
  })

  it('usa a origem de NEXT_PUBLIC_HOME_URL nos links', async () => {
    const text = await (await GET(request())).text()

    expect(text).toContain('(https://pref.rio/servicos/categoria/tributos)')
    expect(text).not.toContain('localhost')
  })

  it('sem NEXT_PUBLIC_HOME_URL, usa a origem da requisição', async () => {
    vi.stubEnv('NEXT_PUBLIC_HOME_URL', '')

    const text = await (
      await GET(request('https://staging.app.dados.rio/llms.txt'))
    ).text()

    expect(text).toContain('(https://staging.app.dados.rio/faq)')
  })

  it('lê FEATURE_SALESFORCE em runtime', async () => {
    vi.stubEnv('FEATURE_SALESFORCE', 'false')

    const text = await (await GET(request())).text()

    expect(text).not.toContain('/carta-de-servicos')
  })
})
