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
