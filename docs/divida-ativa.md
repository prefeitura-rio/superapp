# Dívida Ativa Imobiliária

Módulo do portal do cidadão para os serviços de dívida ativa imobiliária que saem dos
portlets Liferay 6.2 da Prefeitura: cadastro de imóveis, parcelamento de débitos e
acompanhamento de requerimentos.

> **Estado atual: Fase 1 concluída, Fase 2 ("Meus Imóveis") entregue e integrada à API real.**
> Existem gating, contrato real, client gerado, camada de mapeamento, landing, DAL, Server
> Actions e o cadastro de imóveis (lista, inclusão, exclusão). As regras fiscais continuam nos
> sistemas corporativos (DAM/PGM); este módulo é camada de apresentação sobre a API de
> integração em Quarkus (`api-imoveis`), escrita fora deste repo.
>
> **O contrato provisório foi substituído pelo real em 17/08/2026**, colhido então da máquina
> do dev e conferido por chamada ao vivo. Em **31/08/2026 a API ganhou ambiente de
> homologação** (`https://api-appimoveishom.apps.ocp.rio.gov.br`) e o spec foi atualizado a
> partir dele. A [tabela de premissas](#tabela-de-premissas-do-contrato) traz o veredito de
> cada uma.
>
> ✅ **A premissa P20 caiu — para o nosso lado.** A API expõe
> `GET /imoveis/{inscricao}/cadastro`, uma consulta ao `WSFazenda_Iptu` que **não grava**. É a
> saída A que este documento pedia, e `/divida-ativa/imoveis/novo/confirmar` passou a
> funcionar para imóvel novo.
>
> ⚠️ **Ainda em aberto:** nada da Fase 3 foi integrado. A API não liga schema de resposta às
> operações de dívida ativa, então os oito endpoints que a fase precisa chegam sem tipo.
>
> Parcelamento e acompanhamento (Fase 3) estão integrados. O acompanhamento tem a entrada
> (`/divida-ativa/acompanhamento`), a lista "Meus requerimentos" e a consulta por protocolo,
> todas sobre `GET /divida-ativa/requerimentos`. O texto da situação ("Andamento") depende
> de um campo novo da API, `descricaoSituacao`, cujo nome no DAM ainda precisa ser
> confirmado em homologação — ver premissa P8.

## Sumário

- [Visão geral](#visão-geral)
- [A landing e a fronteira do escopo](#a-landing-e-a-fronteira-do-escopo)
- [Decisões de design fechadas](#decisões-de-design-fechadas-17082026)
- [Feature flag](#feature-flag)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Estrutura de arquivos](#estrutura-de-arquivos)
- [Contrato real (`api-imoveis`)](#contrato-real-api-imoveis)
- [Tabela de premissas do contrato](#tabela-de-premissas-do-contrato)
- [Camada de mapeamento](#camada-de-mapeamento)
- [Desenvolvendo sem a API](#desenvolvendo-sem-a-api)
- [Regenerar o client](#regenerar-o-client)
- [A integração — o que foi feito e o que ficou](#a-integração--o-que-foi-feito-e-o-que-ficou)

## Visão geral

Três serviços reconstruídos aqui, entregues em fases:

| Serviço | Rota | Fase | Marco |
|---|---|---|---|
| Cadastro de Imóveis ("Meus Imóveis") | `/divida-ativa/imoveis` | 2 | Marco 2 — 18/09/2026 |
| Parcelamento de débitos | `/divida-ativa/parcelamento` | 3 | Marco 3 — 23/10/2026 |
| Acompanhamento de requerimento | `/divida-ativa/acompanhamento` | 3 | Marco 3 — 23/10/2026 |

A numeração acompanha o plano de implementação: **Fase 1 é a fundação** (o que já existe —
gating, contrato, client, mappers, landing), e por isso nenhum serviço aparece nela. Cite
sempre o marco junto da fase — parcelamento e acompanhamento dividem a mesma fase.

Front-end e back-end foram desenvolvidos em paralelo e independentes: as telas são
construídas contra um **contrato OpenAPI provisório escrito por nós**, e a integração com a
API real é uma fase dedicada no fim. É isso que a [camada de mapeamento](#camada-de-mapeamento)
protege.

## Login obrigatório

O módulo inteiro exige sessão id.rio. A proteção **não vem do nome do grupo de rotas**
`(logged-in)` — nome de pasta não tem efeito nenhum no middleware. Ela vem de `/divida-ativa`
estar **fora** da allowlist `publicRoutes` de `src/middleware.ts`: rota que não casa com a
allowlist e não tem `access_token` é redirecionada para o login, com a URL de origem
preservada para o retorno.

Consequência prática: **o módulo não pode morar sob `/servicos/*`**. Aquele prefixo está na
allowlist com curinga, então qualquer rota abaixo dele é pública, independente da pasta em que
o arquivo esteja. Foi por isso que a landing saiu de `/servicos/divida-ativa` para
`/divida-ativa`. `src/__tests__/middleware.test.ts` trava esse comportamento.

CPF sempre de `getUserInfoFromToken()`, nunca de parâmetro de rota ou query.

## A landing e a fronteira do escopo

`/divida-ativa` lê **uma** informação do cidadão: quantos imóveis ele cadastrou, para o
contador do card "Meus imóveis". A leitura é feita pelo DAL com `no-store` e, se falhar, o
card fica sem o número em vez de derrubar a página — a lista de serviços não pode cair por
causa de um contador. Fora isso, a landing continua sendo só a porta de entrada.

Ela lista **cinco** serviços, e essa diferença entre cinco e três é deliberada.

> Nenhuma página deste repo é prerenderizada: o root layout lê `headers()` para o nonce da
> CSP, então tudo é renderizado sob demanda. `export const dynamic = 'force-static'` seria
> inerte aqui — não use.

| Serviço na landing | Destino |
|---|---|
| Emitir guia à vista ou liquidar débitos | **externo** — portal legado |
| Emitir guia – parcela em atraso (regularização) | **externo** — portal legado |
| Emitir segunda via de guia de pagamento | **externo** — portal legado |
| Parcelar débitos | interno, Fase 3 (Marco 3) |
| Acompanhar requerimento de parcelamento | interno, Fase 3 (Marco 3) |

Os três primeiros foram **retirados do escopo de modernização pela diretoria**: continuam
existindo no portal legado e não são reconstruídos aqui. A landing os oferece como link
externo para não deixar um buraco na jornada do cidadão.

**Exceção, decidida em 15/10/2026:** dentro do parcelamento, a tela "Revise as informações de
pagamento" tem o botão "Imprimir Guia a Vista", e ele **emite no app**, como o portal legado faz
nesse ponto: emite a guia à vista das CDAs selecionadas (`POST /divida-ativa/avista/emitir`) e
abre o PDF servido pelo DAM Internet. A emissão usa a mesma data da revisão, para a guia sair
com os valores da tela. O card "Emitir guia à vista ou liquidar débitos" da landing continua
externo — a liquidação segue fora do escopo.

Todo link externo passa por um bottom sheet de confirmação (`ExternalLinkDrawer`), porque o
design exige aviso explícito sempre que o cidadão sai do ambiente nativo do app — **mesmo
para um portal oficial da Prefeitura**. As URLs ficam em `src/constants/divida-ativa-links.ts`.

### Divergências entre o design e o escopo

O Figma é a especificação (copy inclusive), mas ele foi desenhado a partir do portal legado e
não conhece todas as regras de negócio. Duas divergências conhecidas:

- **"Meus Imóveis" não existe no Figma, mas é requisito de projeto.** O desenho vai direto da
  landing para uma tela de consulta com três campos livres (nº da inscrição imobiliária, nº da
  CDA, nº da execução fiscal). O cadastro de imóveis é **requisito de produto confirmado** e
  entra na Fase 2 (Marco 2 — 18/09).

  O papel dele é preciso: **no modo de busca por inscrição imobiliária**, o cidadão escolhe um
  imóvel já salvo em vez de digitar o número. Não é um fluxo paralelo à consulta nem uma porta
  de entrada concorrente — é conveniência **dentro de um dos três modos**. Os outros dois
  modos (CDA e execução fiscal) não passam por "Meus Imóveis".

  **Resolvido em 17/08/2026:** o Figma novo cobre a lista, a inclusão em três telas e o aviso
  de exclusão, e a landing ganhou o card "Meus imóveis" com contador. Continua **em aberto** o
  seletor de imóvel salvo dentro do campo de inscrição imobiliária da tela de consulta — ele
  pertence à Fase 3, junto com a própria tela de consulta.

  Duas decisões do time sobre esse Figma, tomadas em 17/08/2026:

  - O protótipo novo desenhou os itens de serviço **sem** o chevron que o desenho anterior
    tinha. Tratado como esquecimento: o chevron foi mantido.
  - O campo da inscrição aparece no Figma em duas variantes (campo aberto e dígitos separados
    estilo OTP). O formato de posições fixas foi descartado: é campo aberto. Desde dez/2026
    o campo não tem máscara (ver D7).
- **A consulta aceita três identificadores.** O contrato real cobre os três (e mais um, nº de
  guia de pagamento), mas exige a inscrição no path — então quem chega só com a carta de
  cobrança continua sem porta de entrada. Ver premissa P18.
- **Dados do requerente e de correspondência não estão no Figma** (decidido em 19/10/2026).
  O portal legado e a `api-imoveis` exigem telefone e e-mail do requerente e um endereço de
  correspondência completo; sem eles a API recusa o requerimento. Pelo prazo, as telas foram
  feitas pelo time e **aguardam aprovação ou ajuste do designer**. Ficam entre o vínculo e os
  documentos — "Confirme seus dados" e "Endereço de correspondência" —, pré-preenchidas com o
  perfil id.rio, e a revisão ganhou os blocos correspondentes com "Editar". Os dados ficam no
  `sessionStorage`, não na URL (dado pessoal).
- **Endurecimento do envio (review da PR, 26/10/2026).**
  - Links de PDF (guia à vista e comprovante) só viram `href` com `https` em `rio.rj.gov.br`
    ou subdomínio (`urlPdfDaPrefeitura`). O comprovante não passa mais pela URL da
    confirmação: a tela o busca no servidor pelo protocolo (`ComprovanteRequerimento`).
  - **Correção (homologação, 11/12/2026):** o comprovante vem de
    `GET /divida-ativa/requerimentos/{protocolo}/comprovante`
    (`getDalDividaAtivaComprovanteRequerimento`), e não da consulta por protocolo. A
    consulta nunca traz `urlComprovante`, porque a API só o preenche na resposta do envio. Por
    isso o botão "Baixar comprovante" nunca aparecia. Qualquer falha esconde o botão sem
    derrubar a confirmação.
  - `enviarRequerimento` revalida os anexos (tipo do enum, um por tipo, extensão
    pdf/jpg/jpeg/png/gif, tamanho decodificado por tipo, base64 válido). ~~Refaz a
    simulação~~: removido em 11/12/2026. A `api-imoveis` já ressimula e recusa a quantidade
    que o DAM não oferece, e nunca repassa `valor1aParcela` ao DAM. A simulação no front era
    uma segunda ida ao DAM que, somada ao envio, estourava o tempo limite com o requerimento
    já gravado: o cidadão via "Não conseguimos confirmar o envio" e não chegava à
    confirmação. Do cliente só vão as escolhas (CDAs, data, quantidade de parcelas).
  - **Tempo limite das emissões (11/12/2026).** O envio do requerimento e a emissão da guia à
    vista usam 55 s (`getDividaAtivaEmissaoTimeoutMs`, variável
    `DIVIDA_ATIVA_API_EMISSAO_TIMEOUT_MS`) em vez dos 25 s das gravações. A API reconsulta as
    CDAs (~16 s), grava no DAM e espera o PDF. O limite fica abaixo dos 60 s em que o
    balanceador corta a Server Action. Estourar não desfaz o que o DAM gravou, então as duas
    actions devolvem uma mensagem que manda conferir antes de repetir: o acompanhamento ou a
    segunda via. A guia à vista lançava a exceção, e o `error.tsx` tirava o cidadão da tela.
  - IP do cidadão: `x-envoy-external-address`; sem ele, o último hop do `X-Forwarded-For`.
    Nunca o primeiro, que o cliente controla.
  - Anexos só em memória, no layout do wizard (`DocumentosRequerimentoProvider`): saem ao
    deixar o fluxo e não dependem da cota do `sessionStorage`.

### Decisões de design fechadas (17/08/2026)

Tomadas na reconciliação do contrato, depois de ver o que a API real devolve. As que dependiam
de padrão do repositório foram resolvidas olhando o repositório, não opinando.

| # | Assunto | Decisão | Onde vale |
|---|---|---|---|
| D1 | Estado de carregamento | Usar o padrão do repo: `loading.tsx` + `Skeleton` fiel ao layout (53 arquivos usam). **Já aplicado** em todas as rotas do módulo | feito |
| D2 | Mensagens de erro da API | Mapear os casos conhecidos para copy do produto; os desconhecidos saem como a API mandou. Ver `COPY_POR_MENSAGEM_API` | feito |
| D3 | Falha de mutação | `toast.error`, que é o padrão inequívoco do repo (28 arquivos; o formulário canônico `atualizar-endereco` faz exatamente isso). Sem tela dedicada | feito |
| D4 | Desconto | Exibir valor absoluto em reais — a API não tem percentual (P6) | Fase 3 |
| D5 | Honorários | **Exibir principal e honorários separados**, para o cidadão identificar o que é o quê. **Não há escolha a fazer:** o parcelamento seleciona só `cdas` | Fase 3 |
| D6 | Escolha da data de vencimento | O Figma **tem** a tela (lista de datas, seleção única, "Continuar"). Casa com `dataVencimento` único | Fase 3 |
| D7 | Máscara da inscrição | **Sem máscara** (homologação, dez/2026): a inscrição sempre aparece com 8 dígitos, completada com zeros à esquerda, nas pesquisas, na inclusão e nas demais telas | feito |
| D8 | Validação de formato | **De 1 a 8 dígitos** (homologação, dez/2026; antes era 7–8). O cidadão pode digitar sem os zeros à esquerda: o front completa até 8 posições (`18` → `00000018`) antes de chamar a API, em todos os fluxos. A API também completa no cadastro e nas consultas de imóveis | feito |
| D9 | Requerimento já aberto | **Quem decide é o DAM.** Se `selecionavelParcelamento` vier `true`, permitir — mesmo havendo protocolo aberto. Exibir o número e um link para o acompanhamento, **sem bloquear** | Fase 3 |

**D5 em detalhe — por que não há escolha.** O array separado `honorarios` existe apenas no
`GuiaOperacaoRequest`, que serve guia à vista, liquidação e regularização — os fluxos que a
diretoria retirou do escopo. `ParcelamentoSimularRequest` e `RequerimentoParcelamentoRequest`
recebem **só `cdas`**. A confirmação mais limpa está no próprio `CdaResponse`: as flags de
elegibilidade vêm em par para os fluxos fora do escopo (`habilitadaAvistaPrincipal` /
`habilitadaAvistaHonorarios`), mas a do parcelamento é única — `selecionavelParcelamento`, sem
contraparte para honorários. O cidadão escolhe a CDA e leva principal e honorários juntos; a
quebra (`saldoPrincipal`, `descontoPrincipal`, `saldoHonorarios`, `descontoHonorarios`, que a
simulação devolve por CDA) é **exibição**, não seleção.

**D9 em detalhe — o front não inventa bloqueio.** São dois campos com papéis distintos:
`selecionavelParcelamento` diz **se pode**; `protocoloRequerimentoAberto` diz **por que não** e
**para onde ir**. A decisão do time é não derivar um do outro: se o DAM disser que pode, pode —
ainda que exista protocolo aberto. Um protocolo preenchido rende informação e um caminho para o
acompanhamento, nunca um impedimento inventado aqui. É a regra de ouro nº 9 do plano aplicada:
elegibilidade e vínculo requerimento×CPF são regra de negócio da API.

## Feature flag

O módulo inteiro está atrás de `NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA`. **Ausente ou diferente de
`'true'` esconde tudo**: o bloco em `src/middleware.ts` reescreve para `/not-found` tanto a
raiz quanto qualquer rota filha.

```ts
const isDividaAtivaEnabled = process.env.NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA === 'true'
const isDividaAtivaRoute =
  path === '/divida-ativa' || path.startsWith('/divida-ativa/')
```

**Por que um booleano e não a allowlist `NEXT_PUBLIC_FEATURE_FLAG`:** a semântica da
allowlist é invertida — o valor `'false'`, que é o usado em dev e em staging, significa
*tudo visível*. Ela não esconderia o módulo justamente no ambiente onde ele precisa ficar
escondido durante a homologação. O padrão booleano segue o precedente de
`NEXT_PUBLIC_FEATURE_CHAMADOS`.

Valores por ambiente:

| Ambiente | Valor | Onde |
|---|---|---|
| Local | `true` | `.env.example` / `.env` |
| CI (quality gate) | `true` | `pr-quality-gate.yaml` |
| Staging | `false` | `deploy-staging.yaml` |
| Produção | `false` | `release-production.yaml` |

Ligar em produção é decisão de release do time Pref.Rio, não de um PR de feature. Como
`NEXT_PUBLIC_*` é congelada no build, mudar o valor exige rebuild.

### A flag também controla o ponto de entrada

O card "Dívida Ativa" da home (`src/constants/most-accessed-services.ts`) troca de destino
junto com a flag: ligada, leva ao módulo; desligada, segue apontando para a página do
catálogo, exatamente como antes.

Sem isso o módulo fica **inalcançável pela navegação** quando a flag é ligada para
homologação — o middleware libera a rota, mas nada no app leva até ela e o testador precisa
digitar a URL. Apontar o card em definitivo, removendo o condicional, é decisão de release do
time Pref.Rio.

> O card não aparece em `/servicos`: aquela página renderiza `<MostAccessedServiceCards
> limit={4} />` e Dívida Ativa é o sexto item da lista. É comportamento anterior a este
> módulo, independente da flag. A entrada é pela home.

> **Nota:** o time Pref.Rio pretende evoluir o middleware para um mecanismo de allowlist com
> curinga de path (`/divida-ativa/*`). Quando isso acontecer, este bloco booleano
> pode ser substituído — o comportamento esperado (raiz e filhas ocultas por padrão) é o
> mesmo, e `src/__tests__/middleware.test.ts` cobre esse contrato.

## Variáveis de ambiente

| Variável | Tipo | Resolvida | Observação |
|---|---|---|---|
| `BASE_API_URL_DIVIDA_ATIVA` | server-only | runtime | URL da API de integração. **Nunca** `NEXT_PUBLIC_`, nunca no Dockerfile nem nos workflows. `custom-fetch-divida-ativa.ts` lança erro explícito se estiver ausente |
| `NEXT_PUBLIC_FEATURE_DIVIDA_ATIVA` | pública | build time | Gating. Está nos seis lugares exigidos: `.env.example`, `Dockerfile` (ARG + ENV), `pr-quality-gate.yaml` (build do Playwright e dry-run do Docker), `deploy-staging.yaml`, `release-production.yaml` |

Ambas estão em `TEST_ENV` / `setupTestEnv()` de `src/test/mocks/env.ts` para os testes que
exercitam o mutator.

> ⚠️ **Provisionamento pendente:** `BASE_API_URL_DIVIDA_ATIVA` precisa ser criada no segredo
> gerenciado pelo Infisical (`app-secrets`) para staging e produção. Isso vive fora deste
> repositório e **não sai de um PR daqui** — alguém precisa provisionar.

## Estrutura de arquivos

```
divida-ativa-api.yaml                 # contrato real da api-imoveis (raiz) — cópia fiel
custom-fetch-divida-ativa.ts          # mutator do Orval (raiz)
src/app/(app)/(logged-in)/divida-ativa/   # rotas — fora de /servicos/*, exigem login
src/app/components/divida-ativa/      # componentes do módulo
src/actions/divida-ativa/             # Server Actions (mutações)
src/http-divida-ativa/                # GERADO pelo Orval — não editar à mão
src/types/divida-ativa.ts             # tipos de visão (linguagem do produto)
src/lib/divida-ativa-mappers.ts       # camada anti-corrupção
src/lib/divida-ativa-utils.ts         # máscara e normalização da inscrição (client-safe)
src/lib/dal.ts                        # leituras do módulo (no-store)
src/middleware.ts                     # bloco de gating
```

### Rotas

| Rota | O que faz |
|---|---|
| `/divida-ativa` | Landing: card "Meus imóveis" com contador + cinco serviços |
| `/divida-ativa/imoveis` | Lista dos imóveis do cidadão, com menu de ações por imóvel |
| `/divida-ativa/imoveis/[id]/nome` | Edição do nome de um imóvel já cadastrado |
| `/divida-ativa/imoveis/novo` | Campo da inscrição imobiliária, com máscara |
| `/divida-ativa/imoveis/novo/confirmar?inscricao=` | Consulta ao sistema fiscal e confirmação |
| `/divida-ativa/imoveis/novo/sucesso` | "Imóvel adicionado!" |
| `/divida-ativa/acompanhamento` | Entrada do acompanhamento: card "Meus requerimentos" + campo do n° do protocolo (sem o ano) |
| `/divida-ativa/acompanhamento/requerimentos` | "Meus requerimentos": `GET /divida-ativa/requerimentos`, contribuinte em destaque |
| `/divida-ativa/acompanhamento/requerimentos/[protocolo]` | Um requerimento: `GET /divida-ativa/requerimentos?protocolo=` (número sem o ano), protocolo em destaque |

### Ações do requerimento no acompanhamento

Cada card de requerimento (nas duas telas) tem as ações do portal legado
(`tb_consulta_requerimento_parcelamento_dam.jsp`), com as mesmas regras, que são também as
que a `api-imoveis` confere. Nenhuma depende do texto do andamento, que o DAM não documenta:

| Ação | Aparece quando | Chamada |
|------|----------------|---------|
| **Emitir guia de parcelamento** | `requerimentoGuiaPagamentoId` preenchido: o DAM gerou a guia ao aprovar | `GET /divida-ativa/requerimentos/{protocolo}/formulario` (`emitirGuiaParcelamento`): formulário da guia, `numVia=1`, `qtdeCotas=12` |
| **Cancelar requerimento** | `datResposta` vazio: a Procuradoria ainda não respondeu (`respondido`) | `POST /divida-ativa/requerimentos/{protocolo}/cancelar` (`cancelarRequerimento`): rejeição com motivo 4, "Cancelamento realizado pelo próprio contribuinte" |

- `respondido` vem de `datResposta` preenchido, e não de `respondidoEm`: uma data em formato
  que o parser não lê vira `respondidoEm: null` e reabriria o cancelamento.
- A guia segue o padrão da guia à vista: o botão gera o PDF e vira o link "Abrir guia (PDF)".
  Gerar não cria nada no DAM, então repetir é seguro.
- O legado cancelava num clique. Aqui o botão abre uma confirmação (`BottomSheet`), porque o
  cancelamento não se desfaz. Com sucesso, a action revalida as duas telas e o card volta
  com o andamento novo, sem o botão.
- As duas actions usam o tempo limite das emissões (55 s). Falha sem resposta no
  cancelamento manda conferir o andamento antes de repetir.

### O cadastro de um imóvel são quatro telas e duas chamadas

O fluxo é `novo` (campo da inscrição) → `confirmar` (o cidadão confere o imóvel) → `nome`
(escolhe um nome, opcional) → `sucesso`. A tela do campo **não** chama a API: ela valida o
formato e leva os dígitos para a URL da confirmação. Quem consulta é o Server Component de
`confirmar`, e quem grava é a Server Action disparada pelo "Continuar" do passo do **nome**
— a ordem confirmação-antes-do-nome é decisão de produto (19/08/2026). Essa separação entre
consultar e gravar é a premissa P20 — no legado, consultar já cadastrava.

A inscrição trafega e é exibida **somente com dígitos, sempre com 8 posições**, sem máscara
(decisões D7 e D8). No campo, `digitarInscricaoImobiliaria` só filtra dígitos (até 8); no
envio, `completarInscricaoImobiliaria` completa com zeros à esquerda (`18` → `00000018`), e é
esse valor que vai para a URL, para a action e para a API. As telas de leitura usam a mesma
função, então o número exibido é sempre o completo.

### A fronteira que precisa ser respeitada

**Nenhum componente, página ou teste de UI importa de `src/http-divida-ativa/`.** O tipo
gerado é consumido apenas pelo DAL, pelas Server Actions e pelos mappers. Componentes falam
só a linguagem de `src/types/divida-ativa.ts` (`imovel.inscricao`, `debito.situacao`).

É essa fronteira que faz a troca do contrato ser um ajuste de mapper em vez de uma varredura
de telas. Se um dia o typecheck acusar erro de contrato dentro de um componente, a fronteira
vazou: conserte a fronteira, não só o erro.

## Contrato real (`api-imoveis`)

`divida-ativa-api.yaml` é uma **cópia fiel** do documento OpenAPI que a `api-imoveis` serve em
`/swagger`. Não editamos o arquivo: a procedência fica no commit e aqui.

Desde 31/08/2026 a fonte é a **instância de homologação**,
`https://api-appimoveishom.apps.ocp.rio.gov.br/swagger` — antes era o notebook do dev
(`http://10.5.225.173:8080`), que não servia de fonte para ninguém além dele.

O `input` do Orval continua apontando para o **arquivo local**, e é decisão, não pendência:
`/swagger` é endpoint de runtime, não spec versionado num repositório. Ler dele faria a geração
do client depender de a homologação estar no ar e de rede interna, e uma mudança de contrato
entraria sem aparecer no diff do PR. Atualizar o contrato é um passo manual e deliberado —
copiar o `/swagger` por cima do YAML e regenerar.

> O Quarkus dele **não** expõe `/q/openapi` (dá 404). O path é `/swagger`, e
> `/swagger?format=json` funciona.

Recursos, agrupados pelas tags que viram as pastas do client gerado. Note que **não há prefixo
`/v1`**:

| Tag → pasta | Operações que usamos | Situação |
|---|---|---|
| `Imoveis` → `imoveis/` | `GET/POST /imoveis`, `PATCH /imoveis/{id}`, `DELETE /imoveis/{id}`, `GET /imoveis/{inscricao}/cadastro` | **integradas** |
| `Imoveis` → `imoveis/` | `GET /imoveis/{inscricao}/consulta` | gerada, **sem chamador** — traz as `opcoes` do ePortal de que a Fase 3 precisa |
| `Imoveis` → `imoveis/` | `GET /imoveis/{inscricao}/parcelamentos`, `.../segunda-via` | fora do escopo 2026 |
| `Divida Ativa` → `divida-ativa/` | consulta principal, `consultar`, `datas-vencimento`, `parcelamentos/simular`, `requerimentos` | Fase 3, **sem tipo** |
| `Divida Ativa` → `divida-ativa/` | `emitir/*`, `simular/*`, `guias/*`, `certidoes/*` | fora do escopo 2026 |
| `Divida Ativa - Requerimentos` → `divida-ativa-requerimentos/` | `GET /divida-ativa/requerimentos`, `.../cancelar`, `.../comprovante`, `avista/*`, `requerimentos` (POST) | Fase 3, **sem tipo** |
| `Infra` → `infra/` | `heartbeat`, `versao` | não usadas |

O client é gerado inteiro, inclusive para os fluxos fora do escopo — o Orval não sabe recortar
e não vamos editar o spec de outra equipe. **Gerado não é implementado:** os endpoints fora do
escopo simplesmente não têm chamador.

### O que "sem tipo" significa

**25 das 32 operações não declaram schema de resposta** — só `"200": description: OK`. Os
schemas existem e são bons (`DividaAtivaConsultaResponse`, `CdaResponse`, `GuiaDamResponse`,
`OpcaoDividaAtivaResponse`), mas não estão referenciados por resposta nenhuma, então o Orval
gera `data: void`. Ligar os `@APIResponse` é o pedido de maior alavancagem que temos com o
Vladimir: é o que decide se a Fase 3 nasce tipada.

**Identidade:** o cidadão é derivado do Bearer token pela própria API, que extrai o CPF da
claim `preferred_username` do realm `idrio_cidadao`. Nenhum endpoint recebe CPF por path,
query ou body — nem deve passar a receber. A resposta de imóvel **devolve** o `cpf`, e o
mapper o descarta de propósito.

> **Risco latente de identidade.** O token do superapp não tem claim `cpf` (verificado em
> 17/08/2026), então `getUserInfoFromToken()` cai no `preferred_username` — o mesmo valor que a
> API usa. As duas pontas coincidem **por acidente**. Se alguém adicionar uma claim `cpf` ao
> realm, o nosso lado passa a usá-la e o dele não, e o vínculo imóvel↔cidadão sai errado sem
> nenhum sinal de erro.

## Tabela de premissas do contrato

Estas eram as decisões que tomamos no lugar da equipe da API enquanto o contrato era nosso.
**Reconciliadas em 17/08/2026** contra o contrato real e contra 13 chamadas à instância de
homologação.

Placar: **3 confirmadas, 6 resolvidas no mapper, 10 dependendo de decisão de produto, 2 sem
resposta possível** — o spec não diz e o dado de teste não permitiu inferir.

**Como ler a coluna "Veredito":**

| Veredito | Significa |
|---|---|
| ✅ confirmada | veio como assumimos; nada a fazer |
| 🔧 mapper | divergiu, e o ajuste morreu em `divida-ativa-mappers.ts` / DAL / actions. **Já feito** |
| 🎨 produto | o dado não existe ou tem outra semântica; precisa de decisão de produto ou design |
| ❓ sem resposta | o spec não declara e o dado de homologação não permitiu verificar |

### Formatos e tipos

| # | Campo / assunto | Assumido | Veredito | O que a API real faz |
|---|---|---|---|---|
| P1 | Valores monetários | `number` (double) | ❓ | **String** em todos os campos, mas qual convenção segue desconhecido: todos os valores voltaram `null` no imóvel de teste, que não tem CDA em aberto. `parseValorMonetario()` aceita as duas formas, então provavelmente não haverá trabalho — mas isso é aposta |
| P2 | Datas sem hora | ISO `YYYY-MM-DD` | 🔧 | `dd/MM/yyyy` (`"24/04/2026"`), não ISO. `parseDataApi()` já aceitava — a tolerância deliberada dos mappers pagou aqui. **Na saída** a API exige `dd/MM/yyyy` (`GuiaOperacaoRequest`), e não existe serializador nessa direção; será preciso na Fase 3 |
| P3 | Datas com hora | ISO 8601 com offset | 🔧 | `LocalDateTime` **sem fuso**, com centésimos: `2026-06-22T15:40:46.477`. `parseDataApi()` corta no `T` e resolve. Registre que não há fuso no dado |
| P4 | Inscrição imobiliária | string somente dígitos | ✅ | Confirmada: "a API considera apenas digitos e normaliza para 8 posicoes". Aceita máscara e aceita sem zeros à esquerda |
| P5 | `numeroCda` | campo `numeroCda`, `AAAA/NNNNNNN-D` | 🔧 | Chama-se `cdaId` na resposta e `numCda` nos filtros. Formato não documentado — confirmar antes da Fase 3 |
| P6 | `percentualDesconto` | percentual e não fração | 🎨 | **Não existe percentual em lugar nenhum do spec.** Só valores absolutos em string (`descontoPrincipal`, `valorTotalDesconto`). O risco de erro de 100× evaporou; em troca, o "%" do Figma não tem fonte |

### Enums

| # | Campo | Valores assumidos | Veredito | O que a API real faz |
|---|---|---|---|---|
| P7 | `SituacaoCda` | 6 valores em SCREAMING_CASE | 🎨 | **Não há enum, e não há um eixo só.** `situacaoPrincipal` (texto livre do DAM, ex.: `"Concedido"`) + `codSituacaoCda` (int), mais um par paralelo `situacaoHonorarios`/`codSituacaoHonorarios`, mais um terceiro eixo `faseCobranca`/`faseCobrancaId`. Nosso tipo de visão tem **uma** `situacao` |
| P8 | `SituacaoRequerimento` | 5 valores | 🎨 | **Não há enum.** O requerimento traz `situacaoId` (id cru do DAM) e, desde 21/10/2026, `descricaoSituacao` — o texto que o Figma chama de "Andamento". A `api-imoveis` lê esse texto de forma tolerante (`descricaoSituacao`, `situacaoDescricao`, `situacao.descricao`...) porque a chave real do DAM não está documentada; **confirmar em homologação** com um requerimento real. Sem o texto, a tela mostra o id. "Não há" é 200 com um item só de `mensagemErro`, e `[]` cru também acontece |
| P9 | `TipoDocumento` | 6 valores | 🎨 | Não existe tipo **por documento**: `documentos: [{ nomeArquivo, conteudoBase64 }]`. Existe um `tipoDoc` solto no requerimento, aparentemente do correspondente |

Nenhum dos três está em uso hoje: os mappers de Fase 3 foram removidos na integração, porque
traduziam de valores que a API não emite. Os **tipos de visão** (`'em_aberto'`, `'em_analise'`)
ficaram em `src/types/divida-ativa.ts` como vocabulário de produto para a Fase 3.

Quando voltarem, mantenha a regra: valor desconhecido **não quebra a tela**, cai em
`'desconhecida'`. Uma situação nova no sistema fiscal não pode derrubar a página do cidadão —
mas `'desconhecida'` precisa de tratamento visual definido no design. E prefira mapear pelo
**código numérico** a mapear pela string de exibição do DAM, que é rótulo, não contrato.

### Decisões de modelagem

| # | Assunto | Decisão assumida | Veredito | O que a API real faz |
|---|---|---|---|---|
| P10 | Envelope de erro | `{ errors: [{ code, message }] }`, `message` exibível | 🔧🎨 | `{ error: string }` singular, **sem `code`**. A exibibilidade depende do status: 400 traz mensagem de negócio em português; 401 traz `"HTTP 401 Unauthorized"`; 404 vem **sem corpo**; 502 vaza `"WS Fazenda IPTU"`. Sem `code`, o status é o único discriminador — `mapApiToMensagemErro(data, status)` só exibe 400. Duas mensagens vêm **sem acento** |
| P11 | Listagens | Envelope `{ data: [...] }`, sem paginação | 🔧 | Sem paginação ✅, mas **sem envelope**: array cru. O spec tipava objeto singular (anotação errada), e o DAL fazia `result.data?.data` — devolveria lista vazia **em silêncio**. Absorvido por `normalizarListaImoveis()`, que aceita as três formas |
| P12 | `possuiDebitos` no imóvel | A API devolve o booleano junto da lista | 🎨 | Ausente, e por decisão de arquitetura: `GET /imoveis` "consulta somente o banco local. Nao chama WS Fazenda nem ePortal". Mapeado para `null` = "não sabemos". A alternativa N+1 é inviável: as chamadas ao ePortal levam 15 s cada |
| P13 | `valorTotalAtualizado` | Calculado pela API | 🎨 | `totalDebitos` é **contagem** (`int32`), não soma. Não há total monetário agregado. Com principal e honorários separados e valores em string, somar no front é pior do que era quando escrevemos isto |
| P14 | `parcelavel` por CDA | Elegibilidade decidida pela API, por CDA | ✅ | Confirmada e mais rica: `selecionavelParcelamento` por CDA, mais `habilitadaAvistaPrincipal`, `habilitadaLiquidacaoHonorarios` e pares equivalentes por fluxo. Cuidado com `emissaoGuiaHabilitada`, cuja polaridade é ambígua |
| P15 | Upload em duas etapas | `POST .../documentos` devolve `documentoId` | 🎨 | Não são duas etapas: `conteudoBase64` **inline** no mesmo POST do requerimento. Sem `documentoId`, sem multipart. Caiu justamente a solução que existia para o limite de 1 MB de Server Action (`experimental.serverActions.bodySizeLimit`), e base64 infla ~33% |
| P16 | Comprovante em PDF | `application/pdf` como blob | 🔧 | **URL**, o ramo alternativo que a premissa previu. Também `urlPdf` nas guias. Atenção: `/guias/{n}/pdf` é descrito como "URL **publica** de PDF" — guia de dívida acessível por quem tiver o link |
| P17 | Validade da simulação | `validaAte` é instante | ❓🎨 | Campo não existe. **E o fluxo é outro:** `GET /datas-vencimento?tipo=PARCELAMENTO` devolveu dez datas permitidas, não consecutivas, e `simular` recebe a escolhida. O cidadão **escolhe a data** antes de simular — passo de tela que o Figma não tem |
| P19 | `proprietario` no imóvel | A API devolve o nome do proprietário | 🎨 | Ausente de `ImovelResponse`, que traz só `id`, `cpf`, `dataInclusao`, `endereco`, `numInscricao`. O nome existe como `nomeContribuinte`, mas na CDA, só após a consulta de dívida ativa. Mapeado para `null`: a linha desaparece da lista e da confirmação |
| P20 | Consulta × cadastro | Dois endpoints, um que só consulta | ✅ | **Confirmada, com atraso.** Não existia em 17/08 e a tela ficou quebrada de propósito; a API entregou `GET /imoveis/{inscricao}/cadastro` em 31/08. Ver [detalhamento](#p20-em-detalhe--a-tela-de-confirmação-ganhou-sua-fonte-de-dados) |
| P21 | Tamanho da inscrição | 7 **ou** 8 dígitos | ✅ | Confirmada no transporte. Duas ressalvas: a API aceita **menos** de 7 dígitos e a nossa validação não, o que impede testar manualmente com o dado `18` da instância dele; e a resposta vem sempre com 8, então a máscara ganha um `0.` à esquerda que o carnê não tem |
| P22 | `bairro` como campo próprio | *(premissa nova, descoberta na integração)* | 🎨 | Não existe: vem embutido na string de endereço (`"RUA EXEMPLO, 123 / LOJA A - BAIRRO"`). Fatiar pelo último `" - "` é frágil (endereço com hífen no nome quebra). Mapeado para `null` |
| P23 | Nome/apelido do imóvel | *(premissa nova, descoberta no Figma do fluxo de cadastro, 19/08/2026)* | ✅ | **Fechada em 08/09/2026.** O contrato ganhou `nome` em `ImovelRequest` (opcional, `maxLength: 60`) e em `ImovelResponse`. O front passou a mandar o valor no corpo do `POST /imoveis` e a mapeá-lo; o card da lista tem título. Ver [detalhamento](#o-nome-do-imóvel-ganhou-onde-morar--08092026) |
| P18 | Identificador da consulta | Só inscrição imobiliária | 🎨 | **Meia vitória.** `POST /imoveis/{inscricao}/divida-ativa/consultar` aceita quatro critérios — `numInscricao`, `numCda`, `numExecucaoFiscal` e um que não esperávamos, `numGuiaPagamento` (RN-001/RN-002, critério único). Mas a inscrição continua **no path**, e a tag diz "autorizacao por imovel cadastrado": quem só tem a carta de cobrança ainda não entra. Ver detalhamento abaixo |

### Achados novos, fora da tabela

A reconciliação levantou coisas que nenhuma premissa previa:

- **As chamadas ao ePortal levam 10 a 16 segundos.** Medido: `/consulta` 16,0 s,
  `/parcelamentos` 15,4 s, a consulta principal 10,7 s na primeira chamada. Os endpoints que só
  leem o banco local respondem em menos de 100 ms. Um Server Component que aguarda 16 s
  renderiza página em branco por 16 s — a tela de consulta da Fase 3 precisa de `Suspense` com
  streaming e um estado de carregamento que o Figma não tem.
- **`emissaoGuiaHabilitada` tem polaridade ambígua.** O nome diz "habilitada"; a descrição diz
  "Flag bruta do DAM `isCdaBlqueadaEmissaoGuia==1` (legado habilita)". Erro silencioso da mesma
  classe que o P6 original: ofereceria ou esconderia emissão de guia para a CDA errada.
- **O spec declara `scheme: basic`** em `securitySchemes`, enquanto todas as descrições falam de
  JWT no Keycloak e o teste ao vivo confirma comportamento de Bearer. Bug de documentação.
- **Nenhuma operação tem `operationId`**, e as tags têm espaço e hífen — é isso que define os
  nomes de pasta e de função do client gerado (`getImoveisInscricaoDividaAtivaDatasVencimento`).
- **502 não está documentado.** `POST /imoveis` com inscrição inexistente devolve 502; o spec
  prevê 400/401/503. Ganho: a falha **não deixa registro gravado** — verificado.
- **A API cobre todo o escopo que a diretoria retirou** (guia à vista, liquidação,
  regularização, 2ª via, certidões), além de dois serviços que a nossa landing não tem
  (`ADIANTAMENTO` e `FAQ`, com `urlExterna` para o DAM Internet).
- **A consulta principal devolve o menu pronto.** `opcoes` traz sete serviços com `disponivel`,
  `mensagem` e `urlExterna`, em português correto e acentuado. Na Fase 3 isso substitui lógica
  que íamos escrever à mão. Não serve para a landing, que é por cidadão e não por inscrição.
- **`protocoloRequerimentoAberto` por CDA** permite a tela dizer "já existe requerimento aberto
  para esta dívida" em vez de deixar o cidadão abrir um segundo e ser indeferido.

### As duas premissas mais perigosas hoje

- **P1** (formato dos valores monetários) — não foi possível verificar: todos os campos de valor
  voltaram `null`, porque o imóvel de teste não tem CDA em aberto. É a única premissa de formato
  que segue sendo aposta, e ela chega à tela como dinheiro.
- **P15** (upload) — o mecanismo mudou para base64 inline e o limite de 1 MB de Server Action
  volta a ser problema, sem a solução em duas etapas que existia no papel.

### O passo de senha — decisão que muda o desenho da Fase 3

> **Revertido em 20/10/2026: o requerimento não pede mais senha.** Por ordem da gestão, o
> passo de reautenticação saiu do fluxo: o bottom sheet (`confirmacao-declaracao.tsx`) tem só a
> declaração ("li e concordo") e "Confirmar e enviar", e a server action não manda `senha` no
> corpo. A questão será levada aos donos do negócio; se a reautenticação voltar, o caminho é
> step-up no Keycloak, não um campo de senha nosso. `validar-senha.ts` e `provedor-login.ts`
> foram removidos (estão no histórico do git). A `api-imoveis` acompanhou no mesmo dia (MR 9,
> em hom): saíram `POST /divida-ativa/validar-senha`, o campo `senha` do request e o password
> grant no Keycloak; `divida-ativa-api.yaml` e o cliente Orval foram regenerados dessa versão.
> Pendência: a API ainda manda `tipoAutenticacao: "senha"` ao DAM até a PGM confirmar outro
> valor. O parágrafo abaixo registra a decisão anterior.
>
> **Decidido em 19/10/2026: o requerimento pede a senha da conta Identidade Carioca**, como a
> `poc_Imoveis` e o `reautenticar.jsp` do portal. "Requerer parcelamento", na revisão, abre o
> bottom sheet "Declaração e confirmação" (`confirmacao-senha.tsx`): checkbox da declaração,
> senha e "Assinar e enviar". A senha é pré-validada em `POST /divida-ativa/validar-senha`
> (responde 200 também para senha errada — o resultado é `valida`) e vai no corpo do
> requerimento, onde a API a revalida no Keycloak por password grant e **não** a repassa ao
> DAM. A senha só atravessa o servidor Next em memória; nada dela vai para log.
>
> **Quem entra pelo gov.br** — em produção, todos (`kc_idp_hint=govbr`) — pode não ter senha
> no Keycloak. A tela orienta sempre a usar a senha da Identidade Carioca e a criá-la em
> "Minha conta" (console de conta do realm, aberto em nova aba); quando o token traz o
> provedor, o aviso vem em destaque. ⚠️ O token só traz o provedor se o realm tiver o mapper
> da nota de sessão `identity_provider` no client do superapp — pedir ao time do Keycloak.
> Também é preciso **Direct Access Grants** habilitado no client da `api-imoveis`, e o realm
> precisa permitir que o usuário vindo do gov.br defina senha pelo console de conta.
>
> O texto abaixo registra a análise que precedeu a decisão.

Não estava em premissa nenhuma porque o contrato provisório não imaginava reautenticação.

A senha aparece em **dois** lugares: existe `POST /divida-ativa/validar-senha` (INT-24 /
RN-036) e um campo `senha` dentro de `RequerimentoParcelamentoRequest`, ao lado de
`tipoAutenticacao` e `declaracaoAceita`. O resumo do endpoint de requerimento diz "docs base64 +
**reauth senha** + declaracao".

Se `senha` for obrigatória no corpo, o requerimento **não pode ser enviado** sem um passo que o
Figma não tem — e `tipoAutenticacao` sugere que existe mais de um caminho aceito.

O agravante é de segurança, não de escopo: o cidadão já está autenticado por Keycloak. Pedir a
senha do id.rio num formulário nosso reintroduz credencial fora do IdP, e passaria a trafegar
senha em texto claro pelo nosso servidor. Se a regra exigir reauth, o caminho aceitável é o
Keycloak (step-up via `acr_values`; o token atual vem com `acr: 0`), não um campo nosso.

> **Não testamos `validar-senha` de propósito.** Chamar com senha errada arriscaria acionar a
> detecção de força bruta do Keycloak e bloquear uma conta real.

### P20 em detalhe — a tela de confirmação ganhou sua fonte de dados

**Resolvida em 31/08/2026 pela saída A.** Fica o histórico, porque ele explica por que a tela
esteve quebrada e como não repetir o erro.

Em 17/08 a premissa supunha dois endpoints — um que consultasse a Fazenda sem gravar e outro
que gravasse. Não havia:

- `GET /imoveis/{inscricao}/consulta` exige o imóvel **já cadastrado** (404 se não estiver) e a
  própria descrição avisa: "Nao chama o WSFazenda_Iptu neste endpoint".
- `POST /imoveis` é quem consulta a Fazenda — e **grava no mesmo passo**, como o legado.

Sem consulta prévia, `/divida-ativa/imoveis/novo/confirmar` caía sempre no estado "não
encontrado" para um imóvel novo. A decisão registrada foi pedir a saída A, e foi o que veio:

```
GET /imoveis/{inscricao}/cadastro  →  FazendaImovel { endereco, numInscricao }
```

> "Valida o JWT no Keycloak e, a partir da inscricao imobiliaria, consulta o WSFazenda_Iptu e
> retorna os dados cadastrais do imovel (endereco e inscricao normalizada). **Nao consulta o
> banco local.** Retorna lista vazia quando nao houver registro para a inscricao."

O fluxo desenhado voltou a valer: campo → confirmação (consulta, **não grava**) → nome do
imóvel → `POST /imoveis` no "Continuar" do passo de nome → sucesso.
`getDalDividaAtivaCadastroFazenda` em `src/lib/dal.ts` é quem consulta, e `mapFazendaToImovel`
traduz. O `nome` que o cidadão escolhe no passo seguinte vai junto no `POST /imoveis` desde
08/09/2026 — ver premissa P23.

**Duas ressalvas que sobreviveram:**

1. **`FazendaImovel` traz só `endereco` e `numInscricao`.** Sem proprietário (P19) e sem bairro
   separado (P22) — a tela de confirmação já protege as duas linhas com `&&`, então elas somem
   em vez de aparecerem vazias. E sem `id`, que é a verdade: o imóvel ainda não existe no banco
   local. É `id: null` que impede a tela de oferecer exclusão de algo que não foi gravado.
2. **O schema diz objeto, a descrição diz "lista vazia".** Mesma contradição da P11, em que
   `GET /imoveis` é tipado como objeto e devolve array cru — lá ela custou uma lista vazia em
   silêncio. `normalizarConsultaFazenda` aceita as duas formas de propósito, e há teste para
   cada uma. **Não "simplifique" isso** para um acesso direto ao objeto sem antes confirmar a
   forma real com uma chamada autenticada.

As saídas B e C ficam registradas como o que **não** foi preciso fazer:

| | Saída | Custo |
|---|---|---|
| **A** | Pedir ao Vladimir um modo consulta (`?persistir=false` ou endpoint de preview) | Preserva o Figma inteiro. Do lado dele é pular o insert — provavelmente a mudança mais barata da lista. **É o que pedir primeiro** — ✅ foi o que aconteceu |
| **B** | Inverter: gravar no "Adicionar" e a tela passa a confirmar o que já foi salvo, com `DELETE` como desfazer | Mantém as três telas, muda a semântica e exige copy nova. Um imóvel rejeitado esteve cadastrado por alguns segundos — mas verificamos que falha não deixa lixo gravado |
| **C** | Assumir o legado: campo → sucesso, com o endereço na tela de sucesso | Mais barato de implementar, some uma tela do Figma |

### P18 em detalhe — os três modos de busca

Os três identificadores do design **não são sinônimos**: são níveis diferentes.

| Identificador | Identifica | Onde o cidadão vê | Cardinalidade |
|---|---|---|---|
| Inscrição imobiliária | o **imóvel** | carnê de IPTU | 1 imóvel → N CDAs |
| Número da CDA | uma **dívida** inscrita | carta de cobrança da PGM | 1 CDA → 1 imóvel |
| Nº da execução fiscal | um **processo judicial** | citação da Justiça | 1 execução → N CDAs |

A capacidade **existe** no contrato real: `POST /imoveis/{inscricao}/divida-ativa/consultar`
recebe `ConsultaFiltroRequest` com `numInscricao`, `numCda`, `numExecucaoFiscal` e
`numGuiaPagamento`, em critério único (RN-001/RN-002). A resposta é a mesma
`DividaAtivaConsultaResponse` da consulta principal, então quem entra por CDA **cai no fluxo
normal** — responde a pergunta 2.

O problema é que **a inscrição continua no path**. Para buscar pela CDA é preciso já saber a
inscrição, e a tag reforça: "autorizacao por imovel cadastrado". Quem chega só com a carta de
cobrança na mão continua sem caminho — a capacidade está lá, o ponto de entrada não.

**Já decidido:** "Meus Imóveis" alimenta **apenas** o modo inscrição imobiliária (seleção em
vez de digitação). Os modos CDA e execução fiscal não passam por ele.

**Estado das quatro perguntas, depois da reconciliação:**

1. ~~A API ganha busca por CDA e por execução fiscal?~~ **Sim**, já tem — inclusive por número
   de guia de pagamento, que não esperávamos.
2. ~~Devolvem o imóvel ou a lista de dívidas?~~ **O imóvel**, junto das CDAs e do menu: é a
   mesma resposta da consulta principal.
3. **Em aberto:** uma execução fiscal pode abranger mais de um imóvel? Se puder, a tela precisa
   de um passo de desambiguação — e a resposta atual, indexada por uma inscrição só, não o
   suporta.
4. **Respondida na prática — e é o problema:** sim, o imóvel precisa estar cadastrado. Isso
   torna "Meus Imóveis" pré-requisito dos três modos, não conveniência de um, e contradiz a
   decisão de produto acima. **Precisa de conversa com o Vladimir e com produto.**

## Camada de mapeamento

`src/lib/divida-ativa-mappers.ts` converte o tipo gerado no tipo de visão. Os mappers são
deliberadamente **tolerantes**: aceitam a forma que a API devolve hoje e também as formas que
ela pode passar a devolver.

**A tolerância se pagou na integração.** `parseDataApi()` já aceitava `dd/MM/yyyy` "porque o
legado costuma devolver assim" — e é exatamente o que a API real devolve. Custo da troca de
contrato nas datas: zero.

**`normalizarListaImoveis()` é o mapper mais importante do arquivo.** Ele existe porque o tipo
gerado *mente*: o spec tipa `GET /imoveis` como objeto singular e a API devolve array cru. Sem
ele o DAL fazia `result.data?.data`, que num array resolve para `undefined` e cai no `[]` — o
cidadão com imóvel veria "nenhum imóvel cadastrado", **sem erro e sem log**. Foi o bug mais
concreto que a reconciliação encontrou, e há teste travando os dois lados.

`mapApiToMensagemErro(data, status)` recebe o status de propósito: sem campo `code` no envelope
de erro, o status é o único jeito de separar a mensagem que serve ao cidadão (400) da que vaza
nome de sistema interno (5xx). Ver P10.

Duas garantias que os testes travam (`src/lib/__tests__/divida-ativa-mappers.test.ts`):

- **Nunca `NaN` na tela.** `parseValorMonetario()` devolve `null` para ausente ou não
  numérico. Um `NaN` atravessaria a formatação e chegaria ao cidadão como `"NaN"`.
- **Nunca data inválida.** `parseDataApi()` rejeita datas que o `Date` "corrige" sozinho
  (`2023-02-31` viraria 03/03).

Booleanos de consequência fiscal usam comparação estrita (`=== true`): na dúvida é `false`.
**Nunca oferecer parcelamento por conta própria.** Cuidado especial com
`emissaoGuiaHabilitada`, cuja polaridade o próprio spec deixa ambígua.

**Ausência de dado é `null`, não `false`.** `possuiDebitos` é `boolean | null` justamente por
isso: a API não sabe dizer se há débito na listagem, e `false` ali seria uma afirmação que
ninguém fez. Não troque por `false` para simplificar um `if`.

O mapper **descarta** o `cpf` que a resposta traz. Identidade vem do token; CPF não atravessa a
fronteira para o tipo de visão (LGPD). Há teste travando isso.

## Desenvolvendo sem a API

O MSW deste repo é test-only (não existe `public/mockServiceWorker.js`; ele só é montado por
`src/test/setup.ts`). Para rodar `npm run dev` contra o contrato, suba um mock a partir do
próprio spec:

```bash
npx @stoplight/prism-cli mock divida-ativa-api.yaml -p 3009
```

Com `BASE_API_URL_DIVIDA_ATIVA=http://localhost:3009` no `.env`. Não exige mudança no repo
nem dependência nova.

Nos **testes**, o caminho é MSW no limite de rede — handlers default em
`src/test/mocks/handlers.ts`, sobrescritos por teste com `server.use()`. Nunca stub de `fetch`.

> O Prism continua útil depois da integração: ele monta o mock a partir do spec **real**, então
> serve para desenvolver quando a máquina do Vladimir está desligada. O que ele não reproduz é o
> que só o dado real mostrou — os 15 s das chamadas ao ePortal e os valores em `null`.

## Regenerar o client

Desde 31/08/2026 o `orval.config.ts` é **multi-projeto** e a Dívida Ativa tem entrada nomeada
permanente. Não há mais troca de config na mão nem reversão depois do commit:

```bash
# 1. atualizar o contrato (só quando a API mudar)
curl -k https://api-appimoveishom.apps.ocp.rio.gov.br/swagger > divida-ativa-api.yaml

# 2. regenerar só este client
npx orval --project dividaAtiva
```

⚠️ `npx orval` **sem** `--project` regenera todos os projetos do arquivo. Use sempre a flag.

Depois de regenerar, rode `npx vitest run src/__tests__/divida-ativa-contrato.test.ts`: é o
teste de fiação que acusa mudança de contrato antes de ela virar bug de tela.

O bloco está registrado em [`orval-apis.md`](./orval-apis.md) junto com os das outras APIs.

```ts
api: {
  input: './divida-ativa-api.yaml',
  output: {
    target: './src/http-divida-ativa/api.ts',
    schemas: './src/http-divida-ativa/models',
    mode: 'tags-split',
    client: 'fetch',
    formatter: 'biome',
    httpClient: 'fetch',
    clean: true,
    baseUrl: process.env.BASE_API_URL_DIVIDA_ATIVA,
    override: {
      mutator: {
        path: './custom-fetch-divida-ativa.ts',
        name: 'customFetchDividaAtiva',
      },
    },
  },
},
```

`src/http-divida-ativa/**` está no override de lint do `biome.json`, junto com
`http-agent-api` — código gerado não segue as mesmas regras.

**Nunca editar `src/http-divida-ativa/` à mão.**

## A integração — o que foi feito e o que ficou

A troca do contrato aconteceu em 17/08/2026. O que está pronto:

- Spec real commitado como `divida-ativa-api.yaml`, client regenerado, `orval.config.ts`
  revertido.
- Mappers, DAL e Server Actions adaptados: array cru, envelope de erro `{ error }` exibível só
  em 400, exclusão pelo id local, `cpf` descartado.
- Handlers MSW nos paths reais (sem `/v1`) e com payloads da forma real. Os antigos apontavam
  para endpoints que não existem — a suíte validava ficção.
- Mappers de Fase 3 **removidos** (`mapApiToDebito`, `mapApiToListaDebitos`, `mapApiToSimulacao`,
  `mapApiToRequerimento`, `mapSituacao*`) junto dos testes deles. Traduziam de valores que a API
  não emite; manter era manter teste verde sobre contrato refutado.
- Tabela de premissas reconciliada acima.

### A subida para homologação — 31/08/2026

A `api-imoveis` ganhou ambiente próprio (`https://api-appimoveishom.apps.ocp.rio.gov.br`) e
deixou de depender do notebook do dev. O que mudou aqui:

- **Contrato atualizado** a partir do `/swagger` de homologação. O diff é pequeno: um endpoint
  novo, um schema novo (`FazendaImovel`), o alias `LocalDateTime` removido (`dataInclusao`
  passou a `string` direto, sem efeito no nosso código) e `security: bearerAuth` declarado em
  todas as operações — formalização do que o mutator já fazia, sem efeito no client gerado.
- **`GET /imoveis/{inscricao}/cadastro`**, a consulta prévia à Fazenda. Fechou a P20 e ligou a
  tela de confirmação. Ver [detalhamento](#p20-em-detalhe--a-tela-de-confirmação-ganhou-sua-fonte-de-dados).
- **`orval.config.ts` virou multi-projeto**, com entrada nomeada `dividaAtiva`. Acabou a troca
  manual de campos e a reversão pós-commit — regenerar é `npx orval --project dividaAtiva`.
- **Dado pessoal real saiu dos mocks e testes.** A primeira versão copiou CPF e endereço reais
  dos exemplos do spec; a própria API os substituiu por dado fictício e o repositório
  acompanhou. A *forma* dos mocks precisa ser fiel — nunca o dado.

O que **não** mudou: a Fase 3 continua sem tipo, e o provisionamento de
`BASE_API_URL_DIVIDA_ATIVA` no Infisical continua pendente.

### O skeleton que não saía — 04/09/2026, revisto em 16/09/2026

Sintoma no teste manual: digitar a inscrição, clicar em "Continuar" e ficar preso nos
skeletons para sempre. Sem erro, sem requisição falhada. Um refresh mostrava a tela certa
("Não encontramos essa inscrição"), o que fazia parecer lentidão da API — não era: a chamada
respondia em ~90 ms.

A causa está no CSP montado no `src/middleware.ts`, não neste módulo. Com `'strict-dynamic'`,
o browser **ignora** `'self'` e toda a allowlist de hosts do `script-src`, e só o nonce vale.
Numa navegação client-side, quando o segmento de destino precisa de um chunk que o documento
atual ainda não carregou, o React insere `<script src="/_next/static/chunks/...">` — e a tag
que vem do boundary de `loading.tsx` saía **sem nonce**, porque o shell de loading era
renderizado sem contexto de request. O browser bloqueia o script, os client components daquele
segmento nunca resolvem e o fallback do Suspense (o skeleton) fica na tela. O refresh disfarça
porque um carregamento de documento inteiro entrega os chunks com o nonce daquela mesma
requisição.

A primeira correção tentada aqui foi **tirar `'strict-dynamic'` do `script-src`**. Ela foi
**revertida na review do PR #629**, e com razão: sem `'strict-dynamic'` a mitigação de XSS do
app inteiro passa a valer só o que a allowlist de hosts cobre, e isso é caro demais para
destravar uma entrega que já está atrás de uma feature flag desligada em staging e produção.

O defeito é do Next, não do CSP. O upstream corrigiu a tag sem nonce em
[vercel/next.js#98398](https://github.com/vercel/next.js/pull/98398), com backport em
[#98403](https://github.com/vercel/next.js/pull/98403) — que saiu na **16.3.5**. O repo está
na 16.3.0, então o travamento reaparece até o bump, e ele vai em **PR separado**, fora deste
módulo. `'strict-dynamic'` continua no `script-src`, como a documentação oficial do App Router
pede.

### O nome do imóvel ganhou onde morar — 08/09/2026

A `api-imoveis` passou a persistir o nome que o cidadão dá ao imóvel, e a P23 fechou. O passo
"Escreva um nome para esse imóvel" existia na tela desde 19/08 e o valor era **descartado na
fronteira da API**, porque não havia campo no contrato — todo card da lista nascia sem título.

Do lado do contrato: `ImovelRequest.nome` (opcional, `maxLength: 60`) e `ImovelResponse.nome`.
O diff do `/swagger` é só isso; nenhum campo existente mudou. Do lado daqui:

- `adicionar-imovel.ts` manda o nome no corpo do `POST /imoveis`. Nome vazio **sai do corpo**
  em vez de virar `""`: quem decide o valor ausente é a API, que grava `NULL`. O `trim` é feito
  aqui, então " Casa " e "Casa" gravam a mesma coisa.
- `mapApiToImovel` mapeia `nome`. Registro gravado antes de 08/09 vem sem o campo e cai em
  `null` — o card tem fallback, então imóvel antigo continua legível. `mapFazendaToImovel`
  segue com `nome: null`, e isso **não** é ausência de contrato: a consulta prévia acontece
  antes de o cidadão escolher o nome.
- `NOME_IMOVEL_TAMANHO_MAXIMO` deixou de ser palpite. O 60 agora **espelha** o `maxLength` do
  contrato e o `NVARCHAR(60)` da coluna; se mudar lá, muda aqui.

**A coluna é `dbo.tbNC_Imovel.nome`, adicionada por DDL manual.** A API não tem Flyway nem
Liquibase e roda com `hibernate-orm.database.generation=none` — o banco não se atualiza
sozinho. Ambiente novo (ou restauração de dump antigo) precisa do `ALTER TABLE` antes do
deploy, senão a listagem quebra em runtime.

### Os três pontinhos, e o nome que passou a ser editável — 08/09/2026

O Figma trocou o botão de lixeira do card por um menu de três pontinhos com duas saídas —
"Editar nome" e "Excluir imóvel". Editar exigia um endpoint que não existia: a API ganhou
`PATCH /imoveis/{id}` no mesmo dia.

Do lado do contrato, só o que faltava: `ImovelRenomearRequest` com um único campo e
`200` devolvendo o `ImovelResponse` atualizado — não `204`, para o card refletir a mudança
sem uma segunda chamada. **Só o nome muda**, e por construção: o request não tem campo para
inscrição, e a entidade do lado da API só tem setter para o nome. Trocar a inscrição faria
dele outro imóvel, o que é excluir e cadastrar.

Do lado daqui:

- `ImovelAcoesButton` substituiu `ExcluirImovelButton`. O estado é um enum de três valores
  em vez de dois booleanos, porque os sheets são mutuamente exclusivos e um par de booleanos
  admitiria "ambos abertos". A exclusão **manteve** a confirmação: o menu não exclui, ele
  abre o aviso. É a única ação irreversível da tela.
- `EditarNomeImovelForm` é irmã de `NomeImovelForm`, não uma versão parametrizada dela. O
  que muda não é só a copy: o campo nasce preenchido, a action é outra e o sucesso volta
  para a lista em vez de ir para a tela de cadastro concluído. O que os dois compartilham de
  verdade — a regra do campo — mora em `nomeImovelSchema`.
- A rota lê o imóvel da **própria lista do cidadão** (`GET /imoveis`), não de um
  `GET /imoveis/{id}` que a API não tem. Isso resolve autorização de graça: a lista só traz
  o que pertence ao CPF do token, então id de outra pessoa vira 404 sem o front precisar
  decidir nada.

**Uma diferença de semântica entre as duas actions, fácil de errar:** no `POST`, nome vazio
sai do corpo — "não escolhi nome". No `PATCH`, nome vazio **viaja** — "apague o nome que eu
tinha". Omitir a chave no PATCH tornaria impossível desfazer um nome dado por engano.

> O contrato local foi gerado a partir do build do próprio serviço
> (`-Dquarkus.smallrye-openapi.store-schema-directory`), sem o bloco `servers` que só existe
> na geração de build, porque **homologação exige VPN** e ela estava desligada na máquina
> naquele momento. Conferido depois contra o `/swagger` de HOM: **idêntico**. Vale lembrar
> que essa geração offline serve de contingência, não substitui a cópia do `/swagger` —
> `curl -s $API/swagger | diff - divida-ativa-api.yaml` é o que dá a palavra final.

### O que ficou pendente, e de quem depende

| Pendência | Depende de |
|---|---|
| ~~Tela `confirmar` funcional (P20)~~ | ✅ resolvida em 31/08/2026 pela saída A |
| ~~Persistir o nome do imóvel (P23)~~ | ✅ resolvida em 08/09/2026 — o campo entrou no contrato e o front o grava |
| Passo de senha na Fase 3 | Vladimir (é obrigatório?) + produto |
| Toda a integração de Fase 3 | Vladimir ligar os `@APIResponse` |
| Formato dos valores monetários (P1) | Vladimir dar uma inscrição de teste com CDA em aberto |
| Linha de proprietário na lista (P19) | Vladimir incluir, ou produto tirar do Figma |
| Indicador de débito na lista (P12) | produto confirmar que a tela fica de pé sem ele |
| Estado de carregamento para as chamadas de 15 s | design |
| Serializador `dd/MM/yyyy` na saída | nada — é só escrever, mas só a Fase 3 usa (YAGNI) |
| Bump do Next para ≥ 16.3.5 (fix do nonce em `loading.tsx`) | PR separado — até lá, navegação client-side para um segmento com `loading.tsx` pode travar no skeleton |

### Dois cuidados que continuam valendo

- **A máquina dele não pode virar dependência de teste.** O MSW continua sendo o limite de rede
  da suíte; a API real serve para verificação manual. Teste amarrado ao IP dele quebra toda vez
  que ele fechar o notebook.
- **Auth está confirmada.** As chamadas saem do servidor Next, e o mutator manda
  `Authorization: Bearer` com o `access_token` do cookie. A instância valida contra o realm
  `idrio_cidadao` de homologação — o mesmo do `.env` do superapp. Ver a ressalva sobre a claim
  `cpf` na seção do contrato.

Para desenvolver sem depender dele, o mock por Prism descrito em
[Desenvolvendo sem a API](#desenvolvendo-sem-a-api) continua valendo.
