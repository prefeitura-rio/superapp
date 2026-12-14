import { render, screen } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { describe, expect, test } from 'vitest'
import { TEST_ENV } from '@/test/mocks/env'
import { server } from '@/test/mocks/server'

import {
  ComprovanteRequerimento,
  ComprovanteRequerimentoCarregando,
} from '../comprovante-requerimento'

const URL_COMPROVANTE = `${TEST_ENV.BASE_API_URL_DIVIDA_ATIVA}/divida-ativa/requerimentos/:id/comprovante`
const URL_LISTAGEM = `${TEST_ENV.BASE_API_URL_DIVIDA_ATIVA}/divida-ativa/requerimentos`

const PDF_DAM =
  'https://daminternethom.rio.rj.gov.br/repositoriorelatorioscertidao/REQUERIMENTO_66ea628c-8e94-4318-a682-244d2e0e8f9d.pdf'

function responderCom(resposta: () => Response) {
  let protocoloConsultado: string | null = null
  server.use(
    http.get(URL_COMPROVANTE, ({ params }) => {
      protocoloConsultado = String(params.id)
      return resposta()
    })
  )
  return () => protocoloConsultado
}

describe('ComprovanteRequerimento', () => {
  test('busca o comprovante pelo protocolo e o oferece para baixar', async () => {
    const consultado = responderCom(() =>
      HttpResponse.json({ url: PDF_DAM, numeroReferencia: '146679' })
    )

    render(await ComprovanteRequerimento({ protocolo: '146679' }))

    expect(consultado()).toBe('146679')
    const link = screen.getByRole('link', { name: 'Baixar comprovante' })
    expect(link).toHaveAttribute('href', PDF_DAM)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  test('não depende da consulta por protocolo, que não traz o comprovante', async () => {
    let listagemConsultada = false
    server.use(
      http.get(URL_LISTAGEM, () => {
        listagemConsultada = true
        return HttpResponse.json([
          { numProtocoloRequerimentoParcelamento: '146679' },
        ])
      })
    )
    responderCom(() => HttpResponse.json({ url: PDF_DAM }))

    render(await ComprovanteRequerimento({ protocolo: '146679' }))

    expect(listagemConsultada).toBe(false)
    expect(
      screen.getByRole('link', { name: 'Baixar comprovante' })
    ).toBeInTheDocument()
  })

  test('comprovante fora do domínio da Prefeitura não vira link', async () => {
    responderCom(() => HttpResponse.json({ url: 'https://exemplo.com/c.pdf' }))

    render(await ComprovanteRequerimento({ protocolo: '146679' }))

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('sem URL na resposta, não mostra o botão', async () => {
    responderCom(() => HttpResponse.json({ numeroReferencia: '146679' }))

    render(await ComprovanteRequerimento({ protocolo: '146679' }))

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('DAM fora (503), não mostra o botão nem derruba a tela', async () => {
    responderCom(() =>
      HttpResponse.json(
        { error: 'Nao foi possivel gerar o comprovante do requerimento.' },
        { status: 503 }
      )
    )

    render(await ComprovanteRequerimento({ protocolo: '146679' }))

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('requerimento de outro CPF (403), não mostra o botão', async () => {
    responderCom(() =>
      HttpResponse.json(
        { error: 'Requerimento não associado ao CPF do requerente.' },
        { status: 403 }
      )
    )

    render(await ComprovanteRequerimento({ protocolo: '146679' }))

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('falha de rede, não mostra o botão nem derruba a tela', async () => {
    responderCom(() => HttpResponse.error())

    render(await ComprovanteRequerimento({ protocolo: '146679' }))

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('protocolo fora do formato nem consulta a API', async () => {
    const consultado = responderCom(() => HttpResponse.json({ url: PDF_DAM }))

    render(await ComprovanteRequerimento({ protocolo: '2026/abc' }))

    expect(consultado()).toBeNull()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('enquanto o PDF é gerado, segura o lugar do botão, desativado', () => {
    render(<ComprovanteRequerimentoCarregando />)

    const botao = screen.getByRole('button', {
      name: 'Preparando comprovante…',
    })
    expect(botao).toBeDisabled()
    expect(botao).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
