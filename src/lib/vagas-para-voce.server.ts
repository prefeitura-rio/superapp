import 'server-only'

import { cookies } from 'next/headers'
import type { VagaCardData } from '@/app/components/empregos/vaga-card'
import { transformVagaToCardData } from '@/app/components/empregos/vagas-utils'
import { getApiV1EmpregabilidadeVagasRecomendadas } from '@/http-courses/empregabilidade-vagas/empregabilidade-vagas'
import { isRecomendacaoVagaEnabled } from '@/lib/feature-flags'

/** Quantas vagas a seção "Vagas com o seu perfil" mostra (o padrão da API). */
export const LIMITE_VAGAS_PARA_VOCE = 10

/**
 * Vagas recomendadas ao cidadão logado, já no formato do card, para a seção
 * "Vagas com o seu perfil" da home de Trabalho.
 *
 * A API escolhe e ordena as vagas pela compatibilidade entre as habilidades e
 * competências do currículo e as da vaga (corte de 75%). O percentual não sai
 * daqui: o card não mostra a compatibilidade nesta versão, e o dado nem chega
 * ao HTML da página.
 *
 * Devolve lista vazia — e a seção fica escondida — quando
 * `FEATURE_RECOMENDACAO_VAGA` está desligada, para quem não está logado, para
 * o currículo sem habilidades e competências, quando nenhuma vaga passa do
 * corte e quando a API falha ou não responde: a seção é um extra da página e
 * nunca a quebra.
 */
export async function getVagasParaVoce(): Promise<VagaCardData[]> {
  if (!isRecomendacaoVagaEnabled()) return []

  const cookieStore = await cookies()
  // Sem sessão não há currículo para comparar; nem chama a API.
  if (!cookieStore.get('access_token')?.value) return []

  try {
    const response = await getApiV1EmpregabilidadeVagasRecomendadas({
      limite: LIMITE_VAGAS_PARA_VOCE,
    })
    if (response.status !== 200) return []

    const { data, curriculo_sem_habilidades } = response.data
    if (curriculo_sem_habilidades || !data?.length) return []

    return data.map(transformVagaToCardData)
  } catch (error) {
    console.error('Erro ao buscar as vagas recomendadas:', error)
    return []
  }
}
