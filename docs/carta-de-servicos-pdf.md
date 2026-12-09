# Carta de Serviços ao Usuário — PDF

Lei Federal nº 13.460/2017. Entrada provisória no footer (coluna **Menu**, 3º item),
listagem de órgãos, tela do órgão e a carta daquele órgão em PDF A4, aberta em aba nova.

## Rotas

| Rota | O que é |
|------|---------|
| `/carta-de-servicos` | Texto da Lei ("Ver mais"/"Ver menos") + órgãos em ordem alfabética, "Nome do ente - Sigla" |
| `/carta-de-servicos/{siciCode}` | Título do órgão, botão **Visualizar Carta de Serviços** (abre o PDF em aba nova), "Serviços relacionados" com link para a tela do serviço |
| `GET /api/carta-de-servicos/{siciCode}/pdf` | Route Handler que devolve o PDF `inline` (`carta-de-servicos-{sigla}.pdf`), para abrir no visualizador do navegador |

As duas páginas são públicas (`publicRoutes` no middleware); `/api/*` não passa pelo middleware.

## Dados (app-catalogo)

- `GET /api/public/org-units`: só órgãos com ≥1 serviço publicado. Mesmo assim o front
  descarta item sem `responsibleOrgUnitSiciCode`.
- `GET /api/public/org-units/{siciCode}/services`: detalhe completo dos serviços. O front
  refiltra: só `responsibleOrgUnitSiciCode === siciCode`, sem `articleStatus === 'Draft'`.
- Os dois paginam (`per_page` ≤ 100). `fetchAllCartaPages` lê a página 1, pega
  `meta.total_pages` e busca o resto em paralelo. Se **qualquer** página falha, falha tudo:
  lista ou carta com buraco é pior que erro explícito.
- `GET /api/public/services` (carta geral, "Todas as secretarias") está no client Orval
  mas **não** é usado: fora do lançamento.
- Fetch com `revalidate: 600` e sem cookie (`isCartaPublicNavigationPath` em
  `custom-fetch-app-catalogo.ts`), para as páginas continuarem estáticas/ISR.

Código: `src/lib/carta-servicos/org-units.ts`.

## Decisão: o PDF nasce no servidor

**Escolhido: servidor (Route Handler Node + `@react-pdf/renderer`).**

| Critério | Servidor | Cliente |
|----------|----------|---------|
| Dados | `BASE_API_URL_APP_CATALOGO` é env de servidor; pagina e filtra perto da API | O navegador teria que paginar a app-catalogo (CORS, URL pública) e baixar todo o JSON (~0,9 MB na SMFP) |
| Peso para o cidadão | Zero JS extra | react-pdf + yoga + fontkit no bundle (centenas de KB gzip) e CPU de celular de entrada por vários segundos |
| Consistência | Mesmo arquivo para todo mundo, testável no CI | Depende de navegador/memória do aparelho |
| Cache | Cache em memória de 10 min por órgão, então o segundo pedido sai em ~0,2 s | Cada cidadão gera de novo |
| Custo | CPU de um `worker_thread` do pod enquanto gera (ver "Geração fora do event loop") | Nenhum no servidor |

Descartados:

- **pdf-lib** (já no projeto, usado nos certificados): ótimo para preencher template,
  mas não tem layout. Quebra de linha, paginação, listas e índice teriam que ser escritos
  à mão.
- **Puppeteer/Chromium (HTML → PDF)**: fidelidade boa, mas são +100 MB na imagem e um
  navegador rodando no pod. Desproporcional.

## Conteúdo do PDF

`src/lib/carta-servicos/pdf/`:

1. **Capa**: nome do órgão + sigla, linhas decorativas, identidade institucional.
2. **Índice**: apresentação, catálogo e cada serviço, com link interno (sem número de
   página; ver limites).
3. **Apresentação**: texto da Lei 13.460 (`LEI_13460_PARAGRAPHS`, o mesmo da listagem).
4. **Catálogo**: por serviço, título, datas ("Publicado em" usa `lastPublishedDate`, ou
   `createdDate` se faltar; "Modificado em" usa `lastModifiedDate`), O que é, resultados,
   prazo, custo, Como solicitar (HTML de `instructions` + canais estruturados: on-line,
   WhatsApp, telefone, presencial), informações necessárias, descrição do serviço, o que
   não cobre, legislação.

Rodapé fixo em todas as páginas: "Empresa Municipal de Tecnologia do Rio de Janeiro".
Cabeçalho fixo: logo Prefeitura do Rio. **Não há logo de secretaria em nenhuma página.**

O HTML do CMS (p, h3/h4, strong, em, ul/ol/li, a, br) vira primitivas do react-pdf em
`html-to-pdf.tsx`, com jsdom só para ler o DOM, sem executar nada. No papel, a URL de um
link aparece encurtada (`displayUrl`, máx. 64 caracteres) e o alvo clicável é a URL
completa. Endereços presenciais são link para o Maps, sem imprimir a URL.

## Limites conhecidos do react-pdf 4.9 (medidos aqui)

- **Custo quadrático num `<Page>` longo**: o catálogo inteiro num só `<Page>` levava ~91 s
  para a SMFP (146 serviços), com o event loop do Node travado. O catálogo é dividido em
  `<Page>`s de 6 serviços (`CATALOG_SERVICES_PER_PAGE`): ~8 s, 250 páginas. Cada lote
  começa em página nova.
- **`render` dinâmico em elemento `fixed` quebra a partir da 10ª página** ("unsupported
  number" no pdfkit). Por isso o rodapé não tem número de página e o índice não tem
  número de página.
- A geração leva de 10 a 13 s de CPU nos órgãos grandes em staging (SMFP, SMTR; mediana
  < 2 s). Por isso ela roda num `worker_thread` (próxima seção), nunca na thread do servidor.

## Geração fora do event loop (DEV-1040)

Gerar o PDF na thread do servidor parava o pod inteiro: durante 10 a 13 s nenhuma requisição
era atendida, nem `/api/health` (sonda de prontidão e de vida, `timeoutSeconds: 5`).
Agora a rota só busca os dados e manda a geração para um `worker_thread`:

| Peça | Papel |
|------|-------|
| `render-carta-pdf.ts` | `getCachedCartaPdf`: cache em memória por órgão (10 min, mesma geração para pedidos simultâneos) e `renderCartaPdf`, que entrega o trabalho ao worker. Não pode importar o `core`: ele carrega react-pdf e jsdom, que só o worker deve carregar |
| `render-in-worker.ts` | Cria o pool do pod com `new Worker(new URL('./carta-pdf.worker.tsx', import.meta.url))`, o formato que o Turbopack reconhece: o worker vira um chunk do build e entra no `output: 'standalone'` (a Dockerfile não muda) |
| `carta-pdf-worker-pool.ts` | Pool: 1 worker por pod (a geração usa 1 núcleo e deixa o outro, dos 2 do limite, para a thread principal), fila de espera de 4, prazo de 90 s por geração e worker ocioso encerrado depois de 5 min |
| `carta-pdf.worker.tsx` | Entrada do worker: recebe `{ id, org, services }`, gera com `render-carta-pdf-core.tsx` (`stripControlChars` + `renderToBuffer`) e devolve os bytes por transferência |
| `carta-pdf-worker-protocol.ts` | Mensagens e a cópia do buffer do PDF (o `Buffer` do react-pdf pode ser fatia do pool interno do Node) |

Comportamento:

- O conteúdo, o nome do arquivo e os cabeçalhos do PDF não mudam; o cache e o `max-age=600` também não.
- O cache do pod é por órgão e **ignora a query**: `?qa=1` e `?qa=2` reaproveitam a mesma geração. O que uma
  query nova contorna é só o cache do CDN, e isso custa uma leitura do cache do pod.
- Com o worker ocupado, até 4 pedidos de outros órgãos esperam a vez; acima disso a rota responde
  `503` com `Retry-After: 30` e `Cache-Control: no-store`, sem gerar nada. O pedido recusado não fica em cache.
- Worker que cai, estoura o prazo ou fica sem memória derruba só aquele pedido (`500`); o seguinte sobe um worker novo.
- O primeiro pedido depois de um período ocioso paga a partida do worker (~2 s para carregar react-pdf e jsdom).
- Não relaxe nem desligue a sonda de `/api/health`: a correção é a geração sair da thread, não a sonda tolerar o travamento.

Como conferir (staging ou local, `BASE_API_URL_APP_CATALOGO` apontando para um catálogo com um órgão
grande): dispare `GET /api/health?p=<único>` a cada 250 ms, peça `GET /api/carta-de-servicos/{siciCode}/pdf?qa=<único>`
depois de alguns segundos e compare a latência do health antes, durante e depois. Nenhuma chamada de health
deve passar de 1 s e o PDF deve voltar `200 application/pdf`.

## Pendências

- **Logo iplanrio**: a fonte é `public/carta-de-servicos/iplanrio.svg`. O react-pdf não lê
  SVG em `<Image>`, então o cabeçalho usa `iplanrio.png`, gerado a partir do SVG com o
  `sharp` (já instalado pelo Next). Ao trocar o SVG, gere o PNG de novo:
  `node -e "require('sharp')('public/carta-de-servicos/iplanrio.svg',{density:288}).png().toFile('public/carta-de-servicos/iplanrio.png')"`

## Pendências

- **Link para a tela do serviço** depende de `NEXT_PUBLIC_FEATURE_SALESFORCE=true`. Com a flag
  desligada, a tela do serviço usa a busca-search, que tem outros slugs, então os itens
  aparecem sem link em vez de levar a um 404.
