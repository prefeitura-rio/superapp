# 02 — Autenticação (Keycloak / Identidade Carioca)

## Modelo

Auth **custom** OAuth2/OIDC contra Identidade Carioca (Keycloak). Cookies httpOnly:

- `access_token`
- `refresh_token`
- `id_token` (só para o `id_token_hint` do logout do Keycloak; nunca em log, span ou URL fora do logout). O login pede `scope=openid`; sem ele a v2 não devolve o `id_token`. O hint só vai se o `iss` do token for o emissor configurado.

**Não use next-auth.** Auth é o fluxo Keycloak em cookies; não há camada Auth.js.

Heimdall **não** entra no fluxo do cidadão neste portal.

## Arquivos âncora

| Concern | Path |
|---------|------|
| Middleware (rotas públicas, JWT expiry, refresh, CSP, flags) | `src/middleware.ts` |
| Config de cookies | `src/lib/auth-cookie-config.ts` |
| JWT expiry | `src/lib/jwt-utils.ts` |
| Refresh (decisão, cookie pelo `exp` do refresh, 307) | `src/lib/token-refresh.ts`, `src/lib/middleware-helpers.ts`, `src/lib/citizen-access-token.ts` |
| Link para entrar (`buildAuthUrl` → `/api/auth/login`) | `src/constants/url.ts` |
| Início do login (`state` aleatório no cookie → Keycloak) | `src/app/api/auth/login/route.ts`, `src/lib/keycloak-login.ts`, `src/lib/oauth-state.ts` |
| Callback OAuth → confere o `state` → cookies | `src/app/api/auth/callback/keycloak/route.ts` |
| Refresh | `src/app/api/auth/refresh/route.ts` |
| Logout local (204) | `src/app/api/auth/logout/route.ts` |
| Logout SSO (303 → Keycloak → home), destino do "Sair" do Pref.Rio no Chrome e do 1746 | `src/app/api/auth/sso-logout/route.ts` |
| Logout SSO + gov.br (303 → Keycloak → logout do gov.br), destino do "Sair" do Pref.Rio fora do Chrome | `src/app/api/auth/sso-logout/govbr/route.ts` |
| Helpers de logout no servidor | `src/lib/auth-logout.ts`, `src/lib/sso-logout.ts` (corpo das duas rotas de SSO logout) |
| "Sair" no client (Chrome: 1746 + iframe gov.br → `sso-logout`; outros: 1746 → `sso-logout/govbr`) | `src/hooks/use-logout.ts`, `src/lib/is-google-chrome.ts`, `src/lib/1746-logout.ts`, `src/lib/govbr-logout.ts` |
| Entrada do "Sair" do Liferay (página pública `/encerrar-sessao`) | `src/app/(app)/(logged-out)/encerrar-sessao/page.tsx` |
| Ler usuário do JWT (só vale com a assinatura RS256 conferida no JWKS do realm) | `src/lib/user-info.ts`, `src/lib/keycloak-token.ts` |
| Refresh no client (layout do app, a cada 60 s e ao voltar à aba; o endpoint não rotaciona se o access ainda tem folga) | `src/components/token-refresh-provider.tsx`, `src/hooks/useTokenRefresh.ts` |

## Rotas públicas (resumo)

Definidas em `src/middleware.ts`: `/`, `/faq`, `/busca/*`, `/servicos/*`, `/ouvidoria/*`, `/sessao-expirada`, `/encerrar-sessao`, políticas de cookies, manifest, e alguns fluxos de “auth necessária”.

Tudo o mais (ex.: `/carteira`, `/meu-perfil`) exige token válido. Access vencido ou a menos de 60 s, com refresh ainda válido, vira 307 para a mesma URL com cookies novos. Sem refresh válido, rota protegida, home e `/servicos/cursos` vão para `/sessao-expirada`. Página pública segue no ar. Erro de rede não revoga o refresh.

### Cache das rotas públicas e páginas que exigem login (PREF-768)

Sem cookie `access_token`, o middleware responde as rotas públicas com `Cache-Control: public, max-age=120, stale-while-revalidate=300`. O Cloud CDN **não separa a entrada por cookie**: a resposta sem login é servida também a quem já está logado. Por isso:

- Página sob `/servicos/*` ou `/solicitacoes/*` que exige login no servidor (`redirect(buildAuthUrl(...))`) **tem de estar em `loginRequiredRoutes`** no middleware. Lá ela é tratada como protegida: sem login, o próprio middleware responde 307 para o Keycloak com `private, no-store`. Fora da lista, o redirecionamento vai para o cache e quem volta do login fica num loop.
- Página pública cuja resposta sem login muda conforme o usuário (ex.: redireciona para outro lugar) entra em `noPublicCacheRoutes` e responde `private, no-store`.
- O callback (`/api/auth/callback/keycloak`) tem uma trava de loop (`src/lib/login-loop-guard.ts`): no 3º retorno em 60 s, grava o login e manda para a home em vez da página de volta.

### `state` do OAuth (DEV-1103)

O login só começa em `GET /api/auth/login?returnUrl=/pagina` (ou no redirect do middleware, que usa o mesmo `redirectToKeycloakLogin`): gera um `state` aleatório de 256 bits, grava-o num cookie httpOnly de 30 min (`__Host-oauth_state`, junto da página de volta, que só vale se for caminho do próprio app) e redireciona ao Keycloak com esse `state`. O callback só troca o `code` por token quando o `state` da URL é o do cookie; faltando ou diferente, o login não conclui e a pessoa volta à home. O cookie é de uso único.

- **Nunca** monte a URL `/auth` do Keycloak numa página, botão ou helper: use `buildAuthUrl(returnUrl)` (devolve a rota de login) e, para o redirect no servidor, `redirect(buildAuthUrl(...))`. Em `<a>`/`<Link>`, prefira `<a>`: a resposta é um redirect para outro site (navegação completa, sem pré-carregamento).
- A rota de login recusa pré-carregamento (503) e requisições do roteador do Next.js (204, sem cookie), para um prefetch não trocar o `state` de um login em andamento.
- Fora de produção (HTTP) o cookie se chama `oauth_state`: o prefixo `__Host-` exige `Secure`.
- Não há PKCE: o `state` fecha o CSRF de login; PKCE é um complemento opcional.

## O que fazer / não fazer

**Fazer**

- Reusar helpers e route handlers de auth existentes.
- Respeitar `publicRoutes` ao criar páginas novas (adicionar à lista se a rota for pública).
- Manter cookies httpOnly; não espelhar tokens em `localStorage`.

**Não fazer**

- Introduzir next-auth / Auth.js como nova camada.
- Chamar Heimdall `users/me` no superapp.
- Bypassar middleware com “páginas protegidas” só no client.
- Fazer `/api/auth/sso-logout` aceitar URL de retorno por query string (viraria open redirect) ou removê-lo: o "Sair" do 1746 depende dele.
- Mudar o destino de `/api/auth/sso-logout` para o gov.br: o 1746 espera voltar à home. A variante com gov.br é `/api/auth/sso-logout/govbr`, e o destino dela vem só do ambiente (`buildGovbrLogoutUrl`), nunca da requisição.
- Usar o User-Agent para decidir o logout do gov.br: Brave, Edge, Opera e Samsung Internet também têm `Chrome/` nele. Usar `isGoogleChrome` (ver [`../logout-sincronizado-1746.md`](../logout-sincronizado-1746.md) §2.3).

## Docs detalhadas

- [`../pt-br/README.pt.md`](../pt-br/README.pt.md) — fluxo de auth
- [`../en-us/REFRESH_TOKEN_STRATEGY.md`](../en-us/REFRESH_TOKEN_STRATEGY.md) — refresh no middleware
- [`../LOGIN_TRACKING.md`](../LOGIN_TRACKING.md) — analytics de login
- [`../logout-sincronizado-1746.md`](../logout-sincronizado-1746.md) — logout sincronizado Pref.Rio ↔ 1746 (Salesforce)
