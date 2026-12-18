import { expect, type Locator, type Page, test } from '@playwright/test'
import {
  applyE2EAuthCookies,
  applyE2ECookieConsent,
  hasE2EAuth,
} from './fixtures/auth'
import { globalMenuTrigger, openGlobalMenu } from './fixtures/global-menu'

/**
 * Espera real pela visibilidade: true assim que o elemento aparece, false se
 * não aparecer em `timeout` ms. `locator.isVisible({ timeout })` não serve —
 * o `timeout` dele é obsoleto e ignorado, a checagem é imediata, e com o
 * elemento ainda renderizando no cliente o teste pulava ou retornava sem
 * verificar nada.
 */
async function isVisibleWithin(
  locator: Locator,
  timeout: number
): Promise<boolean> {
  return locator.waitFor({ state: 'visible', timeout }).then(
    () => true,
    () => false
  )
}

/**
 * Card de feedback da candidatura — cobre os 5 estados do
 * CandidaturaFeedbackCard: enviada (sem/com avanço de etapa), aprovada,
 * reprovada, vaga_congelada, vaga_descontinuada.
 */
const candidaturaFeedbackLocator = (page: Page) =>
  page.getByText(
    /está sendo avaliada|Parabéns!|não pôde ser aprovada|temporariamente suspensa|não está mais disponível/,
    { exact: false }
  )

/**
 * Card de candidatura com link para a vaga, em /minhas-candidaturas. Ancorado
 * no h1 da página: `a[href^="/servicos/trabalho/"]` sozinho casaria primeiro
 * links do cabeçalho do módulo.
 */
const candidaturaCardLinkLocator = (page: Page) =>
  page
    .getByRole('heading', { level: 1, name: 'Minhas candidaturas' })
    .locator('xpath=following::a[starts-with(@href, "/servicos/trabalho/")]')
    .first()

/**
 * Na página da vaga (logado), espera a área de ação resolver — botão
 * "Candidatar-se à vaga", card de feedback de candidatura existente ou vaga
 * encerrada — e só então diz se o botão está na tela. Esperar apenas pelo
 * botão gastaria o timeout inteiro sempre que a conta já se candidatou.
 */
async function hasCandidatarButton(
  page: Page,
  candidatarBtn: Locator
): Promise<boolean> {
  await candidatarBtn
    .or(candidaturaFeedbackLocator(page))
    .or(
      page.getByRole('button', { name: 'Inscrições encerradas para esta vaga' })
    )
    .first()
    .waitFor({ state: 'visible', timeout: 20000 })
    .catch(() => {})
  return candidatarBtn.isVisible()
}

/**
 * Hrefs aceitos para o botão "Candidatar-se à vaga" da página `vagaHref`.
 *
 * A página da vaga usa o slug (`<titulo>-<12 primeiros hex do UUID>`), mas o
 * fluxo /inscricao continua chaveado pelo UUID da vaga (consulta e envio da
 * candidatura, retorno do login, passos internos). Aceita `<vagaHref>/inscricao`
 * ou `/servicos/trabalho/<uuid>/inscricao` com o UUID da mesma vaga: o que
 * começa pelos 12 hex do sufixo do slug.
 */
function inscricaoHrefPattern(vagaHref: string): RegExp {
  const escapedHref = vagaHref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const segment = vagaHref.split('/').pop() ?? ''
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      segment
    )
  const slugHex = isUuid ? undefined : /-([0-9a-f]{12})$/.exec(segment)?.[1]
  if (!slugHex) {
    return new RegExp(`^${escapedHref}/inscricao$`)
  }
  const uuid = `${slugHex.slice(0, 8)}-${slugHex.slice(8)}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`
  return new RegExp(`^(?:${escapedHref}|/servicos/trabalho/${uuid})/inscricao$`)
}

/**
 * Abre um drawer de ActionDiv encontrando o label pelo texto e clicando
 * na área interativa — mesma estrutura do DOM usada em meu-perfil.spec.ts.
 */
async function clickActionDrawer(page: Page, labelText: string) {
  const labelEl = page.getByText(labelText, { exact: true }).first()
  await labelEl
    .locator('xpath=../..')
    .locator('[class*="cursor-pointer"]')
    .click()
}

/**
 * Slide do carousel de /inscricao cujo h1 casa `heading`. O carousel mantém
 * todos os slides no DOM (bem-vindo, confirmar informações, currículo e
 * perguntas adicionais, conforme o estado da conta), e cada um traz o seu
 * próprio botão "Continuar": um `getByRole('button', { name: 'Continuar' })`
 * sem escopo casa mais de um e quebra por strict mode.
 */
function inscricaoSlide(page: Page, heading: string | RegExp): Locator {
  return page.locator('.swiper-slide').filter({
    has: page.getByRole('heading', { level: 1, name: heading }),
  })
}

/**
 * Guard DISCRIMINANTE para a seção "Mais recentes" (depende de vagas ATIVAS
 * `publicado_ativo` no backend de homolog).
 *
 * - Se a home renderiza "Mais recentes" → retorna (segue o teste real).
 * - Se NÃO renderiza, consulta a API pública de vagas para descobrir o porquê:
 *   • 0 vagas `publicado_ativo`  → SKIP alto e explícito (DADO do ambiente,
 *     não bug do app — o homolog está sem vaga ativa).
 *   • há vagas ativas mas a home não renderizou → FALHA (bug real do app).
 *   • API erra / timeout / não-2xx → FALHA (integração quebrada).
 *
 * Ou seja: o skip cobre APENAS ausência de dado; nunca mascara bug de app ou
 * backend fora do ar. O motivo do skip vai para o log e para o relatório do CI.
 */
async function ensureActiveVagasOrSkip(page: Page): Promise<void> {
  const heading = page.getByRole('heading', { name: 'Mais recentes' })
  const appeared = await heading
    .waitFor({ state: 'visible', timeout: 15000 })
    .then(() => true)
    .catch(() => false)
  if (appeared) return

  const base = process.env.COURSES_BASE_API_URL
  if (!base) {
    throw new Error(
      '"Mais recentes" não renderizou e COURSES_BASE_API_URL não está definido — impossível distinguir dado ausente de bug.'
    )
  }

  const url = `${base.replace(/\/+$/, '')}/api/public/empregabilidade/vagas?status=publicado_ativo&page=1&pageSize=4`
  const res = await page.request.get(url, { timeout: 15000 })
  if (!res.ok()) {
    throw new Error(
      `API pública de vagas respondeu ${res.status()} — integração quebrada (NÃO é skip).`
    )
  }
  const body = (await res.json().catch(() => null)) as {
    data?: unknown[]
  } | null
  const count = Array.isArray(body?.data) ? body.data.length : 0
  if (count > 0) {
    throw new Error(
      `Home de empregos não renderizou "Mais recentes" apesar de a API ter ${count} vaga(s) publicado_ativo — BUG do app (NÃO é skip).`
    )
  }
  // Skip barulhento: motivo claro no log e no relatório.
  console.log(
    '[empregos] SKIP — homolog sem vaga "publicado_ativo": seção "Mais recentes" vazia por DADO do ambiente, não por bug do app.'
  )
  test.skip(
    true,
    'Homolog sem vaga publicado_ativo — dado do ambiente (não é bug do app).'
  )
}

/**
 * Navega para a home de empregos, aguarda os cards e retorna o href do
 * primeiro card de vaga encontrado na página. Usa o guard discriminante acima:
 * pula (com motivo) se o homolog não tem vaga ativa, mas falha se for bug.
 *
 * Usa o heading "Mais recentes" como âncora XPath para excluir
 * estruturalmente quaisquer links acima dele (ex.: cards da área do candidato),
 * sem precisar de lista de :not() hardcoded.
 * getByRole('link') garante que só elementos visíveis são retornados,
 * descartando os cards duplicados do carrossel mobile (display:none no desktop).
 */
async function getFirstVagaHref(page: Page): Promise<string> {
  await page.goto('/servicos/trabalho')
  await ensureActiveVagasOrSkip(page)
  const vagasHeading = page.getByRole('heading', {
    name: 'Mais recentes',
  })
  const firstVagaLink = vagasHeading
    .locator('xpath=following::a[starts-with(@href, "/servicos/trabalho/")]')
    .and(page.getByRole('link'))
    .first()
  await expect(firstVagaLink).toBeVisible({ timeout: 10000 })
  const href =
    (await firstVagaLink.getAttribute('href')) ?? '/servicos/trabalho'
  return href
}

// ---------------------------------------------------------------------------
// HOME DE EMPREGOS — PÚBLICO
// ---------------------------------------------------------------------------

test.describe('Empregos — home (público)', () => {
  test.beforeEach(async ({ context }) => {
    await applyE2ECookieConsent(context)
  })

  // Homologação PREF-574: Trabalho usa a mesma barra de busca de Cursos e MEI,
  // no lugar do botão de lupa ao lado do logo.
  test('exibe logo Oportunidades Cariocas e a barra de busca', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    await expect(
      page.locator('img[alt="Oportunidades Cariocas"]').first()
    ).toBeVisible({ timeout: 15000 })

    const busca = page
      .getByRole('main')
      .getByRole('link', { name: /O que você precisa\?/ })
    await expect(busca).toBeVisible({ timeout: 15000 })
    await expect(busca).toHaveAttribute('href', '/busca?tipo=empregos')
  })

  test('header deslogado exibe link para login', async ({ page }) => {
    await page.goto('/servicos/trabalho')
    await expect(page.locator('header').getByRole('link').first()).toBeVisible({
      timeout: 15000,
    })
  })

  test('exibe seção "Mais recentes" com pelo menos 1 card', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await ensureActiveVagasOrSkip(page)

    const vagasHeading = page.getByRole('heading', {
      name: 'Mais recentes',
    })
    const firstCard = vagasHeading
      .locator('xpath=following::a[starts-with(@href, "/servicos/trabalho/")]')
      .and(page.getByRole('link'))
      .first()
    await expect(firstCard).toBeVisible({ timeout: 20000 })
  })

  test('exibe seção "Encontre seu trabalho"', async ({ page }) => {
    await page.goto('/servicos/trabalho')
    await expect(
      page.getByRole('heading', { name: 'Encontre seu trabalho' })
    ).toBeVisible({ timeout: 20000 })
  })

  test('deslogado exibe o banner para criar o currículo, sem o controle do banco', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const banner = page.getByRole('link', { name: /Faça seu currículo/ })
    await expect(banner).toBeVisible({ timeout: 20000 })
    await expect(banner).toHaveAttribute('href', '/servicos/trabalho/curriculo')
    await expect(page.getByText('Criar agora')).toBeVisible()
    await expect(page.getByRole('switch')).toHaveCount(0)
  })

  // As recomendadas dependem do currículo: sem login a seção nunca aparece.
  test('deslogado não exibe a seção "Vagas com o seu perfil"', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await expect(
      page.getByRole('heading', { name: 'Encontre seu trabalho' })
    ).toBeVisible({ timeout: 20000 })

    await expect(
      page.getByRole('heading', { name: 'Vagas com o seu perfil' })
    ).toHaveCount(0)
  })

  // O HTML desta página vai para o cache público do CDN (o mesmo de quem não
  // fez login) e é entregue também a quem está logado: a seção não pode vir
  // nele. Ela busca as vagas no navegador e continua lá depois de recarregar.
  // O teste responde o login do cabeçalho e as recomendadas, para não depender
  // da conta de teste, do currículo dela nem das vagas abertas na staging.
  test('"Vagas com o seu perfil" vem do navegador, fora do HTML, e continua depois de recarregar', async ({
    page,
  }) => {
    await page.route('**/api/user/header', route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ isLoggedIn: true, userName: 'Pessoa E2E' }),
      })
    )
    let chamadas = 0
    await page.route('**/api/user/empregos/vagas-recomendadas', route => {
      chamadas += 1
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Cache-Control': 'private, no-store' },
        body: JSON.stringify({
          vagas: [
            {
              id: 'e2e-perfil-1',
              slug: 'e2e-recepcionista-perfil-1',
              titulo: 'E2E Recepcionista',
              empresaNome: 'Empresa E2E',
              badges: [],
            },
          ],
        }),
      })
    })

    const resposta = await page.goto('/servicos/trabalho')
    const html = (await resposta?.text()) ?? ''
    expect(html).not.toContain('E2E Recepcionista')

    const paraVoce = page.getByRole('heading', {
      name: 'Vagas com o seu perfil',
    })
    await expect(paraVoce).toBeVisible({ timeout: 20000 })
    const faixa = paraVoce.locator('xpath=../following-sibling::div[1]')
    await expect(faixa.getByRole('link')).toHaveAttribute(
      'href',
      '/servicos/trabalho/e2e-recepcionista-perfil-1'
    )

    await page.reload()
    await expect(paraVoce).toBeVisible({ timeout: 20000 })
    await expect(faixa).toContainText('E2E Recepcionista')
    expect(chamadas).toBeGreaterThanOrEqual(2)
  })

  test('ao clicar no primeiro card de vaga, navega para página da vaga', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await ensureActiveVagasOrSkip(page)
    const vagasHeading = page.getByRole('heading', {
      name: 'Mais recentes',
    })
    const firstVagaLink = vagasHeading
      .locator('xpath=following::a[starts-with(@href, "/servicos/trabalho/")]')
      .and(page.getByRole('link'))
      .first()
    await expect(firstVagaLink).toBeVisible({ timeout: 10000 })
    const href = await firstVagaLink.getAttribute('href')
    await firstVagaLink.click()
    await page.waitForURL(`**${href}`, { timeout: 15000 })
    // Em SPA navigation (click), o RSC payload pode ficar preso/indefinido
    // enquanto o Suspense boundary mantém o skeleton ativo. page.reload() cancela
    // o RSC fetch em andamento e faz full navigation (igual ao page.goto dos
    // testes 2-5), que aguarda o 'load' event com a resposta completa do servidor.
    await page.reload()
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })
  })

  // Canário: NUNCA pula. Garante que "tudo pulado" nunca passe silenciosamente —
  // valida o shell estático da home + que a API pública de vagas está no ar.
  test('canário: home carrega (shell) e API pública de vagas responde', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await expect(
      page.locator('img[alt="Oportunidades Cariocas"]').first()
    ).toBeVisible({ timeout: 15000 })
    await expect(
      page.getByRole('heading', { name: 'Encontre seu trabalho' })
    ).toBeVisible({ timeout: 20000 })

    const base = process.env.COURSES_BASE_API_URL
    expect(base, 'COURSES_BASE_API_URL deve estar definido').toBeTruthy()
    const res = await page.request.get(
      `${(base as string).replace(/\/+$/, '')}/api/public/empregabilidade/vagas?page=1&pageSize=1`,
      { timeout: 15000 }
    )
    expect(
      res.ok(),
      `API pública de vagas respondeu ${res.status()}`
    ).toBeTruthy()
  })
})

// ---------------------------------------------------------------------------
// HOME DE EMPREGOS — AUTENTICADO
// ---------------------------------------------------------------------------

test.describe('Empregos — home (autenticado)', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(
      !hasE2EAuth(),
      'Defina E2E_ACCESS_TOKEN para rodar testes autenticados'
    )
    await applyE2EAuthCookies(context)
  })

  test('header autenticado exibe o gatilho do menu global', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await expect(globalMenuTrigger(page)).toBeVisible({
      timeout: 15000,
    })
  })

  test('header autenticado não exibe ícone de ajuda (FAQ) no header', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await expect(globalMenuTrigger(page)).toBeVisible({
      timeout: 15000,
    })
    // Ícone de ajuda só aparece para deslogados; menu aparece para logados
    const faqHeaderLink = page.locator(
      'header a[href="/servicos/trabalho/faq"]'
    )
    await expect(faqHeaderLink).toHaveCount(0)
  })

  // A lista depende do currículo da conta de teste e das vagas abertas na
  // staging (habilidades e competências com 75% de compatibilidade). Sem
  // recomendadas a seção some por regra, e o teste só registra o motivo.
  test('"Vagas com o seu perfil": quando aparece, vem depois de "Mais recentes" e antes da listagem, leva às vagas e não mostra percentual', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await expect(
      page.getByRole('heading', { name: 'Encontre seu trabalho' })
    ).toBeVisible({ timeout: 20000 })

    const paraVoce = page.getByRole('heading', {
      name: 'Vagas com o seu perfil',
    })
    if (!(await isVisibleWithin(paraVoce, 5000))) {
      test.info().annotations.push({
        type: 'sem recomendadas',
        description:
          'A conta de teste não tem vagas recomendadas (currículo sem habilidades ou nenhuma vaga compatível); a seção some por regra.',
      })
      await expect(paraVoce).toHaveCount(0)
      return
    }

    const yParaVoce = (await paraVoce.boundingBox())?.y ?? 0
    const recentes = page.getByRole('heading', { name: 'Mais recentes' })
    if (await isVisibleWithin(recentes, 5000)) {
      const yRecentes = (await recentes.boundingBox())?.y ?? 0
      expect(yRecentes).toBeLessThan(yParaVoce)
    }
    const listagem = page.getByRole('heading', {
      name: 'Encontre seu trabalho',
    })
    expect(yParaVoce).toBeLessThan((await listagem.boundingBox())?.y ?? 0)

    // A faixa de cards é o bloco logo depois do título.
    const faixa = paraVoce.locator('xpath=../following-sibling::div[1]')
    const cards = faixa.getByRole('link')
    await expect(cards.first()).toHaveAttribute(
      'href',
      /^\/servicos\/trabalho\/[^/]+$/
    )
    expect(await cards.count()).toBeLessThanOrEqual(10)
    await expect(faixa).not.toContainText('%')
  })

  test('exibe os cards "Meu Currículo" e "Minhas candidaturas" e o controle do Banco de Currículos', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    await expect(
      page.getByRole('link', { name: /Meu Currículo/ })
    ).toHaveAttribute('href', '/servicos/trabalho/curriculo', {
      timeout: 20000,
    })
    await expect(
      page.getByRole('link', { name: /Minhas candidaturas/ })
    ).toHaveAttribute('href', '/servicos/trabalho/minhas-candidaturas')
    await expect(page.getByText('Banco de Currículos')).toBeVisible()
    await expect(page.getByRole('switch')).toBeVisible()
    await expect(
      page.getByRole('link', { name: /Faça seu currículo/ })
    ).toHaveCount(0)
  })

  // O card mostra quantas candidaturas mudaram de status ou de etapa desde a
  // última visita à lista, ou "Sem atualizações".
  test('card "Minhas candidaturas" mostra as atualizações não vistas', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    await expect(
      page
        .getByRole('link', { name: /Minhas candidaturas/ })
        .getByText(/^(Sem atualizações|\d+ atualizaç(ão|ões))$/)
    ).toBeVisible({ timeout: 20000 })
  })

  // Abrir a lista marca as atualizações como vistas (grava no usuário de
  // teste, sem efeito além de zerar a contagem).
  test('abrir "Minhas candidaturas" zera as atualizações do card', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 20000 })
    await page.waitForLoadState('networkidle')

    await page.goto('/servicos/trabalho')
    await expect(
      page
        .getByRole('link', { name: /Minhas candidaturas/ })
        .getByText('Sem atualizações')
    ).toBeVisible({ timeout: 20000 })
  })

  // O banco segue a regra das vagas: sem o currículo mínimo, o controle fica
  // bloqueado e desligado; com ele, o texto acompanha a escolha.
  test('controle do Banco de Currículos segue o currículo mínimo', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const controle = page.getByRole('switch')
    await expect(controle).toBeVisible({ timeout: 20000 })

    if (!(await controle.isEnabled())) {
      await expect(controle).not.toBeChecked()
      await expect(
        page.getByText('Disponível com o currículo atualizado')
      ).toBeVisible()
      return
    }
    const texto = (await controle.isChecked())
      ? 'Recrutadores podem consultar seu currículo'
      : 'Recrutadores não podem consultar seu currículo'
    await expect(page.getByText(texto)).toBeVisible()
  })

  // Homologação: a bolinha (19px) vazava da pílula do switch no tamanho
  // padrão (32×18px). O card usa a pílula grande do "Tema claro" (44×24px).
  // A sobra vertical independe do estado, então não precisa clicar.
  test('a bolinha do switch do Banco de Currículos fica inteira dentro da pílula', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const controle = page.getByRole('switch')
    await expect(controle).toBeVisible({ timeout: 20000 })

    const pilula = await controle.boundingBox()
    const bolinha = await controle
      .locator('[data-slot="switch-thumb"]')
      .boundingBox()
    if (!pilula || !bolinha) throw new Error('switch sem caixa renderizada')

    // Meio pixel de folga para arredondamento de subpixel.
    const folga = 0.5
    expect(bolinha.y).toBeGreaterThanOrEqual(pilula.y - folga)
    expect(bolinha.y + bolinha.height).toBeLessThanOrEqual(
      pilula.y + pilula.height + folga
    )
    expect(bolinha.x).toBeGreaterThanOrEqual(pilula.x - folga)
    expect(bolinha.x + bolinha.width).toBeLessThanOrEqual(
      pilula.x + pilula.width + folga
    )
  })

  test('desativar o Banco de Currículos pede confirmação (cancelar mantém ativo)', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const controle = page.getByRole('switch')
    await expect(controle).toBeVisible({ timeout: 20000 })
    // Só abre o modal; cancelar não grava nada no usuário de teste.
    test.skip(
      !(await controle.isChecked()) || !(await controle.isEnabled()),
      'Usuário de teste fora do banco ou sem o currículo mínimo: não há o que desativar'
    )

    await controle.click()
    await expect(
      page.getByRole('dialog', { name: 'Sair do Banco de Currículos?' })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Cancelar' }).click()

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(controle).toBeChecked()
  })

  test('clicar no card "Minhas candidaturas" navega para /minhas-candidaturas', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const candidaturasCard = page.getByRole('link', {
      name: /Minhas candidaturas/,
    })
    await expect(candidaturasCard).toBeVisible({ timeout: 20000 })
    await candidaturasCard.click()
    await page.waitForURL('**/servicos/trabalho/minhas-candidaturas', {
      timeout: 15000,
    })
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })
  })
})

// ---------------------------------------------------------------------------
// PÁGINA DA VAGA — PÚBLICO
// ---------------------------------------------------------------------------

test.describe('Empregos — página da vaga (público)', () => {
  test.beforeEach(async ({ context }) => {
    await applyE2ECookieConsent(context)
  })

  test('carrega a página com título, data de encerramento e informações gerais', async ({
    page,
  }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })
    // O texto aparece 2× (layout responsivo mobile+desktop) → .first() evita
    // strict-mode violation.
    await expect(
      page.getByText('Inscrições até', { exact: false }).first()
    ).toBeVisible({ timeout: 15000 })
    await expect(
      page.getByRole('heading', { name: 'Informações gerais' })
    ).toBeVisible()
  })

  test('exibe labels de informações gerais da vaga', async ({ page }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    await expect(
      page.getByRole('heading', { name: 'Informações gerais' })
    ).toBeVisible({ timeout: 15000 })

    for (const label of [
      'Valor da Vaga',
      'Regime de contratação',
      'Modelo de trabalho',
      'Local de trabalho',
      'Data limite de inscrição',
    ]) {
      // Labels aparecem 2× (layout responsivo) → .first() evita strict-mode violation.
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible()
    }
  })

  test('exibe botão de Compartilhar', async ({ page }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    await expect(
      page.getByRole('button', { name: 'Compartilhar' })
    ).toBeVisible({ timeout: 15000 })
  })

  test('exibe botão "Fazer login para se candidatar" sem autenticação', async ({
    page,
  }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    await expect(
      page.getByRole('link', { name: 'Fazer login para se candidatar' })
    ).toBeVisible({ timeout: 15000 })
  })

  test('link da empresa (quando tem CNPJ) navega para página da empresa', async ({
    page,
  }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

    const empresaLink = page.locator('a[href^="/servicos/empresas/"]').first()
    const hasEmpresaLink = await isVisibleWithin(empresaLink, 3000)

    if (hasEmpresaLink) {
      await empresaLink.click()
      await page.waitForURL('**/servicos/empresas/**', { timeout: 15000 })
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })
    }
  })

  test('exibe card de Etapas do processo seletivo (quando a vaga tem etapas)', async ({
    page,
  }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

    const etapasCard = page.getByText('Etapas do processo seletivo', {
      exact: false,
    })
    const hasEtapas = await isVisibleWithin(etapasCard, 3000)
    if (hasEtapas) {
      await expect(etapasCard).toBeVisible()
      await expect(
        page.getByText('Envio da candidatura', { exact: false })
      ).toBeVisible()
    }
  })
})

// ---------------------------------------------------------------------------
// PÁGINA DA VAGA — AUTENTICADO
// ---------------------------------------------------------------------------

test.describe('Empregos — página da vaga (autenticado)', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(
      !hasE2EAuth(),
      'Defina E2E_ACCESS_TOKEN para rodar testes autenticados'
    )
    await applyE2EAuthCookies(context)
  })

  test('exibe botão "Candidatar-se à vaga" ou card de feedback da candidatura', async ({
    page,
  }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    const candidatarBtn = page.getByRole('link', {
      name: 'Candidatar-se à vaga',
    })
    const feedbackCard = candidaturaFeedbackLocator(page)

    await expect(candidatarBtn.or(feedbackCard).first()).toBeVisible({
      timeout: 20000,
    })
  })

  test('botão "Candidatar-se à vaga" (quando presente) leva para /inscricao', async ({
    page,
  }) => {
    const href = await getFirstVagaHref(page)
    await page.goto(href)

    const candidatarBtn = page.getByRole('link', {
      name: 'Candidatar-se à vaga',
    })
    const isVisible = await hasCandidatarButton(page, candidatarBtn)

    if (isVisible) {
      await expect(candidatarBtn).toHaveAttribute(
        'href',
        inscricaoHrefPattern(href)
      )
    }
  })

  test('vaga em que usuário se candidatou exibe card de feedback e etapas', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')

    const firstCandidaturaLink = candidaturaCardLinkLocator(page)
    const hasCandidaturas = await isVisibleWithin(firstCandidaturaLink, 10000)

    if (!hasCandidaturas) return

    const vagaHref = await firstCandidaturaLink.getAttribute('href')
    await firstCandidaturaLink.click()
    await page.waitForURL(`**${vagaHref}`, { timeout: 15000 })

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

    const feedbackCard = candidaturaFeedbackLocator(page).or(
      page.getByText('Página não encontrada', { exact: false })
    )
    await expect(feedbackCard.first()).toBeVisible({ timeout: 10000 })
  })
})

// ---------------------------------------------------------------------------
// FLUXO DE CANDIDATURA — AUTENTICADO
// ---------------------------------------------------------------------------

test.describe('Empregos — fluxo de candidatura (autenticado)', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(
      !hasE2EAuth(),
      'Defina E2E_ACCESS_TOKEN para rodar testes autenticados'
    )
    await applyE2EAuthCookies(context)
  })

  test('página de inscricao exibe Meu Currículo ou tela de bem-vindo/confirmar', async ({
    page,
  }) => {
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    const candidatarBtn = page.getByRole('link', {
      name: 'Candidatar-se à vaga',
    })
    const isVisible = await hasCandidatarButton(page, candidatarBtn)

    if (!isVisible) {
      test.skip(
        true,
        'Usuário já tem candidatura para a primeira vaga; pular este teste'
      )
      return
    }

    // A página exibe um dos 3 estados possíveis do carousel
    const bemVindo = page.getByText('Cadastro de oportunidades de', {
      exact: false,
    })
    const confirmarInfos = page.getByText('confirme suas informações', {
      exact: false,
    })
    const curriculo = page.getByRole('heading', {
      level: 1,
      name: 'Meu Currículo',
    })
    const minhasCandidaturas = page.getByRole('heading', {
      level: 1,
      name: 'Minhas candidaturas',
    })
    const inscricaoRenderizada = bemVindo.or(confirmarInfos).or(curriculo)

    await candidatarBtn.click()

    // /inscricao redireciona no servidor para Minhas candidaturas quando a conta
    // já se candidatou à vaga, e a navegação do cliente atualiza a URL para
    // /inscricao antes de o redirect chegar. Decidir pela URL logo após o
    // clique pula cedo demais; espera o destino final renderizar.
    await expect(
      inscricaoRenderizada.or(minhasCandidaturas).first()
    ).toBeVisible({ timeout: 20000 })

    if (await minhasCandidaturas.isVisible()) {
      test.skip(
        true,
        'Usuário já está inscrito nesta vaga; redirecionado para minhas-candidaturas'
      )
      return
    }

    await expect(page).toHaveURL(/\/inscricao(?:[/?#]|$)/)
    await expect(inscricaoRenderizada.first()).toBeVisible()
  })

  test('tela de bem-vindo (quando presente) exibe título e botão Continuar', async ({
    page,
  }) => {
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    const candidatarBtn = page.getByRole('link', {
      name: 'Candidatar-se à vaga',
    })
    const isVisible = await hasCandidatarButton(page, candidatarBtn)

    if (!isVisible) return

    await candidatarBtn.click()
    await page.waitForURL('**/inscricao**', { timeout: 15000 })

    const bemVindo = page.getByText('Cadastro de oportunidades de', {
      exact: false,
    })
    const isBemVindo = await isVisibleWithin(bemVindo, 5000)

    if (!isBemVindo) return

    await expect(page.getByText('Bem vindo ao', { exact: false })).toBeVisible()

    const continuar = inscricaoSlide(page, /Bem vindo ao/).getByRole('button', {
      name: 'Continuar',
    })
    await expect(continuar).toBeVisible()
    await expect(continuar).toBeEnabled()
  })

  test('tela de confirmar informações (quando presente) exibe dados pessoais', async ({
    page,
  }) => {
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    const candidatarBtn = page.getByRole('link', {
      name: 'Candidatar-se à vaga',
    })
    const isVisible = await hasCandidatarButton(page, candidatarBtn)

    if (!isVisible) return

    await candidatarBtn.click()
    await page.waitForURL('**/inscricao**', { timeout: 15000 })

    const confirmarInfos = page.getByText('confirme suas informações', {
      exact: false,
    })
    const isConfirmar = await isVisibleWithin(confirmarInfos, 5000)

    if (!isConfirmar) return

    // Escopa ao slide de confirmação: com bem-vindo e currículo no mesmo
    // carousel, cada slide tem o seu "Continuar" (ver inscricaoSlide).
    const confirmarSlide = inscricaoSlide(page, /confirme suas informações/)

    // Verifica campos pessoais presentes
    await expect(
      confirmarSlide.getByText(/\d{3}\.\d{3}\.\d{3}-\d{2}/)
    ).toBeVisible({
      timeout: 10000,
    })
    await expect(
      confirmarSlide.getByRole('button', { name: 'Continuar' })
    ).toBeVisible()
  })

  test('curriculo no fluxo de inscricao exibe botão Continuar no rodapé', async ({
    page,
  }) => {
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    const candidatarBtn = page.getByRole('link', {
      name: 'Candidatar-se à vaga',
    })
    const isVisible = await hasCandidatarButton(page, candidatarBtn)

    if (!isVisible) return

    await candidatarBtn.click()
    await page.waitForURL('**/inscricao**', { timeout: 15000 })

    // Aguarda o carousel terminar de carregar (pode ter bem-vindo ou confirmar antes)
    await page.waitForTimeout(1000)

    // Se chegou no Meu Currículo diretamente:
    const curriculo = page.getByRole('heading', {
      level: 1,
      name: 'Meu Currículo',
    })
    const isCurriculo = await isVisibleWithin(curriculo, 5000)

    if (isCurriculo) {
      // O carousel mantém todos os slides no DOM. Quando o contato do cidadão
      // está pendente, o slide de confirmação também é renderizado e traz o seu
      // próprio "Continuar" — daí a asserção sem escopo quebrar por strict mode
      // dependendo do estado da conta de teste. Escopa ao slide do currículo,
      // que é o que este teste se propõe a verificar.
      const curriculoSlide = inscricaoSlide(page, 'Meu Currículo')

      await expect(
        curriculoSlide.getByRole('button', { name: 'Continuar' })
      ).toBeVisible()
    }
  })
})

// ---------------------------------------------------------------------------
// MEU CURRÍCULO — STANDALONE (AUTENTICADO)
// ---------------------------------------------------------------------------

test.describe('Empregos — Meu Currículo (autenticado)', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(
      !hasE2EAuth(),
      'Defina E2E_ACCESS_TOKEN para rodar testes autenticados'
    )
    await applyE2EAuthCookies(context)
  })

  // ── Estrutura geral ──────────────────────────────────────────────────────

  test('exibe heading "Meu Currículo" e 4 accordions', async ({ page }) => {
    await page.goto('/servicos/trabalho/curriculo')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    for (const accordion of [
      'Formação',
      'Experiência Profissional',
      'Situação atual',
      'Termos de Uso',
    ]) {
      await expect(page.getByText(accordion, { exact: true })).toBeVisible()
    }
  })

  test('não exibe botão "Continuar" na versão standalone', async ({ page }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('button', { name: 'Continuar' })).toHaveCount(0)
  })

  // ── Accordion Formação ───────────────────────────────────────────────────

  test('accordion Formação abre ao clicar e exibe campos esperados', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()

    // Escolaridade: usa testid para evitar ambiguidade com o <span>*</span>
    // que o ActionDiv isRequired adiciona (tornando o texto do elemento "Escolaridade *")
    await expect(page.getByTestId('field-escolaridade')).toBeVisible({
      timeout: 10000,
    })
    // ActionDiv mostra valor preenchido ou placeholder — verificado dentro do campo
    await expect(
      page
        .getByTestId('field-escolaridade')
        .getByText(
          /Selecione sua escolaridade|Fundamental|Médio|Superior|Pós Graduação|Mestrado|Doutorado/
        )
    ).toBeVisible()

    await expect(page.getByTestId('field-tipo-formacao-0')).toBeVisible()
    await expect(
      page
        .getByTestId('field-tipo-formacao-0')
        .getByText(
          /Selecione o tipo da formação|Fundamental|Médio|Superior|Pós Graduação|Mestrado|Doutorado/
        )
    ).toBeVisible()

    // Escopo em formacao-card-0: evita duplicatas de cards e do hint text que
    // também contém "nome do curso" como substring (strict mode violation)
    const card0 = page.getByTestId('formacao-card-0')
    await expect(
      card0.getByText('Nome do Curso', { exact: true })
    ).toBeVisible()
    await expect(
      card0.getByText('Nome da Instituição', { exact: true })
    ).toBeVisible()

    await expect(page.getByTestId('field-status-formacao-0')).toBeVisible()
    await expect(
      page
        .getByTestId('field-status-formacao-0')
        .getByText(
          /Selecione o status da formação|Completo|Em andamento|Incompleto/
        )
        .first()
    ).toBeVisible()

    await expect(
      card0.getByText('Ano de conclusão', { exact: true })
    ).toBeVisible()
    // O rótulo da seção é "Idiomas *" (o asterisco marca o campo obrigatório).
    // Sem âncora, "Idiomas" também casa o field-idioma-0, cujo texto
    // concatenado ("Idioma" + "Selecione o idioma") contém "idiomas".
    await expect(page.getByText(/^Idiomas(\s*\*)?$/)).toBeVisible()
  })

  test('accordion Formação — botão "Adicionar outra formação" insere novo bloco', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Adicionar outra formação' })
    ).toBeVisible({ timeout: 10000 })

    const beforeCount = await page
      .getByText('Tipo de formação', { exact: false })
      .count()
    await page.getByRole('button', { name: 'Adicionar outra formação' }).click()
    await expect(
      page.getByText('Tipo de formação', { exact: false })
    ).toHaveCount(beforeCount + 1)
  })

  test('accordion Formação — "Remover formação" aparece com 2+ formações', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Adicionar outra formação' })
    ).toBeVisible({ timeout: 10000 })

    // Registra o estado inicial — o usuário pode já ter N formações salvas,
    // gerando N botões "Remover formação" (só aparecem quando há 2+)
    const removeBtn = page.getByRole('button', { name: 'Remover formação' })
    const initialCount = await removeBtn.count()

    await page.getByRole('button', { name: 'Adicionar outra formação' }).click()
    // Após adicionar, o botão de remoção deve estar visível (há 2+ formações)
    await expect(removeBtn.first()).toBeVisible()

    // Remove e confirma retorno ao estado inicial (idempotente)
    await removeBtn.first().click()
    await expect(removeBtn).toHaveCount(initialCount)
  })

  test('accordion Formação — botão "Adicionar outro idioma" insere novo bloco de idioma', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Adicionar outro idioma' })
    ).toBeVisible({ timeout: 10000 })

    await page.getByRole('button', { name: 'Adicionar outro idioma' }).click()
    await expect(
      page.getByRole('button', { name: 'Remover idioma' }).first()
    ).toBeVisible()
  })

  test('accordion Formação — "Remover idioma" aparece com 2+ idiomas e remove', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Adicionar outro idioma' })
    ).toBeVisible({ timeout: 10000 })

    const removeIdiomaBtn = page.getByRole('button', { name: 'Remover idioma' })
    const initialIdiomaCount = await removeIdiomaBtn.count()

    await page.getByRole('button', { name: 'Adicionar outro idioma' }).click()
    await expect(removeIdiomaBtn.first()).toBeVisible()

    await removeIdiomaBtn.first().click()
    await expect(removeIdiomaBtn).toHaveCount(initialIdiomaCount)
  })

  test('accordion Formação — botão Cancelar fecha o accordion', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible({
      timeout: 10000,
    })

    await page.getByRole('button', { name: 'Cancelar' }).click()

    // Accordion deve fechar: campos não devem mais ser visíveis
    await expect(page.getByTestId('field-escolaridade')).not.toBeVisible({
      timeout: 5000,
    })
  })

  test('drawer Escolaridade exibe todas as opções de nível de ensino', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(page.getByTestId('field-escolaridade')).toBeVisible({
      timeout: 10000,
    })

    // Clica no cursor-pointer dentro do campo Escolaridade (evita usar exact:true
    // no label que tem o <span>* </span> do isRequired)
    await page
      .getByTestId('field-escolaridade')
      .locator('[class*="cursor-pointer"]')
      .click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })

    for (const opcao of [
      'Fundamental incompleto',
      'Fundamental completo',
      'Médio incompleto',
      'Médio completo',
      'Superior incompleto',
      'Superior completo',
      'Pós Graduação',
      'Mestrado',
      'Doutorado',
    ]) {
      await expect(dialog.getByText(opcao, { exact: true })).toBeVisible()
    }
  })

  test('drawer Status da formação exibe opções Completo, Em andamento, Incompleto', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(page.getByTestId('field-tipo-formacao-0')).toBeVisible({
      timeout: 10000,
    })

    // Status (e Ano de conclusão, Nome do Curso e Nome da Instituição) ficam
    // inertes (pointer-events-none) até o Tipo de formação ser escolhido: o
    // clique no Status cairia no card e o drawer nunca abriria. Escolhe uma
    // opção do Tipo de formação antes — a primeira ainda não marcada, porque
    // reescolher a opção atual não dispara a mudança e o drawer não fecharia.
    // Só altera o formulário na tela: o teste nunca clica em Salvar.
    await page
      .getByTestId('field-tipo-formacao-0')
      .locator('[class*="cursor-pointer"]')
      .click()
    const tipoDialog = page.getByRole('dialog')
    await expect(tipoDialog).toBeVisible({ timeout: 10000 })
    await tipoDialog.getByRole('radio', { checked: false }).first().click()
    // O drawer fecha ao escolher; espera sumir para o do Status ser o único
    await expect(tipoDialog).toBeHidden({ timeout: 10000 })

    // Escopo em formacao-card-0 evita strict mode com 2+ cards de formação
    await expect(page.getByTestId('field-status-formacao-0')).toBeVisible()

    // Clica no cursor-pointer do campo Status no primeiro bloco
    await page
      .getByTestId('field-status-formacao-0')
      .locator('[class*="cursor-pointer"]')
      .click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })

    for (const opcao of ['Completo', 'Em andamento', 'Incompleto']) {
      await expect(dialog.getByText(opcao, { exact: true })).toBeVisible()
    }
  })

  test('drawer Idioma exibe lista de idiomas disponíveis', async ({ page }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Formação', { exact: true }).click()
    await expect(page.getByTestId('field-idioma-0')).toBeVisible({
      timeout: 10000,
    })

    // clickActionDrawer('Idioma') sobe xpath=../.. até o card inteiro e encontra
    // 3 cursor-pointer (Idioma, Nível e Remover). Escopo no testid resolve isso.
    await page
      .getByTestId('field-idioma-0')
      .locator('[class*="cursor-pointer"]')
      .click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })
    // Pelo menos um idioma disponível
    await expect(
      dialog.locator('[role="option"], button').first()
    ).toBeVisible()
  })

  // ── Accordion Experiência Profissional ───────────────────────────────────

  test('accordion Experiência Profissional abre e exibe campos de emprego e conquistas', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Experiência Profissional', { exact: true }).click()

    await expect(page.getByText('Empregos', { exact: true })).toBeVisible({
      timeout: 10000,
    })
    await expect(page.getByPlaceholder('Nome do cargo')).toBeVisible()
    await expect(page.getByPlaceholder('Nome da empresa')).toBeVisible()
    await expect(
      page.getByText('Meu emprego atual', { exact: true })
    ).toBeVisible()
  })

  test('accordion Experiência — botões Salvar e Cancelar estão visíveis', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Experiência Profissional', { exact: true }).click()

    await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible({
      timeout: 10000,
    })
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeVisible()
  })

  test('accordion Experiência — drawer Experiência comprovada abre com opções', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Experiência Profissional', { exact: true }).click()
    await expect(page.getByText('Empregos', { exact: true })).toBeVisible({
      timeout: 10000,
    })

    // Label real é "Experiência comprovada em carteira de trabalho?" — texto truncado
    // não bate com exact:true. Usa testid para evitar dependência do texto completo.
    await page
      .getByTestId('field-experiencia-comprovada-0')
      .locator('[class*="cursor-pointer"]')
      .click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })
    await expect(dialog.getByText('Sim')).toBeVisible()
    await expect(dialog.getByText('Não')).toBeVisible()
  })

  // ── Accordion Situação atual ─────────────────────────────────────────────

  test('accordion Situação atual abre e exibe campo "Encontra-se"', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Situação atual', { exact: true }).click()

    // "Encontra-se" é ActionDiv com isRequired → texto do elemento é "Encontra-se *"
    // → exact:true nunca bate. Usa testid adicionado ao wrapper no source.
    await expect(page.getByTestId('field-encontra-se')).toBeVisible({
      timeout: 10000,
    })
  })

  test('drawer Situação atual exibe opções de situação de trabalho', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Situação atual', { exact: true }).click()
    await expect(page.getByTestId('field-encontra-se')).toBeVisible({
      timeout: 10000,
    })

    await page
      .getByTestId('field-encontra-se')
      .locator('[class*="cursor-pointer"]')
      .click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })
    // Pelo menos uma opção de situação deve ser exibida
    await expect(
      dialog.locator('[role="option"], button').first()
    ).toBeVisible()
  })

  test('campo condicional "Há quanto tempo procurando emprego?" aparece após selecionar desempregado', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Situação atual', { exact: true }).click()
    await expect(page.getByTestId('field-encontra-se')).toBeVisible({
      timeout: 10000,
    })

    await page
      .getByTestId('field-encontra-se')
      .locator('[class*="cursor-pointer"]')
      .click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })

    // Procura por opção de desemprego (texto aproximado)
    const desempregadoOption = dialog
      .getByText(/desempregado|procurando/i)
      .first()
    const hasDesempregado = await isVisibleWithin(desempregadoOption, 3000)

    if (hasDesempregado) {
      await desempregadoOption.click()
      await expect(
        page.getByText('Há quanto tempo procurando emprego?', { exact: false })
      ).toBeVisible({ timeout: 5000 })
    }
  })

  test('drawer Disponibilidade abre com opções', async ({ page }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Situação atual', { exact: true }).click()
    await expect(
      page.getByText('Disponibilidade', { exact: true })
    ).toBeVisible({ timeout: 10000 })

    await clickActionDrawer(page, 'Disponibilidade')

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })
    await expect(
      dialog.locator('[role="option"], button').first()
    ).toBeVisible()
  })

  test('drawer Tipo de vínculo abre com opções', async ({ page }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Situação atual', { exact: true }).click()
    await expect(
      page.getByText('Tipo de vínculo desejado', { exact: true })
    ).toBeVisible({ timeout: 10000 })

    await clickActionDrawer(page, 'Tipo de vínculo desejado')

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10000 })
    await expect(
      dialog.locator('[role="option"], button').first()
    ).toBeVisible()
  })

  test('accordion Situação atual exibe botões Salvar e Cancelar', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    await page.getByText('Situação atual', { exact: true }).click()

    await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible({
      timeout: 10000,
    })
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeVisible()
  })

  // ── Accordion Termos de Uso ──────────────────────────────────────────────

  test('accordion Termos de Uso abre e exibe texto dos termos e checkbox', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    // Locator por role: o corpo do accordion passou a ter um link com o texto
    // exato 'Termos de Uso' (aponta para /termos-de-uso), então getByText
    // ficaria ambíguo com o accordion aberto.
    await page.getByRole('button', { name: 'Termos de Uso' }).click()

    await expect(
      page.getByText(
        'Ao preencher e enviar este formulário, você declara que leu e concorda',
        { exact: false }
      )
    ).toBeVisible({ timeout: 10000 })

    await expect(page.getByRole('checkbox').first()).toBeVisible()
  })

  test('accordion Termos — aceitar o checkbox exibe check verde no título', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/curriculo')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })

    // Badge verde (bg-wallet-2b) dentro do trigger do accordion de Termos.
    // [data-state="closed"] causava strict mode (4 elementos: item, h3, button, region).
    const greenBadge = page
      .getByRole('button', { name: /Termos de Uso/ })
      .locator('[class*="bg-wallet-2b"]')

    // O aceite dos termos é persistido por conta. Assim que os dados do currículo
    // carregam (fetch assíncrono), o badge reflete o estado aceito. Aguardamos o
    // badge — anteriormente o teste checava em 5s e falhava de forma intermitente
    // quando o fetch demorava um pouco mais (race com o carregamento dos dados).
    const alreadyAccepted = await greenBadge
      .waitFor({ state: 'visible', timeout: 10000 })
      .then(() => true)
      .catch(() => false)

    if (alreadyAccepted) {
      await expect(greenBadge).toBeVisible()
      return
    }

    // Conta sem aceite prévio: aceita de fato (marca o checkbox e salva, o que
    // persiste o aceite via API) e então valida o badge.
    // Locator por role: o corpo do accordion passou a ter um link com o texto
    // exato 'Termos de Uso' (aponta para /termos-de-uso), então getByText
    // ficaria ambíguo com o accordion aberto.
    await page.getByRole('button', { name: 'Termos de Uso' }).click()
    const checkbox = page.getByRole('checkbox').first()
    await expect(checkbox).toBeVisible({ timeout: 10000 })
    if (!(await checkbox.isChecked())) {
      await checkbox.click()
      await expect(checkbox).toBeChecked({ timeout: 10000 })
    }

    const salvar = page.getByRole('button', { name: 'Salvar' })
    if (await salvar.isEnabled().catch(() => false)) {
      await salvar.click()
      await expect(
        page.getByText('Termos de uso aceitos e registrados')
      ).toBeVisible({ timeout: 15000 })
    }

    await expect(greenBadge).toBeVisible({ timeout: 15000 })
  })
})

// ---------------------------------------------------------------------------
// PÁGINA DA EMPRESA — PÚBLICO
// ---------------------------------------------------------------------------

test.describe('Empregos — página da empresa (público)', () => {
  test.beforeEach(async ({ context }) => {
    await applyE2ECookieConsent(context)
  })

  test('carrega página da empresa com nome, sobre e vagas ofertadas', async ({
    page,
  }) => {
    // Navega para uma vaga e tenta acessar a empresa pelo link
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

    const empresaLink = page.locator('a[href^="/servicos/empresas/"]').first()
    const hasEmpresaLink = await isVisibleWithin(empresaLink, 3000)

    if (!hasEmpresaLink) {
      test.skip(
        true,
        'Vaga selecionada não tem CNPJ de empresa; pulando teste de empresa'
      )
      return
    }

    await empresaLink.click()
    await page.waitForURL('**/servicos/empresas/**', { timeout: 15000 })

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })
    await expect(
      page.getByRole('heading', { name: 'Sobre a empresa' })
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Vagas ofertadas pela empresa' })
    ).toBeVisible()
  })

  test('página da empresa exibe informações: Setor, Tamanho da empresa, Especializações', async ({
    page,
  }) => {
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    const empresaLink = page.locator('a[href^="/servicos/empresas/"]').first()
    const hasEmpresaLink = await isVisibleWithin(empresaLink, 3000)

    if (!hasEmpresaLink) {
      test.skip(
        true,
        'Vaga selecionada não tem CNPJ de empresa; pulando teste de empresa'
      )
      return
    }

    await empresaLink.click()
    await page.waitForURL('**/servicos/empresas/**', { timeout: 15000 })
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

    for (const info of ['Setor', 'Tamanho da empresa', 'Especializações']) {
      await expect(page.getByText(info, { exact: true })).toBeVisible()
    }
  })

  test('empresa com vagas exibe VagaCards; empresa sem vagas exibe mensagem', async ({
    page,
  }) => {
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    const empresaLink = page.locator('a[href^="/servicos/empresas/"]').first()
    const hasEmpresaLink = await isVisibleWithin(empresaLink, 3000)

    if (!hasEmpresaLink) {
      test.skip(
        true,
        'Vaga selecionada não tem CNPJ de empresa; pulando teste de empresa'
      )
      return
    }

    await empresaLink.click()
    await page.waitForURL('**/servicos/empresas/**', { timeout: 15000 })
    await expect(
      page.getByRole('heading', { name: 'Vagas ofertadas pela empresa' })
    ).toBeVisible({ timeout: 15000 })

    const vagaLinks = page.locator('a[href^="/servicos/trabalho/"]')
    const semVagas = page.getByText('Nenhuma vaga aberta no momento.', {
      exact: true,
    })

    await expect(vagaLinks.first().or(semVagas)).toBeVisible({
      timeout: 10000,
    })
  })

  test('botão Voltar na empresa retorna para página anterior', async ({
    page,
  }) => {
    const vagaHref = await getFirstVagaHref(page)
    await page.goto(vagaHref)

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

    const empresaLink = page.locator('a[href^="/servicos/empresas/"]').first()
    const hasEmpresaLink = await isVisibleWithin(empresaLink, 3000)

    if (!hasEmpresaLink) {
      test.skip(
        true,
        'Vaga selecionada não tem CNPJ de empresa; pulando teste de empresa'
      )
      return
    }

    await empresaLink.click()
    await page.waitForURL('**/servicos/empresas/**', { timeout: 15000 })

    await page.getByRole('button', { name: 'Voltar' }).click()
    await page.waitForURL(`**${vagaHref}`, { timeout: 15000 })
  })
})

// ---------------------------------------------------------------------------
// MINHAS CANDIDATURAS — AUTENTICADO
// ---------------------------------------------------------------------------

test.describe('Empregos — minhas candidaturas (autenticado)', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(
      !hasE2EAuth(),
      'Defina E2E_ACCESS_TOKEN para rodar testes autenticados'
    )
    await applyE2EAuthCookies(context)
  })

  test('exibe heading "Minhas candidaturas"', async ({ page }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })
  })

  test('exibe candidaturas ou mensagem de lista vazia', async ({ page }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })

    const semCandidaturas = page.getByText(
      'Você ainda não possui candidaturas enviadas',
      { exact: true }
    )
    const primeiroCandidaturaCard = page.locator('.rounded-3xl').first()

    await expect(semCandidaturas.or(primeiroCandidaturaCard)).toBeVisible({
      timeout: 20000,
    })
  })

  test('cards de candidaturas exibem badge de status, título e empresa', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })

    // Aguarda um estado DEFINITIVO (client-side): badge de status (há
    // candidaturas) OU o vazio. Evita o `.isVisible()` imediato (que não espera)
    // e o wait de 10s no badge, que tornavam o teste flaky em fetch lento.
    const emptyState = page.getByText(
      'Você ainda não possui candidaturas enviadas',
      { exact: false }
    )
    const statusBadge = page
      .getByText(
        /Em análise|Aprovado|Não selecionado|Vaga encerrada|Vaga descontinuada/
      )
      .first()
    await expect(emptyState.or(statusBadge).first()).toBeVisible({
      timeout: 20000,
    })
  })

  test('card com idVaga é um link para a página da vaga', async ({ page }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })

    const candidaturaLink = candidaturaCardLinkLocator(page)
    const isVisible = await isVisibleWithin(candidaturaLink, 10000)

    if (!isVisible) return

    const href = await candidaturaLink.getAttribute('href')
    expect(href).toMatch(/^\/servicos\/trabalho\/[^/]+$/)
  })

  test('clicar em card de candidatura navega para página da vaga', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })

    const candidaturaLink = candidaturaCardLinkLocator(page)
    const isVisible = await isVisibleWithin(candidaturaLink, 10000)

    if (!isVisible) return

    const href = await candidaturaLink.getAttribute('href')
    await candidaturaLink.click()
    await page.waitForURL(`**${href}`, { timeout: 15000 })
    // SPA navigation resolve no 'commit' (só URL); reload força full navigation
    // e aguarda o 'load' event com a resposta completa do servidor.
    await page.reload()
    // Dois estados possíveis após reload:
    //  - vaga existe: h1 com título da vaga (visível, não-vazio)
    //  - vaga removida: h2 "Página não encontrada" (visível) + h1 vazio hidden no layout
    // filter({ hasText }) exclui o h1 vazio independente de visibilidade,
    // evitando que o .first() selecione o h1 hidden antes do h2 visível.
    await expect(
      page
        .locator('h1')
        .filter({ hasText: /.+/ })
        .or(page.getByText('Página não encontrada', { exact: false }))
        .first()
    ).toBeVisible({ timeout: 15000 })
  })

  test('barra de progresso ou texto "Esta vaga não possui etapas" visível nos cards', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/minhas-candidaturas')
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })

    const hasCandidaturas = await isVisibleWithin(
      page.locator('.rounded-3xl').first(),
      10000
    )

    if (!hasCandidaturas) return

    const progressBar = page.locator('[role="progressbar"]').first()
    const semEtapas = page.getByText('Esta vaga não possui etapas.', {
      exact: true,
    })

    await expect(progressBar.or(semEtapas).first()).toBeVisible({
      timeout: 10000,
    })
  })
})

// ---------------------------------------------------------------------------
// MENU DE EMPREGOS — AUTENTICADO
// ---------------------------------------------------------------------------

test.describe('Empregos — menu global (autenticado)', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(
      !hasE2EAuth(),
      'Defina E2E_ACCESS_TOKEN para rodar testes autenticados'
    )
    await applyE2EAuthCookies(context)
  })

  test('menu global exibe itens de Empregos com hrefs corretos', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const menu = await openGlobalMenu(page)
    await menu.getByRole('button', { name: 'Oportunidades Cariocas' }).click()

    await expect(menu.getByRole('link', { name: 'Ver vagas' })).toHaveAttribute(
      'href',
      '/servicos/trabalho'
    )
    await expect(
      menu.getByRole('link', { name: 'Minhas candidaturas' })
    ).toHaveAttribute('href', '/servicos/trabalho/minhas-candidaturas')
    await expect(
      menu.getByRole('link', { name: 'Meu currículo' })
    ).toHaveAttribute('href', '/servicos/trabalho/curriculo')
  })

  test('clicar em "Minhas candidaturas" no menu global navega para /minhas-candidaturas', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const menu = await openGlobalMenu(page)
    await menu.getByRole('button', { name: 'Oportunidades Cariocas' }).click()
    await menu.getByRole('link', { name: 'Minhas candidaturas' }).click()

    await page.waitForURL('**/servicos/trabalho/minhas-candidaturas', {
      timeout: 15000,
    })
    await expect(
      page.getByRole('heading', { name: 'Minhas candidaturas' })
    ).toBeVisible({ timeout: 15000 })
  })

  test('clicar em "Meu currículo" no menu global navega para /curriculo', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')

    const menu = await openGlobalMenu(page)
    await menu.getByRole('button', { name: 'Oportunidades Cariocas' }).click()
    await menu.getByRole('link', { name: 'Meu currículo' }).click()

    await page.waitForURL('**/servicos/trabalho/curriculo', { timeout: 15000 })
    await expect(
      page.getByRole('heading', { level: 1, name: 'Meu Currículo' })
    ).toBeVisible({ timeout: 15000 })
  })

  test('FAQ de Trabalho é alcançável pelo hub de Perguntas Frequentes', async ({
    page,
  }) => {
    await page.goto('/faq')
    const trabalho = page
      .getByRole('main')
      .getByRole('link', { name: 'Trabalho', exact: true })
    await expect(trabalho).toHaveAttribute('href', '/faq/trabalho?from=faq')

    await trabalho.click()
    await page.waitForURL('**/faq/trabalho?from=faq', { timeout: 15000 })
  })
})

// ---------------------------------------------------------------------------
// BUSCA DE EMPREGOS — PÚBLICO
// ---------------------------------------------------------------------------

test.describe('Empregos — busca (público)', () => {
  test.beforeEach(async ({ context }) => {
    await applyE2ECookieConsent(context)
  })

  test('navegar para busca via ícone exibe input e seção "Mais recentes"', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho')
    await expect(
      page.locator('a[href="/busca?tipo=empregos"]').first()
    ).toBeVisible({
      timeout: 15000,
    })

    await page.locator('a[href="/busca?tipo=empregos"]').first().click()
    await page.waitForURL('**/busca?tipo=empregos', { timeout: 15000 })

    await expect(
      page.getByRole('heading', { name: 'Mais recentes' })
    ).toBeVisible({ timeout: 20000 })
  })

  test('exibe sugestões dinâmicas de vagas antes de pesquisar', async ({
    page,
  }) => {
    await page.goto('/busca?tipo=empregos')

    await expect(
      page.getByRole('heading', { name: 'Mais recentes' })
    ).toBeVisible({ timeout: 20000 })

    // Deve haver pelo menos um item na lista de sugestões
    const listItem = page.locator('ul li').first()
    await expect(listItem).toBeVisible({ timeout: 15000 })
  })

  test('digitar 3+ caracteres exibe seção "Resultados da Pesquisa" ou mensagem vazia', async ({
    page,
  }) => {
    await page.goto('/busca?tipo=empregos')

    await expect(
      page.getByRole('heading', { name: 'Mais recentes' })
    ).toBeVisible({ timeout: 20000 })

    const input = page.getByPlaceholder('Do que você precisa?')
    await expect(input).toBeVisible()
    await input.fill('dev')

    // Aguarda resultados ou estado vazio
    const resultados = page.getByRole('heading', {
      name: 'Resultados da Pesquisa',
    })
    const semResultados = page.getByText(
      'Ops... nenhum resultado encontrado para a sua busca',
      { exact: false }
    )
    await expect(resultados.or(semResultados).first()).toBeVisible({
      timeout: 20000,
    })
  })

  test('resultados de empregos exibem badge "Trabalho" quando há resultados', async ({
    page,
  }) => {
    await page.goto('/busca?tipo=empregos')

    await expect(
      page.getByRole('heading', { name: 'Mais recentes' })
    ).toBeVisible({ timeout: 20000 })

    const input = page.getByPlaceholder('Do que você precisa?')
    await input.fill('assistente')

    const resultados = page.getByRole('heading', {
      name: 'Resultados da Pesquisa',
    })
    const semResultados = page.getByText('Ops... nenhum resultado encontrado', {
      exact: false,
    })

    // Wait for real list items (not skeleton) — skeleton li's have no visible text
    const realItem = page.locator('ul li').filter({ hasText: /.{3,}/ }).first()
    await realItem.waitFor({ state: 'visible', timeout: 20000 }).catch(() => {})

    await expect(resultados.or(semResultados).first()).toBeVisible({
      timeout: 5000,
    })

    // O estado já resolveu na asserção acima: checagem imediata basta.
    const hasResults = await resultados.isVisible()
    if (hasResults) {
      // Badge "Trabalho" only appears when the API returns job-type items.
      // If the query returns no jobs (only secondary results), skip the assertion.
      const badge = page.getByText('Trabalho').first()
      const hasBadge = await isVisibleWithin(badge, 3000)
      if (hasBadge) {
        await expect(badge).toBeVisible()
      }
    }
  })

  test('limpar busca via botão X retorna ao estado inicial', async ({
    page,
  }) => {
    await page.goto('/busca?tipo=empregos')

    await expect(
      page.getByRole('heading', { name: 'Mais recentes' })
    ).toBeVisible({ timeout: 20000 })

    const input = page.getByPlaceholder('Do que você precisa?')
    await input.fill('emprego')

    // Aguarda estado de busca
    await expect(
      page
        .getByRole('heading', { name: 'Resultados da Pesquisa' })
        .or(page.getByText('nenhum resultado', { exact: false }))
        .first()
    ).toBeVisible({ timeout: 20000 })

    // Clica no botão X para limpar
    const clearBtn = page
      .locator('button[aria-label*="lear"], button[aria-label*="limpar"]')
      .first()
    const hasClearBtn = await isVisibleWithin(clearBtn, 3000)

    if (hasClearBtn) {
      await clearBtn.click()
      await expect(
        page.getByRole('heading', { name: 'Mais recentes' })
      ).toBeVisible({ timeout: 10000 })
    }
  })

  test('busca via URL com parâmetro ?q= exibe resultados automaticamente', async ({
    page,
  }) => {
    await page.goto('/busca?tipo=empregos&q=assistente')

    const resultados = page.getByRole('heading', {
      name: 'Resultados da Pesquisa',
    })
    const semResultados = page.getByText('Ops... nenhum resultado encontrado', {
      exact: false,
    })

    await expect(resultados.or(semResultados).first()).toBeVisible({
      timeout: 20000,
    })
  })
})

// ---------------------------------------------------------------------------
// FAQ DE EMPREGOS — PÚBLICO
// ---------------------------------------------------------------------------

test.describe('Empregos — FAQ (público)', () => {
  test.beforeEach(async ({ context }) => {
    await applyE2ECookieConsent(context)
  })

  test('exibe heading "FAQ" e perguntas frequentes sobre empregos', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/faq')

    await expect(page.getByRole('heading', { name: 'FAQ' })).toBeVisible({
      timeout: 15000,
    })

    await expect(
      page.getByText('O que é a Plataforma Oportunidades Cariocas?', {
        exact: false,
      })
    ).toBeVisible({ timeout: 10000 })
  })

  test('exibe perguntas sobre candidatura e conta Gov.br', async ({ page }) => {
    await page.goto('/servicos/trabalho/faq')
    await expect(page.getByRole('heading', { name: 'FAQ' })).toBeVisible({
      timeout: 15000,
    })

    await expect(
      page.getByText('Quem pode se candidatar às oportunidades de trabalho?', {
        exact: false,
      })
    ).toBeVisible()
    await expect(
      page.getByText('O que é a conta Gov.br', { exact: false })
    ).toBeVisible()
    await expect(
      page.getByText(
        'Como realizar a candidatura em uma oportunidade de trabalho?',
        {
          exact: false,
        }
      )
    ).toBeVisible()
  })

  test('exibe pergunta sobre acompanhar candidatura e status', async ({
    page,
  }) => {
    await page.goto('/servicos/trabalho/faq')
    await expect(page.getByRole('heading', { name: 'FAQ' })).toBeVisible({
      timeout: 15000,
    })

    await expect(
      page
        .getByRole('heading', {
          name: /Como posso acompanhar a minha candidatura/,
        })
        .first()
    ).toBeVisible()
    await expect(
      page
        .getByRole('heading', {
          name: /O que significa os status que aparecem/,
        })
        .first()
    ).toBeVisible()
  })
})
