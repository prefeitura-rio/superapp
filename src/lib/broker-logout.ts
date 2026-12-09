/**
 * Logout pelo broker do Keycloak (Identidade Carioca v2), ligado por
 * `NEXT_PUBLIC_IDENTIDADE_CARIOCA_BROKER_LOGOUT=true`.
 *
 * O navegador vai ao logout do Keycloak com a sessão ainda ativa e o próprio
 * Keycloak passa pelo logout do Gov.br, que volta para o broker
 * (`<realm>/broker/govbr/endpoint/logout_response`, a única URL de logout
 * cadastrada no Gov.br) e então para o `post_logout_redirect_uri` (a home).
 * O app não chama mais o Gov.br direto, nem por iframe.
 *
 * Dois requisitos:
 *
 * - o provedor `govbr` do realm em logout pelo navegador
 *   (`govbr_browser_logout` em `infra/id-carioca`); em backchannel, o Keycloak
 *   só faz uma chamada de servidor ao Gov.br, que não encerra a sessão de lá;
 * - a sessão do Keycloak não pode ser revogada por chamada no servidor antes
 *   da navegação, senão o Keycloak não acha a sessão e não passa pelo Gov.br.
 */
export function isBrokerLogoutEnabled(): boolean {
  return process.env.NEXT_PUBLIC_IDENTIDADE_CARIOCA_BROKER_LOGOUT === 'true'
}
