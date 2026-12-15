/**
 * Valida o slug ou o nome de categoria/subcategoria que as rotas
 * `/api/categories/{category}/subcategories` e `/api/subcategories/{subcategory}/services`
 * recebem no caminho ou em `?category=`.
 *
 * O Next (parâmetro de rota) e o `URLSearchParams` (query) já entregam o valor
 * decodificado: decodificar de novo é um segundo `decodeURIComponent` sobre texto que
 * não é mais URL-encoded. Um `%` que sobra (o `%25` que o cliente mandou) lançava
 * `URIError`, e a rota respondia 500.
 *
 * Nenhum slug nem nome do catálogo tem `%`, e os clientes do Catálogo e da Busca
 * (`src/http-*`) montam o caminho com o valor cru, onde um `%` solto é escape inválido.
 * Valor assim é erro do cliente: a rota responde 400 em vez de repassá-lo ao backend.
 */
export function isMalformedCatalogParam(value: string): boolean {
  return value.includes('%')
}
