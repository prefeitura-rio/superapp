# Testes E2E com Playwright — citizen-portal (superapp)

Documentação de referência: como os testes E2E estão organizados, como rodá-los localmente e no CI, quais variáveis de ambiente são necessárias e como a autenticação funciona sem passar pelo fluxo Gov.br real.

---

## Visão geral

Os testes E2E cobrem as áreas principais da aplicação (home, perfil e fluxos de atualização de dados) rodando contra um servidor Next.js real — sem mocks de módulo. A sessão de usuário é simulada injetando JWTs de homologação diretamente nos cookies (`access_token` / `refresh_token`), exatamente como o middleware e `getUserInfoFromToken` os consomem.

Testes que não exigem usuário logado ("públicos") também existem e rodam sempre, mesmo sem credenciais.

---

## Estrutura de arquivos

```
playwright.config.ts          ← configuração central do Playwright
e2e/
  load-env.ts                 ← carrega .env.e2e / .env.local / .env no processo
  global-setup.ts             ← hook de setup global (roda antes de todos os testes)
  fixtures/
    auth.ts                   ← helpers de autenticação e cookie consent
  home.spec.ts                ← testes da home (público + autenticado)
  meu-perfil.spec.ts          ← testes das telas de perfil (autenticado)
  meu-perfil-atualizacao.spec.ts  ← fluxos de atualização de dados (autenticado)
  servicos.spec.ts            ← testes públicos da rota /servicos e categoria
  empregos.spec.ts            ← testes do módulo Oportunidades Cariocas (público + autenticado)
  cursos.spec.ts              ← testes do módulo Cursos (público + autenticado)
  carteira.spec.ts            ← smoke da carteira (autenticado)
  auth-ux.spec.ts             ← telas de UX de autenticação (público)
```

---

## Como rodar localmente

### Pré-requisitos

1. Instale as dependências do projeto: `npm install`
2. Instale os browsers do Playwright: `npx playwright install`
3. Tenha um servidor Next.js rodando **ou** deixe o Playwright subir um (veja abaixo)
4. Configure as variáveis de ambiente (veja a seção correspondente)

### Comandos

```bash
# Roda toda a suíte em modo headless
npm run test:e2e

# Abre a UI do Playwright (útil para depurar testes interativamente)
npm run test:e2e:ui

# Roda um arquivo específico
npx playwright test e2e/home.spec.ts

# Roda apenas os testes que batem com um padrão de nome
npx playwright test --grep "Home (público)"

# Roda em modo headed (browser visível)
npx playwright test --headed

# Mostra o relatório HTML após a execução
npx playwright show-report
```

### Servidor durante os testes

- **Sem `CI` definido**: o Playwright reutiliza um servidor já rodando em `http://localhost:3000` (dev server). Se não houver ninguém escutando, ele sobe `npm run dev` automaticamente.
- **Com `CI=true`**: o Playwright executa `npm run start` (app já deve estar buildado com `npm run build`) e não reutiliza servidores existentes.

## Configuração (`playwright.config.ts`)


| Parâmetro             | Local             | CI                |
| --------------------- | ----------------- | ----------------- |
| `fullyParallel`       | `true`            | `true`            |
| `workers`             | `1`               | `1`               |
| `retries`             | `2`               | `2`               |
| `expect.timeout`      | `15 000 ms`       | `15 000 ms`       |
| `webServer.command`   | `npm run dev`     | `npm run start`   |
| `reuseExistingServer` | `true`            | `false`           |
| `trace`               | `on-first-retry`  | `on-first-retry`  |
| `screenshot`          | `only-on-failure` | `only-on-failure` |

> **`workers: 1` é intencional.** Vários testes autenticados **mutam o mesmo
> estado da conta** de homolog (nome de exibição, e-mail, endereço, tema,
> currículo). Rodar em paralelo com múltiplos workers causaria interferência
> entre eles. Mantenha serial (1 worker) enquanto a suíte compartilhar uma única
> conta de teste.


**Browser ativo**: apenas Chromium (Desktop Chrome). Firefox e WebKit estão comentados — WebKit tem problema com `upgrade-insecure-requests`, fora que demora muito tempo para rodar todos os testes. Lembrando que multiplicaria por x3.

O relatório de execução é gerado no formato HTML em `playwright-report/`.

---

## Carregamento de variáveis de ambiente

`e2e/load-env.ts` é invocado tanto no `playwright.config.ts` quanto no `global-setup.ts`. Ele lê os arquivos na ordem abaixo e define cada chave no `process.env` **apenas se ainda não estiver definida**:

```
.env.e2e   →   .env.local   →   .env
```

Isso significa que variáveis já presentes no ambiente do shell (ex: secrets do CI) têm prioridade sobre os arquivos locais, e `.env.e2e` tem prioridade sobre `.env.local` e `.env` entre os arquivos.

---

## Autenticação nos testes (`e2e/fixtures/auth.ts`)

### `hasE2EAuth()`

Retorna `true` se `E2E_ACCESS_TOKEN` estiver definido e não vazio. Usado no `test.skip` para pular testes autenticados silenciosamente quando a credencial não está disponível.

### `applyE2EAuthCookies(context)`

Injeta os cookies no `BrowserContext` antes da navegação:


| Cookie          | Valor                          | Flags                              |
| --------------- | ------------------------------ | ---------------------------------- |
| `access_token`  | `E2E_ACCESS_TOKEN`             | `httpOnly: false`, `sameSite: Lax` |
| `refresh_token` | `E2E_REFRESH_TOKEN` (opcional) | `httpOnly: false`, `sameSite: Lax` |
| `prefrio_cookie_consent` | escolha já feita, análise recusada | `httpOnly: false`, `sameSite: Lax` |


O domínio e o atributo `secure` são derivados da `baseURL` configurada (localhost → domínio sem `secure`; HTTPS → `secure: true`).

### `getE2EAccessToken()`

Devolve um access token da Identidade Carioca v2 **válido agora**, para chamadas **diretas** à API num spec (`request.put(..., { headers: { Authorization: `Bearer ${token}` } })`). O `E2E_ACCESS_TOKEN` é gerado uma vez, antes do build, e o token da v2 vale 5 minutos: as páginas se recuperam porque o middleware renova o token pelo cookie `refresh_token`, mas uma chamada direta com o token fixo recebe 403 quando o teste roda depois disso.

O helper troca o `E2E_REFRESH_TOKEN` por um token novo (grant `refresh_token` em `NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL`, com `NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID` e `IDENTIDADE_CARIOCA_CLIENT_SECRET`) e o reaproveita até 30 s antes de expirar. Sem `E2E_REFRESH_TOKEN` ou sem o client secret devolve o `E2E_ACCESS_TOKEN` estático (rodada local curta). Se a troca falha, o teste falha com o status do Keycloak, sem repetir segredo. Use-o em toda chamada direta à API, nunca `process.env.E2E_ACCESS_TOKEN`. Coberto por `e2e/auth-access-token.spec.ts`, que usa um Keycloak falso local.

### `applyE2ECookieConsent(context)`

Injeta apenas o cookie `prefrio_cookie_consent` com uma escolha já feita (análise **recusada**), suprimindo o banner de consentimento nos testes públicos sem autenticação. Assim os testes não carregam o Google Analytics. O valor é gerado por `serializeCookieConsent` (`src/lib/cookie-consent/consent.ts`), então acompanha a `COOKIE_CONSENT_VERSION`.

### Padrão de uso nos specs

```ts
// Teste público
test.beforeEach(async ({ context }) => {
  await applyE2ECookieConsent(context)
})

// Teste autenticado
test.beforeEach(async ({ context }) => {
  test.skip(!hasE2EAuth(), 'Defina E2E_ACCESS_TOKEN para rodar testes autenticados')
  await applyE2EAuthCookies(context)
})
```

---

## Testes públicos vs. autenticados

### Testes públicos

Rodam **sempre**, independente de `E2E_ACCESS_TOKEN`. Verificam o comportamento da aplicação para visitantes não logados.

### Testes autenticados

Dependem de `E2E_ACCESS_TOKEN`. Se a variável não estiver definida, o teste é ignorado (`test.skip`) em vez de falhar — isso permite que pipelines sem secrets (ex: forks) rodem a suíte sem erros.

O token deve ser um JWT de **homologação** com `exp` válido e as claims esperadas por `getUserInfoFromToken`:

- `cpf` ou `CPF` ou `preferred_username`
- `name` ou `NOME`

---

## Variáveis de ambiente


| Variável                              | Obrigatória              | Descrição                                                                                                      |
| ------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `E2E_ACCESS_TOKEN`                    | Para testes autenticados | JWT de homolog. Coloque em `.env.e2e` ou no secret do GitHub. **Não commitar.**                                |
| `E2E_REFRESH_TOKEN`                   | Não                      | Usado se o middleware precisar renovar o access token durante a suíte e por `getE2EAccessToken()` nas chamadas diretas à API. |
| `IDENTIDADE_CARIOCA_CLIENT_SECRET`    | Com `E2E_REFRESH_TOKEN`  | Client secret do Keycloak: o middleware e `getE2EAccessToken()` o usam para renovar o token.                    |
| `NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL` / `NEXT_PUBLIC_IDENTIDADE_CARIOCA_CLIENT_ID` | Com `E2E_REFRESH_TOKEN` | Endpoint OpenID e client do Keycloak; `getE2EAccessToken()` falha dizendo qual falta. No CI vêm do passo `Run E2E tests`. |
| `PORT`                                | Não (padrão `3000`)      | Porta do servidor Next.js. Deve bater com `baseURL`.                                                           |
| `NEXT_PUBLIC_*` e demais vars do Next | Sim (para o build)       | URLs das APIs, IdP, etc. O build e o servidor de teste precisam das mesmas variáveis que o app usa em homolog. |

### URLs de API server-side (sem prefixo `NEXT_PUBLIC_`)

Os mutators do Orval e os Server Components leem as base URLs **sem** o prefixo
`NEXT_PUBLIC_` (ex.: `COURSES_BASE_API_URL`, `BASE_API_URL_APP_BUSCA_SEARCH`,
`BASE_API_URL_RMI`, `BASE_API_URL_SUBPAV_OSA_API`, `BASE_API_URL_APP_CATALOGO`).
Os nomes corretos estão em [`.env.example`](../.env.example) e no job `e2e` do CI
([`.github/workflows/pr-quality-gate.yaml`](../.github/workflows/pr-quality-gate.yaml)).

Se essas variáveis **não** estiverem definidas (ou estiverem apontando para um
backend local que não está no ar), o servidor de teste sobe, mas as chamadas de
API falham silenciosamente e você vê sintomas como:

- Home de `/servicos/trabalho` sem a seção **"Mais recentes"** (nenhuma vaga carrega).
  → Tratado por **skip discriminante** (ver abaixo): os testes dependentes de vaga
  pulam **com motivo** quando o homolog não tem vaga `publicado_ativo`, mas
  **falham** se a API tiver vagas e a home não renderizar (bug) ou se a API cair.
- Grade de categorias vazia na home → falha em `home.spec.ts`.

> ⚖️ **Skip discriminante em empregos (vagas ativas).** A seção "Mais recentes"
> depende de vagas `publicado_ativo` no homolog — dado volátil (vagas expiram).
> Em vez de _hard-fail_, `ensureActiveVagasOrSkip(page)` / `getFirstVagaHref`
> distinguem a causa quando "Mais recentes" não aparece:
> **0 vagas ativas na API pública → SKIP alto e explícito** (dado do ambiente);
> **há vagas mas a home não renderizou → FALHA** (bug do app);
> **API não-2xx / timeout → FALHA** (integração). O skip cobre só ausência de
> dado — nunca mascara bug. Um **canário** (`home carrega + API responde`) **nunca
> pula**, garantindo que "tudo pulado" jamais passe silenciosamente no CI.
> O conserto definitivo (dado determinístico: seed com cleanup / ambiente
> efêmero) é uma iniciativa de infra à parte — o superapp (portal do cidadão)
> não cria vaga (só há endpoints públicos de leitura).

> 💡 **Gotcha do `.env.local`.** Um override temporário como
> `COURSES_BASE_API_URL=http://localhost:8080` no `.env.local` (apontando para um
> go-api local) **quebra** os testes de emprego se esse backend não estiver
> rodando. Para rodar contra homolog, remova o override ou sobrescreva no
> ambiente ao iniciar o servidor:
> `COURSES_BASE_API_URL=https://services.staging.app.dados.rio/go PORT=3100 npm run dev`.


---

## Arquivos de spec

### `e2e/home.spec.ts`

Cobre a rota `/`.

**Público** (`Home (público)`)

- Estrutura base da página: `main.max-w-4xl`, link de busca, headings "Serviços" e "Mais acessados", barra de navegação inferior
- Header de visitante exibe "Faça seu login"
- Link "Carteira" na barra inferior aponta para `/autenticacao-necessaria/carteira`
- Banner de login (carteira / serviços municipais) visível
- Seção "Mais acessados" com cards conhecidos (IPTU 2026, CADRio Agendamento)
- Grade de categorias com ao menos 3 itens
- Seção "Carteira" **não** visível sem login
- Banner de atualização de cadastro **não** visível sem login

**Autenticado** (`Home (autenticado)`) — requer `E2E_ACCESS_TOKEN`

- Mesma estrutura base da home
- Header sem "Faça seu login" e com link para `/meu-perfil`
- Link "Carteira" aponta para `/carteira`
- Banner de "Atualize seu cadastro" visível (em vez do banner de login)
- Seção "Carteira" ou estado de carteira vazia visíveis

---

### `e2e/meu-perfil.spec.ts`

Todos os testes requerem `E2E_ACCESS_TOKEN`.

`**/meu-perfil`** (hub)

- Exibe heading "Perfil", nome do usuário (`h2`) e CPF formatado (`XXX.XXX.XXX-XX`)
- Menu com todos os links corretos: Meus dados, Endereço, Autorizações, Configurações, FAQ
- Botão "Sair" inicia o logout (intercepta `/api/auth/logout`) e exibe "Saindo..."
- Botão "Instalar App" — skip se PWA não for instalável no ambiente

`**/meu-perfil/informacoes-pessoais`**

- Exibe todos os campos esperados: CPF, Nome completo, Nome de exibição, Celular, E-mail, Cor / Raça, Gênero, Renda familiar, Escolaridade, Deficiência, Data de nascimento, Nacionalidade
- "Nome de exibição" navega para `/atualizar-nome-exibicao`
- "Celular" navega para `/atualizar-telefone`
- "E-mail" navega para `/atualizar-email`
- Bottom sheets (drawers) para Cor / Raça, Gênero, Renda familiar, Escolaridade e Deficiência — cada um exibe todas as opções esperadas

`**/meu-perfil/endereco`**

- Exibe heading "Endereço"

`**/meu-perfil/autorizacoes`**

- Exibe heading, texto explicativo e switch de autorização
- Label do switch reflete estado atual ("Autorizo" / "Não autorizo")
- Toggle do switch: liga sem confirmação; desliga abre drawer de confirmação (teste cancela para não alterar estado real)

`**/meu-perfil/configuracoes`**

- Exibe heading e opções de tema (Modo Claro / Modo Escuro) como radio buttons
- Alterna para Modo Escuro e restaura Modo Claro

`**/faq**`

- Exibe heading "FAQ" e texto "O que é a Plataforma PrefRio?"

---

### `e2e/meu-perfil-atualizacao.spec.ts`

Todos os testes requerem `E2E_ACCESS_TOKEN`. Fazem chamadas reais às APIs de homolog.

**Atualizar nome de exibição** (`/atualizar-nome-exibicao`)

- Smoke: input e botão "Salvar" visíveis
- Happy path completo: preenche input → clica Salvar → drawer "Nome de exibição atualizado!" → "Finalizar" usa `router.back()` → volta para `/informacoes-pessoais`

**Atualizar celular** (`/atualizar-telefone`)

- Smoke: tela "Escreva seu celular" e aviso de WhatsApp
- Happy path: preenche `(21) 99999-9999` → clica "Enviar" → toast "Token enviado" → redireciona para `/token-input` com `ddd=21&ddi=55` na URL

**Atualizar e-mail** (`/atualizar-email`)

- Smoke: input e botão "Salvar" visíveis
- Happy path robusto: tenta salvar `lucas.teste.e2e@gmail.com`; aceita tanto sucesso (drawer "Email atualizado!" → Finalizar → `/informacoes-pessoais`) quanto duplicata ("Email já cadastrado"), dependendo do estado atual da conta

**Endereço — fluxo completo** (`/atualizar-endereco`)

- Exclui endereço existente (se houver) → verifica estado vazio → clica "Adicionar"
- Busca endereço via autocomplete (`rua mora campo grande 303`) com debounce de 400 ms
- Seleciona primeira sugestão → preenche número (se ausente) e complemento no bottom sheet de detalhes → lida com CEP via ViaCEP (ativa "Sem CEP" se o lookup falhar)
- Aceita sucesso (drawer "Endereço atualizado!" → Finalizar via `router.push('/meu-perfil/endereco')`) ou "no change" (endereço já era idêntico — toast de erro da API)

---

### `e2e/empregos.spec.ts`

Cobre o módulo **Oportunidades Cariocas** (`/servicos/empregos` e rotas relacionadas). Contém **69 testes** organizados em **11 grupos**.

> Documentação detalhada de todos os cenários, tabela de regressão e instruções de cobertura: [`docs/testes-empregabilidade.md`](./testes-empregabilidade.md).

> **Helper local:** `clickActionDrawer(page, labelText)` — mesma lógica do `meu-perfil.spec.ts`, navega até a área clicável de um `ActionDiv` pelo texto do label.
>
> **Helper local:** `getFirstVagaHref(page)` — abre a home de empregos, localiza o primeiro card de vaga disponível e retorna seu `href`. Usado para evitar hardcode de IDs de vaga.

**Home de empregos — público** (`Empregos — home (público)`)

- Logo "Oportunidades Cariocas Logo" e ícone de busca apontando para `/busca?tipo=empregos` visíveis
- Header deslogado exibe ícone de ajuda linkando para `/servicos/empregos/faq`
- Seções "Vagas mais recentes" e "Encontre sua vaga" com pelo menos 1 card
- Card "Candidaturas enviadas" **não** visível sem autenticação
- Clicar no primeiro card de vaga navega para `/servicos/empregos/[id]`

**Home de empregos — autenticado** (`Empregos — home (autenticado)`) — requer `E2E_ACCESS_TOKEN`

- Header logado exibe ícone de menu linkando para `/servicos/empregos/menu` (e **não** exibe ícone de ajuda)
- Card "Candidaturas enviadas" (quando presente) aponta para `/minhas-candidaturas` e exibe o subtexto correto
- Clicar no card "Candidaturas enviadas" navega para a tela de candidaturas

**Página da vaga — público** (`Empregos — página da vaga (público)`)

- Carrega com `h1`, texto "Inscrições até" e seção "Informações gerais"
- Labels de informações gerais: Valor da Vaga, Regime de contratação, Modelo de trabalho, Local de trabalho, Data limite de inscrição
- Botões Voltar e Compartilhar visíveis (`aria-label`)
- Botão "Fazer login para se candidatar" visível sem auth
- Link da empresa (quando há CNPJ) navega para `/servicos/empresas/[cnpj]`
- Card de etapas do processo seletivo visível quando a vaga tem etapas

**Página da vaga — autenticado** (`Empregos — página da vaga (autenticado)`) — requer `E2E_ACCESS_TOKEN`

- Exibe "Candidatar-se à vaga" ou card de feedback (`.or()` para tolerar ambos os estados)
- Botão "Candidatar-se à vaga" aponta para `/inscricao` quando presente
- Vaga com candidatura exibe card de feedback ("Sua inscrição foi enviada...", "Parabéns!", etc.)

**Fluxo de candidatura — autenticado** (`Empregos — fluxo de candidatura (autenticado)`) — requer `E2E_ACCESS_TOKEN`

- Página de inscrição exibe Meu Currículo, tela de bem-vindo ou confirmar informações (`.or()` sobre os 3 estados do carousel)
- Tela de bem-vindo (quando `is_first_login = true`): título "Bem vindo ao Cadastro de oportunidades de Trabalho" e botão "Continuar" habilitado
- Tela de confirmar informações (quando dados estão incompletos): CPF no formato esperado e botão "Continuar"
- Meu Currículo no fluxo de inscrição: exibe botão "Continuar" no rodapé (ausente na versão standalone)

**Meu Currículo — standalone** (`Empregos — Meu Currículo (autenticado)`) — requer `E2E_ACCESS_TOKEN` — **seção mais extensa (~20 testes)**

- *Estrutura*: heading "Meu Currículo", 4 accordions (Formação, Experiência Profissional, Situação atual, Termos de Uso), ausência do botão "Continuar" na versão standalone
- *Accordion Formação*: abre e exibe campos (Escolaridade, Tipo de formação, Nome do Curso, Nome da Instituição, Status, Ano de conclusão, Idiomas); botões "Adicionar outra formação" / "Adicionar outro idioma" inserem novos blocos; "Remover formação" / "Remover idioma" aparecem com 2+ itens e removem corretamente; "Cancelar" fecha o accordion; drawers de Escolaridade (todas as 9 opções), Status (Completo, Em andamento, Incompleto) e Idioma
- *Discard Changes*: fechar o accordion com dados não salvos abre o modal "Descartar alterações?"; "Cancelar" mantém o accordion aberto com os dados; "Descartar" fecha e reverte para o snapshot anterior
- *Accordion Experiência Profissional*: abre com campos Cargo, Empresa, "Meu emprego atual"; botões Salvar e Cancelar visíveis; drawer "Experiência comprovada em carteira" exibe opções Sim/Não
- *Accordion Situação atual*: campo "Encontra-se" (obrigatório); drawer com opções de situação; campo condicional "Há quanto tempo procurando emprego?" aparece ao selecionar situação de desemprego; drawers de Disponibilidade e Tipo de vínculo
- *Accordion Termos de Uso*: texto dos termos e checkbox visíveis; marcar checkbox exibe ícone check verde no título do accordion

**Página da empresa — público** (`Empregos — página da empresa (público)`)

- `h1` com nome da empresa, seção "Sobre a empresa" e "Vagas ofertadas pela empresa"
- Informações: Setor, Tamanho da empresa, Especializações
- Estado com vagas: VagaCards visíveis; estado sem vagas: "Nenhuma vaga aberta no momento."
- Botão Voltar retorna para a vaga anterior (via `router.back()`)

**Minhas candidaturas — autenticado** (`Empregos — minhas candidaturas (autenticado)`) — requer `E2E_ACCESS_TOKEN`

- Heading "Minhas candidaturas"
- Estado vazio: "Você ainda não possui candidaturas enviadas"
- Estado com candidaturas: badge de status (Em análise, Aprovado, Não selecionado, Vaga encerrada, Vaga descontinuada), barra de progresso ou "Esta vaga não possui etapas."
- Card com `idVaga` é um `<a>` com `href=/servicos/empregos/[id]` e navega para a página da vaga

**Menu de empregos — autenticado** (`Empregos — menu (autenticado)`) — requer `E2E_ACCESS_TOKEN`

- Heading "Menu" com 3 itens: "Minhas candidaturas" → `/minhas-candidaturas`, "Meu currículo" → `/curriculo`, "FAQ" → `/servicos/empregos/faq`
- Cada link é testado com clique + `waitForURL` + verificação do heading da página de destino

**Busca de empregos — público** (`Empregos — busca (público)`)

- Navega para `/busca?tipo=empregos` via ícone de busca; verifica input e seção "Mais recentes" com sugestões dinâmicas de vagas
- Digitar 3+ caracteres exibe "Resultados da Pesquisa" ou mensagem de vazio
- Resultados de vagas exibem badge "Trabalho"
- Botão X limpa a busca e retorna ao estado inicial
- URL com `?q=` dispara busca automaticamente ao carregar

**FAQ de empregos — público** (`Empregos — FAQ (público)`)

- Heading "FAQ" e perguntas específicas de empregos: "O que é a Plataforma Oportunidades Cariocas?", candidatura, conta Gov.br, acompanhamento e status de candidaturas

---

### Padrões específicos do `empregos.spec.ts`

**Testes condicionais:** situações que dependem do estado do usuário (ex: ter ou não candidaturas) usam `.or()` do Playwright ou verificação com `.isVisible().catch(() => false)`:

```ts
await expect(candidatarBtn.or(feedbackCard).first()).toBeVisible({ timeout: 20000 })

const isVisible = await card.isVisible({ timeout: 5000 }).catch(() => false)
if (isVisible) { /* asserts apenas quando o estado existir */ }
```

**Sem hardcode de IDs:** todos os testes que precisam de uma vaga específica chamam `getFirstVagaHref(page)` para capturar o primeiro card disponível dinamicamente.

**Empresa condicional:** a página de empresa só é acessível quando a vaga tem CNPJ. Os testes verificam a existência do link antes de navegar e fazem `test.skip()` se não houver.

---

### `e2e/cursos.spec.ts`

Cobre o módulo **Cursos** (`/servicos/cursos/**`). **22 testes** em **9 suítes** (público + autenticado).

> Documentação detalhada (catálogo, unit/integração e tabela de regressão): [`docs/testes-cursos.md`](./testes-cursos.md).

> **Helper local:** `getFirstCourseHref(page)` — abre `/servicos/cursos`, aguarda os cards client-side e retorna o href do primeiro card **visível** de curso (sem hardcode de IDs).
>
> **Gotcha do carrossel:** os itens off-screen do carrossel "Mais recentes" têm largura/altura 0 (ocultos) e vêm antes da grade "Todos os cursos" no DOM. Os seletores de card e de chip de categoria usam `:visible` para não selecionar itens ocultos.

**Público:** home (logo, Login, cursos/vazio, card→detalhe), detalhe (título, informações/"oferecido por" + meta, CTA de inscrição), busca (redirect `/servicos/cursos/busca` → `/busca?tipo=cursos`, `?q=`), categoria (navegação + título + ícone de busca), FAQ.

**Autenticado (🔐):** header (menu `/opcoes`, perfil), menu de opções, meus cursos, certificados, alertas, detalhe (CTA ou feedback), fluxo de inscrição (`confirmar-informacoes` — steps sem submit destrutivo) e troca de turma (`trocar-turma`). Os fluxos de inscrição/troca **iteram** os cursos até achar um no estado necessário (só pulam se a conta não tiver nenhum). O submit final (`Confirmar inscrição` / `Confirmar troca`) **não** é clicado; a lógica de submit é coberta por unit tests com MSW.

---

### `e2e/carteira.spec.ts`

Smoke da carteira (autenticado): heading `Carteira`, card `CLÍNICA DA FAMÍLIA`, abas `Meus Cartões` / `Meus Pets`, estado com cartões ou vazio, aba Pets com pets ou estado vazio. Conteúdo depende de `/api/user/wallet` (timeouts generosos).

---

### `e2e/auth-ux.spec.ts`

Telas de UX de autenticação (público): `/autenticacao-necessaria/carteira` (h1 `Carteira`, CTA gov.br, link `Crie uma conta`) e `/sessao-expirada` (h2 `Sessão Expirada`, CTA gov.br, botão `Continuar sem fazer login`).

---

### `e2e/servicos.spec.ts` — ⏭️ **SKIP intencional (fora de escopo)**

Cobrem a rota `/servicos` e a navegação por categoria — ou seja, a **Carta de
Serviços**, que está em migração (integração Pref.Rio Carta de Serviços / SF-Mule).
A UI e as rotas de `/servicos` vão mudar, então o arquivo inteiro está marcado com
`test.describe.skip(...)` para aparecer explicitamente como *skipped* no relatório.
**Reativar/estabilizar estes testes faz parte do trabalho pós-migração** — não mexer
neles agora.

Cenários (atualmente skipados):

- Exibe headings "Serviços", "Mais acessados" e "Categorias" na página principal
- Clicar no card "CADRio Agendamento" navega para a página do serviço
- Clicar na categoria "Cidade" navega para `/servicos/categoria/cidade` e abre um detalhe

---

## CI — GitHub Actions (job `e2e` em `.github/workflows/pr-quality-gate.yaml`)

Os testes E2E rodam como o job **`e2e`** dentro do quality gate de PR
([`pr-quality-gate.yaml`](../.github/workflows/pr-quality-gate.yaml)), e o resultado
entra no resumo final do gate (linha "E2E Tests"). Não há mais um workflow
`playwright.yml` dedicado.

**Passos (resumo):**

1. `actions/checkout` + `actions/setup-node`
2. `npm ci`
3. `npx playwright install chromium --with-deps`
4. **Prepare E2E credentials** (roda **antes do build**): decide se o run **exige**
   auth e valida as credenciais:
   - **PR de fork** → `E2E_REQUIRE_AUTH=false` (o GitHub não passa secrets a
     forks; roda só o público, sem falhar).
   - **PR do Dependabot** (`github.actor == 'dependabot[bot]'`) → idem: o run
     recebe só os secrets de Dependabot, não os de Actions. A suíte autenticada
     volta a rodar no próximo PR same-repo depois do merge do bump.
   - **Push / PR same-repo** → `E2E_REQUIRE_AUTH=true` e exige:
     - **Token de auth**: `access_token` **mintado na hora** a partir de
       `E2E_REFRESH_TOKEN` (grant `refresh_token` no Keycloak, usando
       `IDENTIDADE_CARIOCA_CLIENT_SECRET`). Se o Keycloak recusar o refresh token,
       o passo **falha** com o código e a descrição do erro (ex.:
       `invalid_grant: Token is not active`) — **não** cai no
       `E2E_ACCESS_TOKEN` estático. Ver [Renovar o E2E_REFRESH_TOKEN](#renovar-o-e2e_refresh_token).
       Sem `E2E_REFRESH_TOKEN`, vale o `E2E_ACCESS_TOKEN` estático, desde que seja
       do emissor da v2 (`https://id-staging.rio.gov.br/realms/rio`) e não esteja
       vencido; ele não é renovado e vale 5 minutos, então o passo avisa.
     - **`GOOGLE_MAPS_API_KEY`**: usado em runtime por `/api/address-autocomplete`
       e `/api/cep-lookup` (autocomplete de endereço em `/meu-perfil`).
     - **`API_KEY_SUBPAV_OSA_SMS`**: usado em runtime por `src/lib/health-unit.ts`
       (dados de unidade de saúde em `/carteira`). Sem ele, a API responde erro
       não-JSON e o app loga `SyntaxError` no `response.json()`.
   - **Faltando qualquer credencial num run same-repo** → o passo **falha rápido**
     com uma anotação `::error::` **consolidada** listando o que falta (**antes**
     do build e da suíte, sem stack trace nem retries), em vez de deixar testes
     sumirem como skip/falha buried e o CI virar sinal confuso.
5. `npm run build`
6. `npm run test:e2e` com os envs (herda `E2E_ACCESS_TOKEN`/`E2E_REQUIRE_AUTH` do
   passo anterior + valores de homolog):
   - `COURSES_BASE_API_URL`, `BASE_API_URL_APP_BUSCA_SEARCH`,
     `BASE_API_URL_SUBPAV_OSA_API`, `BASE_API_URL_RMI`, `BASE_API_URL_APP_CATALOGO`
     (apontando para `services.staging.app.dados.rio`)
7. Upload do `playwright-report/` como artifact.

**Secrets do CI (job `e2e`):**

| Secret | Uso |
| ------ | --- |
| `E2E_REFRESH_TOKEN` | **Preferido.** Refresh token da conta de teste na Identidade Carioca v2 de staging; o CI minta um `access_token` fresco a cada run e o middleware o usa para renovar durante a suíte. **Vence** (ver [Renovar o E2E_REFRESH_TOKEN](#renovar-o-e2e_refresh_token)). |
| `IDENTIDADE_CARIOCA_CLIENT_SECRET` | Client secret do Keycloak (`superapp` é client confidencial) — necessário para o mint. |
| `E2E_ACCESS_TOKEN` | Só é usado **sem** `E2E_REFRESH_TOKEN`. Precisa ser da v2 e estar válido; vale 5 minutos e não é renovado, então serve só para depuração. |
| `GOOGLE_MAPS_API_KEY` | Google Places (autocomplete de endereço + CEP) do fluxo de `/meu-perfil/endereco`. Sem ele, o run same-repo falha no passo de credenciais. |
| `API_KEY_SUBPAV_OSA_SMS` | API SUBPAV/OSA (dados de unidade de saúde em `/carteira`). Sem ele, o run same-repo falha no passo de credenciais. |

> Em run same-repo, o passo **Prepare E2E credentials** exige **token de auth**,
> `GOOGLE_MAPS_API_KEY` _e_ `API_KEY_SUBPAV_OSA_SMS`. Faltando qualquer um, o job
> falha rápido com um erro claro listando o que provisionar (Settings → Secrets).
> Forks rodam só o público.

### Renovar o E2E_REFRESH_TOKEN

**Sintoma.** O passo **Prepare E2E credentials** falha com
`E2E: o Keycloak recusou o E2E_REFRESH_TOKEN` e o motivo do Keycloak, em geral
`invalid_grant: Token is not active` ou `invalid_grant: Session not active`.

Até dezembro de 2026, o passo caía em silêncio no `E2E_ACCESS_TOKEN` estático.
O middleware aceitava esse token, porque só olha o `exp`, mas os serviços de
staging o recusavam (pelo comportamento, era um token de validade longa de antes
da troca para a v2). Por
isso as páginas abriam "logadas" e os testes autenticados que dependem de dados
(Carteira, Meu Currículo, área do candidato, Meus cursos) caíam por timeout em
todos os PRs.

**Por que vence.** Um refresh token comum da v2 pertence a uma sessão de
navegador: vence quando a sessão fica parada ou chega ao limite máximo, e o
Keycloak troca o refresh token a cada renovação. Guardado num secret, ele não é
renovado e para de funcionar em pouco tempo.

**Como renovar:**

1. **De preferência, um token offline** (`scope=offline_access`). Ele não depende
   da sessão do navegador e continua válido enquanto for usado dentro do prazo
   de inatividade de sessões offline do realm. Precisa que o client `superapp`
   aceite o scope `offline_access`; se não aceitar, peça ao time da Identidade
   Carioca.
   1. Numa aba anônima, com o DevTools aberto na aba Network e
      **Preserve log** marcado, abra:
      `https://id-staging.rio.gov.br/realms/rio/protocol/openid-connect/auth?client_id=superapp&response_type=code&scope=openid%20offline_access&redirect_uri=https%3A%2F%2Fstaging.app.dados.rio%2Fapi%2Fauth%2Fcallback%2Fkeycloak&state=e2e`
   2. Entre com a conta de teste do E2E. O superapp recusa o retorno, porque o
      `state` não confere, e volta para a home sem usar o código.
   3. Na aba Network, copie o valor de `code` da chamada a
      `/api/auth/callback/keycloak`. Ele vale cerca de 1 minuto.
   4. Troque o código pelo token, no terminal:

      ```bash
      curl -s -X POST https://id-staging.rio.gov.br/realms/rio/protocol/openid-connect/token \
        -d grant_type=authorization_code -d client_id=superapp \
        -d client_secret="$IDENTIDADE_CARIOCA_CLIENT_SECRET" \
        -d redirect_uri=https://staging.app.dados.rio/api/auth/callback/keycloak \
        -d code="<code>" | jq -r .refresh_token
      ```

2. **Alternativa rápida, que vence de novo** em cerca de um dia: entre em
   `https://staging.app.dados.rio` com a conta de teste e copie o cookie
   `refresh_token` (DevTools → Application → Cookies).
3. Em **Settings → Secrets and variables → Actions**, atualize o
   `E2E_REFRESH_TOKEN`. Se o `E2E_ACCESS_TOKEN` estático for antigo, apague-o:
   com o refresh token configurado ele não é usado.
4. Rode de novo o quality gate de um PR. No passo **Prepare E2E credentials**
   deve aparecer `Access token mintado a partir do refresh_token.`, e no passo
   **Run E2E tests**, ao longo da suíte, linhas
   `[AUTH_MIDDLEWARE] Token refreshed successfully`.

Se aparecer `[AUTH_MIDDLEWARE] Token refresh rejected` durante a suíte, o
Keycloak está recusando o **reuso** do mesmo refresh token. Isso acontece com
a opção de revogar o refresh token a cada uso ligada no realm. Nesse caso, o
token do E2E precisa de um client ou realm sem essa opção.

---

## Limitações conhecidas

- **WebKit e firefox desativados**: TODO: add no futuro, porém com o tradeoff do tempo de execução da suite de testes.
- **Dados dinâmicos de categoria**: o nome exibido no `h1` da página de categoria vem da API; o teste usa `toContainText` para tolerar variações no nome retornado.
- **Dados dinâmicos da API**: asserts da home que dependem de categorias/nomes vindos da API podem flutuar; preferir `data-testid` ou contagens mínimas.
- **OTP / WhatsApp**: o teste de atualização de telefone (`atualizar-telefone`) envia um token real para `(21) 99999-9999` e depende do serviço externo de mensageria (**SFMC**) do homolog. Quando esse serviço está indisponível (ex.: retornando 404), o app exibe "Oops! Houve um erro"; nesse caso o teste do fluxo feliz **pula em runtime** com motivo claro (dependência externa) em vez de falhar. O smoke test (a tela renderiza) continua rodando.
- **Estado da conta de teste**: testes de e-mail e endereço dependem do estado atual da conta associada ao `E2E_ACCESS_TOKEN`; o estado pode variar entre execuções.

### Skips intencionais (revisados)

| Local | Tipo | Motivo |
| ----- | ---- | ------ |
| `servicos.spec.ts` (arquivo todo) | `describe.skip` | Carta de Serviços em migração — **fora de escopo até a migração** |
| `meu-perfil-atualizacao.spec.ts` — fluxo feliz de telefone | skip em runtime | Serviço externo SFMC indisponível (dependência externa) |
| `empregos.spec.ts` — testes dependentes de vaga ("Mais recentes", página da vaga/empresa) | skip **discriminante** em runtime | Homolog sem vaga `publicado_ativo` (dado do ambiente). **Só pula** se a API confirmar 0 vagas ativas; **falha** se houver vagas e a home não renderizar (bug) ou a API cair. Um **canário** não pula. |
| `empregos.spec.ts` — inscrição / candidatura | skip em runtime | Conta já possui candidatura para a 1ª vaga (estado dinâmico da conta) |
| `empregos.spec.ts` — página da empresa (2 testes) | skip em runtime | 1ª vaga sem CNPJ de empresa vinculado (estado dinâmico dos dados) |
| `divida-ativa.spec.ts` — lista de imóveis | skip sem `BASE_API_URL_DIVIDA_ATIVA` | A lista é buscada no servidor (`page.route()` não intercepta); sem a API a página cai no error boundary. A URL de homolog ainda não está provisionada para o CI |

Os demais `test.skip(!hasE2EAuth(), …)` são **gates de autenticação**: só pulam
quando `E2E_ACCESS_TOKEN` não está definido (ex.: PRs de fork sem secrets).

---

## Próximos passos

- Adicionar cobertura para:
  - ~~busca~~ ✅ coberto em `empregos.spec.ts` (grupo "busca (público)")
  - ~~cursos~~ ✅ coberto em `cursos.spec.ts` (ver [`testes-cursos.md`](./testes-cursos.md))
  - mei
  - ~~empregabilidade~~ ✅ coberto em `empregos.spec.ts`
- Incluir cobertura para WebKit/Firefox 
- Criar um projeto Playwright dedicado só para testes públicos (útil para PRs de forks sem secrets)
- Adicionar `data-testid` nos elementos mais usados pelos testes para desacoplar dos textos de UI

