import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { excluirImovel } from '@/actions/divida-ativa/excluir-imovel'
import { improveTextWithAiAction } from '@/actions/improve-text-with-ai'
import DividaAtivaPage from '@/app/(app)/(logged-in)/divida-ativa/(main)/page'
import RequerimentoPage from '@/app/(app)/(logged-in)/divida-ativa/acompanhamento/requerimentos/[protocolo]/page'
import AcompanhamentoPage from '@/app/(app)/(logged-in)/divida-ativa/acompanhamento/requerimentos/page'
import ImoveisPage from '@/app/(app)/(logged-in)/divida-ativa/imoveis/(main)/page'
import ConfirmarImovelPage from '@/app/(app)/(logged-in)/divida-ativa/imoveis/novo/confirmar/page'
import DebitosPage from '@/app/(app)/(logged-in)/divida-ativa/parcelamento/debitos/page'
import ParcelamentoPage from '@/app/(app)/(logged-in)/divida-ativa/parcelamento/page'
import RevisaoPage from '@/app/(app)/(logged-in)/divida-ativa/parcelamento/revisao/page'
import { isTimeoutError } from '@/lib/upstream-timeout'
import {
  apiSemResposta,
  restauraTempoLimiteDasApis,
} from '@/test/api-sem-resposta'

/**
 * DEV-1156 — a Dívida Ativa (api-imoveis, que atravessa o ePortal) e o agente de IA
 * aceitando a conexão e nunca respondendo.
 *
 * As telas da Dívida Ativa mandam a falha da API para o `error.tsx` do módulo
 * (`docs/divida-ativa.md`): sem o tempo limite, a página esperava o balanceador cortar e
 * o `error.tsx` nunca aparecia. Agora a chamada aborta e a página termina sozinha, ou
 * com o `catch` que já existe (home do módulo), ou lançando o `TimeoutError` para o
 * `error.tsx`.
 */

// Folga larga para um tempo limite de 50 ms; o defeito original passava de 30 s.
const LIMITE_DO_TESTE_MS = 5_000

vi.mock('@/app/components/profile-header-wrapper', () => ({
  ProfileHeaderWrapper: () => null,
}))

async function medir<T>(acao: () => Promise<T>) {
  const inicio = Date.now()
  const resultado = await acao()
  return { resultado, duracaoMs: Date.now() - inicio }
}

describe('Dívida Ativa sem responder', () => {
  let chegadas: ReturnType<typeof apiSemResposta>

  beforeEach(() => {
    chegadas = apiSemResposta('dividaAtiva')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    vi.restoreAllMocks()
  })

  describe('páginas', () => {
    it('/divida-ativa: o catch que já existe roda e a página abre sem a contagem de imóveis', async () => {
      const { resultado: pagina, duracaoMs } = await medir(() =>
        DividaAtivaPage()
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(pagina).toBeTruthy()
      expect(chegadas).toHaveLength(1)
    })

    it.each([
      ['/divida-ativa/imoveis', () => ImoveisPage()],
      [
        '/divida-ativa/imoveis/novo/confirmar',
        () =>
          ConfirmarImovelPage({
            searchParams: Promise.resolve({ inscricao: '12345678' }),
          }),
      ],
      [
        '/divida-ativa/parcelamento (modo inscrição, lista os imóveis)',
        () =>
          ParcelamentoPage({
            searchParams: Promise.resolve({ modo: 'inscricao' }),
          }),
      ],
      [
        '/divida-ativa/parcelamento/debitos',
        () =>
          DebitosPage({
            searchParams: Promise.resolve({ inscricao: '12345678' }),
          }),
      ],
      [
        '/divida-ativa/parcelamento/revisao',
        () =>
          RevisaoPage({
            searchParams: Promise.resolve({
              inscricao: '12345678',
              cdas: '2024/000001,2024/000002',
            }),
          }),
      ],
      [
        '/divida-ativa/acompanhamento/requerimentos',
        () => AcompanhamentoPage(),
      ],
      [
        '/divida-ativa/acompanhamento/requerimentos/[protocolo]',
        () =>
          RequerimentoPage({ params: Promise.resolve({ protocolo: '12345' }) }),
      ],
    ])(
      '%s termina com TimeoutError para o error.tsx do módulo',
      async (_rota, chamar) => {
        const { resultado: erro, duracaoMs } = await medir(() =>
          chamar().catch((e: unknown) => e)
        )

        expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
        expect(isTimeoutError(erro)).toBe(true)
        expect(chegadas.length).toBeGreaterThanOrEqual(1)
      }
    )
  })

  describe('Server Actions', () => {
    it('excluirImovel termina com TimeoutError, como em qualquer falha de rede da action, em vez de esperar o corte', async () => {
      const { resultado: erro, duracaoMs } = await medir(() =>
        excluirImovel(1).catch((e: unknown) => e)
      )

      expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
      expect(isTimeoutError(erro)).toBe(true)
    })
  })
})

describe('Agente de IA sem responder', () => {
  beforeEach(() => {
    apiSemResposta('agent')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    restauraTempoLimiteDasApis()
    vi.restoreAllMocks()
  })

  it('"Melhorar com IA" devolve a falha que a tela já mostra, em vez de esperar', async () => {
    const { resultado, duracaoMs } = await medir(() =>
      improveTextWithAiAction({
        text: 'Atendi clientes, organizei o estoque e fechei o caixa todos os dias da semana.',
        context: 'experiencia-atividades',
      })
    )

    expect(duracaoMs).toBeLessThan(LIMITE_DO_TESTE_MS)
    expect(resultado).toEqual({ success: false })
  })
})
