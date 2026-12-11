# 03 — APIs e Orval

## Clientes gerados

| Pasta | Backend (GitHub) | Mutator (raiz do repo) | Base URL (env) |
|-------|------------------|------------------------|----------------|
| `src/http/` | [app-rmi](https://github.com/prefeitura-rio/app-rmi) | `custom-fetch.ts` | `BASE_API_URL_RMI` / variantes `NEXT_PUBLIC_*` |
| `src/http-courses/` | [app-go-api](https://github.com/prefeitura-rio/app-go-api) | `custom-fetch-course.ts` | `COURSES_BASE_API_URL` |
| `src/http-busca-search/` | [app-busca-search](https://github.com/prefeitura-rio/app-busca-search) | `custom-fetch-busca-search.ts` | `BASE_API_URL_APP_BUSCA_SEARCH` |
| `src/http-app-catalogo/` | [app-catalogo](https://github.com/prefeitura-rio/app-catalogo) | `custom-fetch-app-catalogo.ts` | `BASE_API_URL_APP_CATALOGO` |
| `src/http-agent-api/` | [superapp-agent-api](https://github.com/prefeitura-rio/superapp-agent-api) | `custom-fetch-agent-api.ts` | `AGENT_API_BASE_URL` |
| `src/http-pref-rio-carta-servicos/` | Spec local `pref-rio-carta-servicos-api.yaml` (MuleSoft) | `custom-fetch-pref-rio-carta-servicos.ts` | `BASE_API_URL_PREF_RIO_CARTA_SERVICOS` |
| `src/http-pref-rio-cidadao/` | Spec local `pref-rio-cidadao-api.yaml` (MuleSoft) | `custom-fetch-pref-rio-cidadao.ts` | `BASE_API_URL_PREF_RIO_CIDADAO` |
| `src/http-pref-rio-chamados-publico/` | Spec local `pref-rio-chamados-publico-api.yaml` (MuleSoft) | `custom-fetch-pref-rio-chamados-publico.ts` | `BASE_API_URL_PREF_RIO_CHAMADOS_PUBLICO` |
| `src/http-divida-ativa/` | Spec local `divida-ativa-api.yaml` (`api-imoveis`, Quarkus) | `custom-fetch-divida-ativa.ts` | `BASE_API_URL_DIVIDA_ATIVA` |
| `src/http-pref-rio-carta-votacao/` | Spec local `pref-rio-carta-votacao-api.yaml` (Apex do Salesforce; spec oficial do CRM, `CZRM-2969-votacao-prod.yaml`) | `custom-fetch-pref-rio-carta-votacao.ts` | `SALESFORCE_VOTACAO_API_URL` |

### Tempo limite dos mutators

Todo mutator aborta a chamada que não responde, sempre abaixo dos 30 s em que o balanceador corta a resposta (60 s sem streaming). Sem isso, um backend que aceita a conexão e nunca responde deixa a página no esqueleto de carregamento, o `catch` das páginas e das rotas nunca roda e as rotas `/api` devolvem o 502 HTML do balanceador. O estouro chega como `TimeoutError` (`isTimeoutError` em `src/lib/upstream-timeout.ts`), que o código trata como qualquer falha de rede; as rotas `/api` o devolvem como 504 JSON da aplicação (`upstreamTimeoutResponse`, ou `upstreamFailureStatus` onde a rota já tem a mensagem de erro dela).

| API | Mutator | Leitura (`GET`/`HEAD`) | Gravação | Variáveis (ms) |
|-----|---------|------------------------|----------|----------------|
| Go API | `custom-fetch-course.ts` | 8 s | 20 s | `COURSES_API_TIMEOUT_MS`, `COURSES_API_WRITE_TIMEOUT_MS` |
| RMI | `custom-fetch.ts` | 8 s | 20 s | `RMI_API_TIMEOUT_MS`, `RMI_API_WRITE_TIMEOUT_MS` |
| Busca | `custom-fetch-busca-search.ts` | 8 s | 20 s | `BUSCA_API_TIMEOUT_MS`, `BUSCA_API_WRITE_TIMEOUT_MS` |
| Catálogo | `custom-fetch-app-catalogo.ts` | 8 s | 20 s | `CATALOGO_API_TIMEOUT_MS`, `CATALOGO_API_WRITE_TIMEOUT_MS` |
| Carta de Serviços (MuleSoft) | `custom-fetch-pref-rio-carta-servicos.ts` | 8 s | 20 s | `CARTA_SERVICOS_API_TIMEOUT_MS`, `CARTA_SERVICOS_API_WRITE_TIMEOUT_MS` |
| Cidadão (MuleSoft) | `custom-fetch-pref-rio-cidadao.ts` | 8 s | 20 s | `CIDADAO_API_TIMEOUT_MS`, `CIDADAO_API_WRITE_TIMEOUT_MS` |
| Chamados público (MuleSoft) | `custom-fetch-pref-rio-chamados-publico.ts` | 8 s | 20 s | `CHAMADOS_PUBLICO_API_TIMEOUT_MS`, `CHAMADOS_PUBLICO_API_WRITE_TIMEOUT_MS` |
| Dívida Ativa | `custom-fetch-divida-ativa.ts` | 22 s | 25 s | `DIVIDA_ATIVA_API_TIMEOUT_MS`, `DIVIDA_ATIVA_API_WRITE_TIMEOUT_MS` |
| Agente de IA | `custom-fetch-agent-api.ts` | 25 s | 25 s | `AGENT_API_TIMEOUT_MS`, `AGENT_API_WRITE_TIMEOUT_MS` |

- A Dívida Ativa e o agente de IA são as exceções: as chamadas ao ePortal levam 10 a 16 s medidos (`docs/divida-ativa.md`) e uma resposta de LLM passa dos 8 s. Os `POST` de consulta e de simulação da Dívida Ativa são leituras na prática, mas seguem o tempo de gravação (25 s). O envio do requerimento e a emissão da guia à vista passam do tempo de gravação (a API reconsulta as CDAs, grava no DAM e espera o PDF): cada uma é a única chamada da sua action e usa 55 s (`getDividaAtivaEmissaoTimeoutMs`, variável `DIVIDA_ATIVA_API_EMISSAO_TIMEOUT_MS`), dentro dos 60 s da Server Action. O tempo vai pela opção `timeoutMs` do `customFetchDividaAtiva`, só nessas duas chamadas.
- O tempo vale também quando o chamador passa o próprio `signal` (que continua cancelando a chamada), e cobre a leitura do corpo. O aviso do estouro nunca traz URL, token, corpo nem CPF.
- **Várias leituras na mesma página ou rota:** o backend mudo faz cada uma esperar o tempo limite inteiro. As leituras independentes ficam em `Promise.all` (a espera é a de uma leitura, não a soma), e o que repetiria depois de um `TimeoutError` não repete (a Carta de Serviços tentava 3 vezes).
- Função que engole a exceção e devolve "não achei" (`fetchServiceBySlug`) deixa o `TimeoutError` subir: a página não pode virar 404 (e ficar assim no cache de ISR) por causa de uma espera.
- Testes: `src/test/api-sem-resposta.ts` (e `go-api-sem-resposta.ts`) é o dublê que aceita a conexão e nunca responde; `src/__tests__/*-sem-resposta.test.ts(x)` cobrem os mutators, as rotas, as páginas e as ações de cada API.

A maioria dos mutators injeta `Authorization: Bearer` a partir dos cookies de sessão. As exceções são **Carta de Serviços** e **Chamados Público** — APIs públicas sem Bearer do cidadão (auth M2M na camada Mule) — e a **votação da Carta**, que só roda no servidor com um token de client credentials do Salesforce (renovado em `401 INVALID_SESSION_ID`).

## Orval — config multi-projeto

[`orval.config.ts`](../../orval.config.ts) tem **um projeto nomeado por API**. Regenere sempre um client por vez:

```bash
npx orval --project dividaAtiva
```

Projetos configurados hoje: `prefRioChamadosPublico`, `dividaAtiva` e `rmi` (`src/http/`, spec remoto do app-rmi).

⚠️ `npx orval` **sem** `--project` regenera todos os projetos do arquivo, misturando no diff clients que a sua tarefa não tocou. Use sempre `--project`.

As APIs que ainda não têm projeto no arquivo seguem com a receita antiga: copiar o bloco de [`../orval-apis.md`](../orval-apis.md) para uma entrada nova em `orval.config.ts`, rodar `npx orval --project <nome>` e commitar a entrada junto — ela é permanente, não descartável.

Specs locais (`pref-rio-carta-servicos-api.yaml`, `pref-rio-cidadao-api.yaml`, `pref-rio-chamados-publico-api.yaml`, `divida-ativa-api.yaml`) ficam na raiz do repo — não há URL GitHub externa.

O `divida-ativa-api.yaml` é cópia manual do spec servido pela homologação da `api-imoveis` (`https://api-appimoveishom.apps.ocp.rio.gov.br/swagger`). É cópia de propósito: aquilo é endpoint de runtime, não spec versionado, e gerar client não pode depender de a homologação estar no ar. Atualizar = copiar de novo, para que a mudança de contrato apareça no diff do PR.

## Regras

- Preferir funções geradas em `src/http*` em vez de `fetch` manual.
- Não editar arquivos gerados à mão; regenere a partir da OpenAPI.
- Spec OpenAPI do `app-go-api` vive no repo Go (`docs/swagger.yaml`); mudanças de contrato = PR em [app-go-api](https://github.com/prefeitura-rio/app-go-api), depois regenerar o client aqui.
- Specs locais: editar (ou recopiar) o YAML correspondente na raiz e rodar `npx orval --project <nome>`. Se a API ainda não tiver projeto no `orval.config.ts`, copie o bloco de `orval-apis.md` para uma entrada nomeada nova e commite-a junto.
- Caching server-side: ver `src/lib/dal.ts`.
- Proxies browser-facing: `src/app/api/`.

## Quando o código da API não está no checkout

No Jira / Claude Code no GitHub, só o `superapp` está clonado. Nesse caso:

1. Use o client Orval e tipos já gerados em `src/http*`.
2. Se precisar inspecionar a API, abra o repo GitHub correspondente (tabela acima), a OpenAPI raw, ou os YAML locais `pref-rio-*.yaml` — não invente shape de response.
3. Se faltar endpoint, documente a dependência no PR com link para o outro repo — não invente backend neste repositório.

## Docs relacionadas

- [`../orval-apis.md`](../orval-apis.md) — receitas por API
- [`../integracao-busca-api.md`](../integracao-busca-api.md)
- Overview: [00-overview.md](00-overview.md)
