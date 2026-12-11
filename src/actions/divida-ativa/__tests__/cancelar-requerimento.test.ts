import { HttpResponse, http } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { cancelarRequerimento } from '@/actions/divida-ativa/cancelar-requerimento'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const URL_CANCELAR = `${TEST_ENV.BASE_API_URL_DIVIDA_ATIVA}/divida-ativa/requerimentos/:id/cancelar`

describe('cancelarRequerimento', () => {
  beforeEach(() => {
    vi.mocked(revalidatePath).mockClear()
  })

  test('cancela pelo protocolo e revalida o acompanhamento', async () => {
    let id: string | null = null
    server.use(
      http.post(URL_CANCELAR, ({ params }) => {
        id = String(params.id)
        return HttpResponse.json({
          numProtocoloRequerimentoParcelamento: '000146679',
        })
      })
    )

    expect(await cancelarRequerimento('000146679')).toEqual({
      success: true,
      data: null,
    })
    expect(id).toBe('000146679')
    expect(revalidatePath).toHaveBeenCalledWith(
      '/divida-ativa/acompanhamento/requerimentos'
    )
    expect(revalidatePath).toHaveBeenCalledWith(
      '/divida-ativa/acompanhamento/requerimentos/[protocolo]',
      'page'
    )
  })

  test('recusa da API chega ao cidadão como ela mandou', async () => {
    server.use(
      http.post(URL_CANCELAR, () =>
        HttpResponse.json(
          { error: 'Requerimento já respondido e não pode ser cancelado.' },
          { status: 400 }
        )
      )
    )

    expect(await cancelarRequerimento('000146679')).toEqual({
      success: false,
      error: 'Requerimento já respondido e não pode ser cancelado.',
      status: 400,
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  // Padrão do DAM: recusa com 200 e `mensagemErro`.
  test('mensagemErro com 200 não é sucesso', async () => {
    server.use(
      http.post(URL_CANCELAR, () =>
        HttpResponse.json({ mensagemErro: 'Requerimento não localizado.' })
      )
    )

    expect(await cancelarRequerimento('000146679')).toMatchObject({
      success: false,
      error: 'Requerimento não localizado.',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  test('5xx vira copy própria, sem vazar a mensagem do sistema', async () => {
    server.use(
      http.post(URL_CANCELAR, () =>
        HttpResponse.json({ error: 'DAM indisponivel' }, { status: 503 })
      )
    )

    const resultado = await cancelarRequerimento('000146679')

    expect(resultado).toMatchObject({ success: false, status: 503 })
    expect(!resultado.success && resultado.error).not.toContain('DAM')
  })

  // O DAM pode ter cancelado: o cidadão confere antes de repetir.
  test('falha sem resposta manda conferir o andamento', async () => {
    server.use(http.post(URL_CANCELAR, () => HttpResponse.error()))

    const resultado = await cancelarRequerimento('000146679')

    expect(resultado).toMatchObject({ success: false, status: 504 })
    expect(!resultado.success && resultado.error).toMatch(/confira o andamento/)
  })

  test('protocolo fora do formato nem chama a API', async () => {
    let chamou = false
    server.use(
      http.post(URL_CANCELAR, () => {
        chamou = true
        return HttpResponse.json({})
      })
    )

    const resultado = await cancelarRequerimento('../imoveis/1')

    expect(resultado).toMatchObject({ success: false, status: 400 })
    expect(chamou).toBe(false)
  })
})
