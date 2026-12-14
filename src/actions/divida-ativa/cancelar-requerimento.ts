'use server'

import { revalidatePath } from 'next/cache'
import { postDividaAtivaRequerimentosIdCancelar } from '@/http-divida-ativa/divida-ativa-requerimentos/divida-ativa-requerimentos'
import { mapApiToMensagemErro } from '@/lib/divida-ativa-mappers'
import { PROTOCOLO_REQUERIMENTO } from '@/lib/divida-ativa-utils'
import { getDividaAtivaEmissaoTimeoutMs } from '@/lib/upstream-timeout'
import { getUserInfoFromToken } from '@/lib/user-info'
import type { ResultadoAcaoDividaAtiva } from './resultado'

const ERRO_GENERICO =
  'Não foi possível cancelar o requerimento agora. Tente novamente em alguns minutos.'

/**
 * Falha sem resposta (tempo limite, rede): o DAM pode ter cancelado mesmo assim. O cidadão
 * confere a situação antes de tentar de novo.
 */
const ERRO_SEM_RESPOSTA =
  'Não conseguimos confirmar o cancelamento. Atualize a página e confira o andamento do requerimento antes de tentar de novo.'

/**
 * Cancela um requerimento de parcelamento ainda sem resposta da Procuradoria.
 *
 * Recebe o **protocolo sem o ano**, como a API identifica o requerimento. A
 * `api-imoveis` confere que o requerimento é do CPF do token e recusa (400) o que já foi
 * respondido. No DAM, o cancelamento é a rejeição com motivo 4, "Cancelamento realizado
 * pelo próprio contribuinte", a mesma do portal legado.
 *
 * `mensagemErro` com 200 é a recusa do DAM sem status de erro, e vale como falha.
 *
 * Usa o tempo limite das emissões (`getDividaAtivaEmissaoTimeoutMs`): a API consulta o
 * requerimento e depois grava no DAM, numa única chamada desta action. Estourar não desfaz o
 * cancelamento, por isso `ERRO_SEM_RESPOSTA` manda conferir antes de repetir.
 *
 * Com sucesso, revalida as duas telas do acompanhamento: o card volta com o andamento novo e
 * sem o botão de cancelar.
 */
export async function cancelarRequerimento(
  protocolo: string
): Promise<ResultadoAcaoDividaAtiva<null>> {
  const { cpf } = await getUserInfoFromToken()

  if (!cpf) {
    return { success: false, error: 'Usuário não autenticado', status: 401 }
  }

  if (!PROTOCOLO_REQUERIMENTO.test(protocolo)) {
    return {
      success: false,
      error: 'Não foi possível identificar o requerimento a cancelar.',
      status: 400,
    }
  }

  let response: Awaited<
    ReturnType<typeof postDividaAtivaRequerimentosIdCancelar>
  >
  try {
    response = await postDividaAtivaRequerimentosIdCancelar(protocolo, {
      cache: 'no-store',
      timeoutMs: getDividaAtivaEmissaoTimeoutMs(),
    })
  } catch {
    return { success: false, error: ERRO_SEM_RESPOSTA, status: 504 }
  }

  if (response.status !== 200) {
    return {
      success: false,
      error:
        mapApiToMensagemErro(response.data, response.status) ?? ERRO_GENERICO,
      status: response.status,
    }
  }

  if (response.data?.mensagemErro) {
    return { success: false, error: response.data.mensagemErro, status: 422 }
  }

  revalidatePath('/divida-ativa/acompanhamento/requerimentos')
  revalidatePath(
    '/divida-ativa/acompanhamento/requerimentos/[protocolo]',
    'page'
  )

  return { success: true, data: null }
}
