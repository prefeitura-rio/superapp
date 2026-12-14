import { describe, expect, test } from 'vitest'
import { contarParaAcompanhar } from '@/lib/chamados/mappers'

const DIA_MS = 24 * 60 * 60 * 1000
const antigo = () => new Date(Date.now() - 30 * DIA_MS).toISOString()
const recente = () => new Date(Date.now() - 2 * DIA_MS).toISOString()

function lista(
  ordens: { status?: string; protocoloStatus?: string; atualizacao?: string }[]
) {
  return {
    protocolos: ordens.map((os, i) => ({
      protocolo: `RIO-2026-${i}`,
      status: os.protocoloStatus,
      dataUltimaAtualizacao: os.atualizacao ?? antigo(),
      ordens_de_servico: [{ codigoOs: String(i), status: os.status }],
    })),
  }
}

describe('contarParaAcompanhar', () => {
  test('conta Novo e Em andamento mesmo sem atualização recente', () => {
    expect(
      contarParaAcompanhar(
        lista([
          { status: 'Novo' },
          { status: 'Em andamento' },
          { status: 'Pendente' },
          { status: 'Fechado' },
        ])
      )
    ).toBe(3)
  })

  test('usa o status do protocolo quando a ordem não traz o seu', () => {
    expect(
      contarParaAcompanhar(
        lista([{ protocoloStatus: 'Em andamento', atualizacao: antigo() }])
      )
    ).toBe(1)
  })

  test('ordem encerrada entra só se o protocolo foi atualizado nos últimos 15 dias', () => {
    expect(
      contarParaAcompanhar(
        lista([
          { status: 'Fechado', atualizacao: recente() },
          { status: 'Cancelado', atualizacao: antigo() },
        ])
      )
    ).toBe(1)
  })

  test('sem protocolos, a contagem é zero', () => {
    expect(contarParaAcompanhar({})).toBe(0)
  })
})
