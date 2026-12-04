/**
 * Texto que a pessoa vê no elemento: o `textContent` sem o que é só para o
 * leitor de tela (`.sr-only`), com os espaços normalizados. Serve para provar
 * a WCAG 2.5.3 ("Label in Name"): o nome acessível precisa conter esse texto,
 * para o comando de voz ativar o elemento pelo que está na tela.
 */
export function textoVisivel(elemento: Element): string {
  const copia = elemento.cloneNode(true) as Element
  for (const oculto of copia.querySelectorAll('.sr-only')) oculto.remove()
  return (copia.textContent ?? '').replace(/\s+/g, ' ').trim()
}
