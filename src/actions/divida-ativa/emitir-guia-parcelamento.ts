'use server'

import { getDividaAtivaRequerimentosIdFormulario } from '@/http-divida-ativa/divida-ativa-requerimentos/divida-ativa-requerimentos'
import { mapApiToMensagemErro } from '@/lib/divida-ativa-mappers'
import {
  PROTOCOLO_REQUERIMENTO,
  urlPdfDaPrefeitura,
} from '@/lib/divida-ativa-utils'
import { getDividaAtivaEmissaoTimeoutMs } from '@/lib/upstream-timeout'
import { getUserInfoFromToken } from '@/lib/user-info'
import type { ResultadoAcaoDividaAtiva } from './resultado'

const ERRO_GENERICO =
  'Não foi possível gerar a guia de parcelamento agora. Tente novamente em alguns minutos.'

/**
 * "Emitir guia de parcelamento" de um requerimento aprovado: devolve a URL do PDF no DAM
 * Internet.
 *
 * É o "Imprimir" da coluna "Guia de Pagamento" do portal legado: o formulário da guia que o
 * DAM gerou ao aprovar o parcelamento (`numVia=1`, `qtdeCotas=12`). A `api-imoveis` confere
 * que o requerimento é do CPF do token e recusa (400) o que não tem guia.
 *
 * **Não cria nada no DAM**, só gera o PDF de uma guia que já existe. Repetir é seguro, e por
 * isso falha sem resposta é só um erro genérico, sem o "confira antes" das emissões.
 *
 * Usa o tempo limite das emissões (`getDividaAtivaEmissaoTimeoutMs`): a API consulta o
 * requerimento e espera o relatório, numa única chamada desta action.
 */
export async function emitirGuiaParcelamento(
  protocolo: string
): Promise<ResultadoAcaoDividaAtiva<{ urlPdf: string }>> {
  const { cpf } = await getUserInfoFromToken()

  if (!cpf) {
    return { success: false, error: 'Usuário não autenticado', status: 401 }
  }

  if (!PROTOCOLO_REQUERIMENTO.test(protocolo)) {
    return {
      success: false,
      error: 'Não foi possível identificar o requerimento.',
      status: 400,
    }
  }

  let response: Awaited<
    ReturnType<typeof getDividaAtivaRequerimentosIdFormulario>
  >
  try {
    response = await getDividaAtivaRequerimentosIdFormulario(protocolo, {
      cache: 'no-store',
      timeoutMs: getDividaAtivaEmissaoTimeoutMs(),
    })
  } catch {
    return { success: false, error: ERRO_GENERICO, status: 504 }
  }

  if (response.status !== 200) {
    return {
      success: false,
      error:
        mapApiToMensagemErro(response.data, response.status) ?? ERRO_GENERICO,
      status: response.status,
    }
  }

  // Link fora do domínio da Prefeitura não vai para a tela.
  const urlPdf = urlPdfDaPrefeitura(response.data?.url)
  if (!urlPdf) {
    return { success: false, error: ERRO_GENERICO, status: 502 }
  }

  return { success: true, data: { urlPdf } }
}
