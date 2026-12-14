# Refresh token strategy

The citizen portal keeps the Keycloak session alive by renewing the access token while the refresh token is still valid.

Staging (Identidade Carioca v2) issues:

- Access token and ID token: about 5 minutes (`exp - iat`).
- Refresh token: about 1 day, and a new refresh token on every successful refresh (rotation). Its `exp` moves forward with that issuance.

## Cookies

`access_token`, `refresh_token` and `id_token` are httpOnly. Their `maxAge` is the time left on the refresh token that was just stored (`exp - now`). If that JWT has no readable `exp`, the fallback is 1 day.

The access cookie outlives the access JWT on purpose. The middleware still needs the expired access token in the jar so it can tell a session apart from an anonymous visit and renew it. If the refresh cookie expired first, the browser would drop a refresh token that Keycloak still accepts, and the next navigation would land on `/sessao-expirada`.

## When a request is renewed

On any page except `/encerrar-sessao` and `/sessao-expirada`:

1. Access missing, unreadable, expired, or with 60 seconds or less left, and the refresh JWT `exp` is still in the future: `POST {BASE}/token` with `grant_type=refresh_token`.
2. Success: `Set-Cookie` for the new tokens and **307 to the same URL** (`Cache-Control: private, no-store`). The following render reads the new access token. `NextResponse.next()` would leave Server Components on the expired cookie.
3. Refresh missing, without `exp`, or already expired, or Keycloak `400`/`401` (`invalid_grant`): the session is dead.
4. Network error, timeout or 5xx: the request continues. `/sessao-expirada` revokes the refresh token, so a blip must not send the citizen there.

A dead session redirects to `/sessao-expirada` on protected routes, `/` and `/servicos/cursos`. Other public pages stay up (an old cookie does not block Sapucaí or search).

`/api` is outside the middleware matcher. Fetchers that forward the citizen access token call `getCitizenAccessToken()`. That helper refreshes only when `cookies().set` can persist the new refresh token (Route Handler or Server Action). During a Server Component render it does not call Keycloak: rotating there would drop the new refresh token on the floor.

## Client

`TokenRefreshProvider` sits on the app layout, including the home. Every 60 seconds, and when the tab becomes visible again, it `POST`s `/api/auth/refresh`. The route does not call Keycloak when the access token still has more than 60 seconds left, so the check does not rotate the refresh token. It does not run on mount; the navigation that opened the page already went through the middleware.

Two callers in the same Node process share one in-flight refresh per refresh token, so they do not rotate it twice.

## Keycloak call

```
POST ${NEXT_PUBLIC_IDENTIDADE_CARIOCA_BASE_URL}/token
Content-Type: application/x-www-form-urlencoded

grant_type=refresh_token
refresh_token=${storedRefreshToken}
client_id=${CLIENT_ID}
client_secret=${CLIENT_SECRET}
```

## Files

- `src/lib/token-refresh.ts` — expiry decision, Keycloak call, single-flight
- `src/lib/auth-cookie-config.ts` — cookie `maxAge` from the refresh `exp`
- `src/lib/middleware-helpers.ts` — 307 vs session-expired
- `src/middleware.ts`
- `src/lib/citizen-access-token.ts` — `/api` fetchers
- `src/app/api/auth/refresh/route.ts`
- `src/hooks/useTokenRefresh.ts`
- `src/components/token-refresh-provider.tsx`
