import { BlockList, isIP } from 'node:net'

/**
 * IP do cliente para os limites de taxa das rotas públicas (sem login).
 *
 * O superapp fica atrás do balanceador do Google e do gateway do Istio. O
 * balanceador acrescenta ao `X-Forwarded-For` o IP do cliente e o do
 * forwarding rule (`EXISTENTE, CLIENT_IP, LOAD_BALANCER_IP`), e o gateway, que
 * aqui não tem `numTrustedProxies`, acrescenta o endereço de quem o chamou
 * (um IP do Google Front End):
 *
 *   <o que o cliente escreveu>, CLIENT_IP, LOAD_BALANCER_IP[, GFE_IP]
 *
 * Tudo à esquerda de `CLIENT_IP` é do cliente e pode ser qualquer texto, então
 * o valor vem sempre da direita, nunca do primeiro. `X-Real-IP` também não
 * vale: ninguém na cadeia o grava.
 */

/** Chave de quem não tem IP confiável: todos dividem o mesmo limite (fecha, não abre). */
export const UNKNOWN_CLIENT_IP = 'unknown'

/** Saltos da infraestrutura entre o IP do cliente e o fim da cadeia: o forwarding rule. */
const LOAD_BALANCER_HOPS = 1

/** Faixas do Google Front End, de onde o balanceador chama o gateway. */
const GOOGLE_FRONT_END_RANGES: ReadonlyArray<[string, number]> = [
  ['130.211.0.0', 22],
  ['35.191.0.0', 16],
]

const googleFrontEnd = new BlockList()
for (const [network, prefix] of GOOGLE_FRONT_END_RANGES) {
  googleFrontEnd.addSubnet(network, prefix, 'ipv4')
}

function isGoogleFrontEnd(address: string): boolean {
  return isIP(address) === 4 && googleFrontEnd.check(address, 'ipv4')
}

export function clientIp(request: Pick<Request, 'headers'>): string {
  const chain = (request.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map(hop => hop.trim())

  let index = chain.length - 1
  if (isGoogleFrontEnd(chain[index])) index -= 1
  index -= LOAD_BALANCER_HOPS

  const client = chain[index]
  return client && isIP(client) ? client : UNKNOWN_CLIENT_IP
}
