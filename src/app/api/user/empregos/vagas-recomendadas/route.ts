import { NextResponse } from 'next/server'
import { getVagasParaVoce } from '@/lib/vagas-para-voce.server'

const NO_CACHE_HEADERS = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
}

/**
 * Vagas recomendadas ao cidadão logado, já no formato do card, para a seção
 * "Vagas com o seu perfil" da home de Trabalho.
 *
 * A seção busca daqui, no navegador, e não no HTML da página: sem login,
 * `/servicos/trabalho` sai com `Cache-Control: public` e o Cloud CDN, cuja
 * chave de cache não inclui cookies, entrega a mesma cópia a quem está logado.
 * Renderizada no servidor, a seção sumia depois de recarregar a página.
 *
 * Sem login, com a flag desligada, sem habilidades ou com a API fora do ar,
 * devolve lista vazia (ver `getVagasParaVoce`).
 */
export async function GET() {
  const vagas = await getVagasParaVoce()
  return NextResponse.json({ vagas }, { headers: NO_CACHE_HEADERS })
}
