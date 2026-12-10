import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getOAuthStateCookieName } from '@/lib/oauth-state'
import CookiesPolicy from '../page'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/app/components/header-wrapper-client', () => ({
  default: () => <header data-testid="header" />,
}))

afterEach(() => {
  vi.unstubAllEnvs()
})

/**
 * Todo cookie que o site grava aparece na política (docs/agents/06-pr-playbook.md):
 * o do `state` do OAuth entrou no DEV-1103.
 */
describe('Política de cookies — cookies necessários', () => {
  it('lista o cookie do state do login, o que ele guarda e quanto dura', () => {
    vi.stubEnv('NODE_ENV', 'production')
    render(<CookiesPolicy />)

    const row = screen.getByText(getOAuthStateCookieName()).closest('li')
    expect(getOAuthStateCookieName()).toBe('__Host-oauth_state')
    expect(row).not.toBeNull()
    expect(
      within(row as HTMLElement).getByText('Duração: 30 min')
    ).toBeInTheDocument()
    expect(
      within(row as HTMLElement).getByText(/confirmar que o retorno/)
    ).toBeInTheDocument()
    // A página de volta pode levar query string, então a política não afirma
    // "sem dados pessoais": diz o que o cookie nunca guarda.
    expect(
      within(row as HTMLElement).getByText(/Não guarda nome, CPF nem e-mail/)
    ).toBeInTheDocument()
  })

  it('continua listando os cookies de sessão e a trava de laço', () => {
    render(<CookiesPolicy />)

    for (const name of ['access_token', 'refresh_token', 'login_loop_count']) {
      expect(screen.getByText(name)).toBeInTheDocument()
    }
  })
})
