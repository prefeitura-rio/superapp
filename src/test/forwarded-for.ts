/** Forwarding rule do balanceador (o staging resolve para um endereço público do Google). */
export const LOAD_BALANCER_IP = '8.233.195.114'

/** Endereço do Google Front End que o gateway do Istio acrescenta à cadeia. */
export const GOOGLE_FRONT_END_IP = '35.191.1.2'

/**
 * `X-Forwarded-For` como o pod o recebe: o que o cliente escreveu, o IP dele
 * visto pelo balanceador, o forwarding rule e o Google Front End.
 */
export function forwardedFor(client: string, ...written: string[]): string {
  return [...written, client, LOAD_BALANCER_IP, GOOGLE_FRONT_END_IP].join(', ')
}
