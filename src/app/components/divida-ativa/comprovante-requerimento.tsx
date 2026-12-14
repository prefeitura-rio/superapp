import { CustomButton } from '@/components/ui/custom/custom-button'
import { getDalDividaAtivaComprovanteRequerimento } from '@/lib/dal'
import { PROTOCOLO_REQUERIMENTO } from '@/lib/divida-ativa-utils'

/**
 * "Baixar comprovante" da confirmação do requerimento — o comprovante de entrega que o DAM
 * gera (`REQUERIMENTO_<uuid>.pdf`).
 *
 * O link é buscado aqui, no servidor, pelo protocolo — nunca passa pela URL da página, onde
 * ficaria no histórico e no `Referer`. A API confere que o requerimento é do CPF do token, e
 * o DAL só deixa passar host da Prefeitura.
 *
 * Sem comprovante (o DAM não gerou, protocolo inválido, API fora), o botão some: o cidadão
 * recebe o protocolo por e-mail de qualquer forma.
 *
 * ⚠️ Atravessa o ePortal: quem renderiza envolve em `<Suspense>` para não segurar a tela.
 */
export async function ComprovanteRequerimento({
  protocolo,
}: {
  protocolo: string
}) {
  if (!PROTOCOLO_REQUERIMENTO.test(protocolo)) return null

  const url = await getDalDividaAtivaComprovanteRequerimento(protocolo)
  if (!url) return null

  return (
    <CustomButton asChild variant="secondary" size="lg" fullWidth>
      <a href={url} target="_blank" rel="noopener noreferrer">
        Baixar comprovante
      </a>
    </CustomButton>
  )
}

/**
 * O que ocupa o lugar do "Baixar comprovante" enquanto o DAM gera o PDF (1 a 2 s medidos em
 * homologação): mesmo tamanho e mesma posição, para o botão não surgir do nada nem empurrar o
 * "Voltar". Desativado, com spinner, diz ao cidadão que o comprovante está vindo.
 *
 * Se a busca falhar, `ComprovanteRequerimento` devolve `null` e este some junto.
 */
export function ComprovanteRequerimentoCarregando() {
  return (
    <CustomButton variant="secondary" size="lg" fullWidth loading aria-busy>
      Preparando comprovante…
    </CustomButton>
  )
}
