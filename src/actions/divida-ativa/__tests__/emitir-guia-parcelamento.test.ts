import { HttpResponse, http } from 'msw'
import { describe, expect, test } from 'vitest'
import { emitirGuiaParcelamento } from '@/actions/divida-ativa/emitir-guia-parcelamento'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

const URL_FORMULARIO = `${TEST_ENV.BASE_API_URL_DIVIDA_ATIVA}/divida-ativa/requerimentos/:id/formulario`
const PDF =
  'https://daminternethom.rio.rj.gov.br/repositoriorelatorioscertidao/GUIA_1.pdf'

describe('emitirGuiaParcelamento', () => {
  test('gera o formulário da guia pelo protocolo e devolve o PDF', async () => {
    let id: string | null = null
    server.use(
      http.get(URL_FORMULARIO, ({ params }) => {
        id = String(params.id)
        return HttpResponse.json({ url: PDF, numeroReferencia: '2026/0980866' })
      })
    )

    expect(await emitirGuiaParcelamento('000146679')).toEqual({
      success: true,
      data: { urlPdf: PDF },
    })
    expect(id).toBe('000146679')
  })

  test('requerimento sem guia: a recusa da API chega ao cidadão', async () => {
    server.use(
      http.get(URL_FORMULARIO, () =>
        HttpResponse.json(
          {
            error: 'Requerimento não possui guia de pagamento para impressão.',
          },
          { status: 400 }
        )
      )
    )

    expect(await emitirGuiaParcelamento('000146679')).toEqual({
      success: false,
      error: 'Requerimento não possui guia de pagamento para impressão.',
      status: 400,
    })
  })

  test('PDF fora do domínio da Prefeitura não vira link', async () => {
    server.use(
      http.get(URL_FORMULARIO, () =>
        HttpResponse.json({ url: 'https://exemplo.com/guia.pdf' })
      )
    )

    expect(await emitirGuiaParcelamento('000146679')).toMatchObject({
      success: false,
      status: 502,
    })
  })

  test('falha de rede não lança', async () => {
    server.use(http.get(URL_FORMULARIO, () => HttpResponse.error()))

    expect(await emitirGuiaParcelamento('000146679')).toMatchObject({
      success: false,
      status: 504,
    })
  })

  test('protocolo fora do formato nem chama a API', async () => {
    let chamou = false
    server.use(
      http.get(URL_FORMULARIO, () => {
        chamou = true
        return HttpResponse.json({ url: PDF })
      })
    )

    expect(await emitirGuiaParcelamento('1/2026')).toMatchObject({
      success: false,
      status: 400,
    })
    expect(chamou).toBe(false)
  })
})
