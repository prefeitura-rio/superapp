import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react'

/**
 * Percorre a árvore de elementos que um Server Component devolve (sem renderizar)
 * e entrega as props do primeiro elemento do `tipo` pedido. Serve para conferir o
 * que a página passa aos componentes quando o backend não responde, sem montar
 * os componentes de cliente.
 */
export function propsDe<P = Record<string, unknown>>(
  arvore: ReactNode,
  tipo: unknown
): P | undefined {
  if (!isValidElement(arvore)) return undefined
  const elemento = arvore as ReactElement<{ children?: ReactNode }>
  if (elemento.type === tipo) return elemento.props as unknown as P

  for (const filho of Children.toArray(elemento.props.children)) {
    const achado = propsDe<P>(filho, tipo)
    if (achado) return achado
  }
  return undefined
}
