import { describe, expect, it } from 'vitest'
import { clientIp, UNKNOWN_CLIENT_IP } from '@/lib/client-ip'
import {
  forwardedFor,
  GOOGLE_FRONT_END_IP,
  LOAD_BALANCER_IP,
} from '@/test/forwarded-for'

function request(headers: Record<string, string> = {}) {
  return { headers: new Headers(headers) }
}

describe('clientIp', () => {
  it('lê o IP que o balanceador registrou, antes do forwarding rule e do Google Front End', () => {
    expect(
      clientIp(request({ 'x-forwarded-for': forwardedFor('203.0.113.7') }))
    ).toBe('203.0.113.7')
  })

  it('vale também quando o gateway não acrescenta o Google Front End', () => {
    expect(
      clientIp(
        request({
          'x-forwarded-for': `203.0.113.7, ${LOAD_BALANCER_IP}`,
        })
      )
    ).toBe('203.0.113.7')
  })

  it('aceita o IPv6 do cliente', () => {
    expect(
      clientIp(request({ 'x-forwarded-for': forwardedFor('2001:db8::7') }))
    ).toBe('2001:db8::7')
  })

  it.each([
    ['um IP'],
    ['vários IPs', '198.51.100.1', '198.51.100.2', '192.0.2.99'],
    ['um IP do Google Front End', '130.211.0.9'],
    ['um IP do forwarding rule', LOAD_BALANCER_IP],
    ['texto que não é IP', 'nao-e-ip', '<script>alert(1)</script>', ''],
  ])('ignora o que o cliente escreve à esquerda: %s', (_label, ...written) => {
    expect(
      clientIp(
        request({ 'x-forwarded-for': forwardedFor('203.0.113.7', ...written) })
      )
    ).toBe('203.0.113.7')
  })

  it('não troca de cliente quando só o cabeçalho forjado muda', () => {
    const keys = new Set<string>()
    for (let i = 1; i <= 45; i++) {
      keys.add(
        clientIp(
          request({
            'x-forwarded-for': forwardedFor('203.0.113.7', `198.51.100.${i}`),
          })
        )
      )
    }

    expect([...keys]).toEqual(['203.0.113.7'])
  })

  it('junta as linhas repetidas do cabeçalho e continua lendo da direita', () => {
    const headers = new Headers()
    headers.append('x-forwarded-for', '198.51.100.1')
    headers.append('x-forwarded-for', forwardedFor('203.0.113.7', '192.0.2.9'))

    expect(clientIp({ headers })).toBe('203.0.113.7')
  })

  it('não confia em X-Real-IP, nem sozinho nem junto da cadeia', () => {
    expect(clientIp(request({ 'x-real-ip': '198.51.100.1' }))).toBe(
      UNKNOWN_CLIENT_IP
    )
    expect(
      clientIp(
        request({
          'x-real-ip': '198.51.100.1',
          'x-forwarded-for': forwardedFor('203.0.113.7'),
        })
      )
    ).toBe('203.0.113.7')
  })

  it.each([
    ['sem cabeçalho', undefined],
    ['cabeçalho vazio', ''],
    ['só um valor, que o cliente escreve', '198.51.100.1'],
    [
      'só o balanceador e o Google Front End',
      `${LOAD_BALANCER_IP}, ${GOOGLE_FRONT_END_IP}`,
    ],
    ['sem o salto do balanceador', `203.0.113.7, ${GOOGLE_FRONT_END_IP}`],
    [
      'o cliente não é um IP',
      `nao-e-ip, ${LOAD_BALANCER_IP}, ${GOOGLE_FRONT_END_IP}`,
    ],
    ['o cliente traz porta', `203.0.113.7:8080, ${LOAD_BALANCER_IP}`],
    ['o cliente é uma lista malformada', `203.0.113.7.9, ${LOAD_BALANCER_IP}`],
  ])('cai no balde único quando não há IP confiável: %s', (_label, value) => {
    const headers: Record<string, string> =
      value === undefined ? {} : { 'x-forwarded-for': value }

    expect(clientIp(request(headers))).toBe(UNKNOWN_CLIENT_IP)
  })

  it('com o fim da cadeia fora das faixas do Google, a chave é o balanceador e nunca um valor do cliente', () => {
    expect(
      clientIp(
        request({
          'x-forwarded-for': `198.51.100.1, 203.0.113.7, ${LOAD_BALANCER_IP}, 10.0.0.9`,
        })
      )
    ).toBe(LOAD_BALANCER_IP)
  })
})
