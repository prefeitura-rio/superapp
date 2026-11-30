/**
 * Trava de loop de login (PREF-768).
 *
 * O callback do Keycloak conta quantas vezes passou por ele na janela de
 * `LOGIN_LOOP_WINDOW_SECONDS`. Quem já está logado não volta ao callback, então
 * várias passagens seguidas indicam que a página de volta está mandando de novo
 * para o login. A partir de `LOGIN_LOOP_MAX_CALLBACKS`, o callback grava os
 * cookies e manda para a home em vez da página de volta, o que quebra o loop.
 * O valor é só um contador: não carrega dado pessoal.
 */
export const LOGIN_LOOP_COOKIE = 'login_loop_count'

export const LOGIN_LOOP_WINDOW_SECONDS = 60

export const LOGIN_LOOP_MAX_CALLBACKS = 3

export function nextLoginLoopCount(current: string | undefined): number {
  const previous = Number.parseInt(current ?? '', 10)
  return Number.isSafeInteger(previous) && previous > 0 ? previous + 1 : 1
}
