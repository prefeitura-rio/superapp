'use client'

import { useState, useTransition } from 'react'
import toast from 'react-hot-toast'
import { cancelarRequerimento } from '@/actions/divida-ativa/cancelar-requerimento'
import { emitirGuiaParcelamento } from '@/actions/divida-ativa/emitir-guia-parcelamento'
import { BottomSheet } from '@/components/ui/custom/bottom-sheet'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { urlPdfDaPrefeitura } from '@/lib/divida-ativa-utils'

interface RequerimentoAcoesProps {
  /** Protocolo **sem o ano**: é por ele que a API cancela e gera a guia. */
  protocolo: string
  /** Protocolo como o cidadão o vê (`000146679/2026`), para a confirmação. */
  protocoloFormatado: string
  /** O DAM gerou a guia de pagamento: o parcelamento foi aprovado. */
  temGuia: boolean
  /** A Procuradoria ainda não respondeu: o requerimento pode ser cancelado. */
  podeCancelar: boolean
}

const ERRO_LINK_GUIA =
  'A guia foi gerada, mas não conseguimos abrir o PDF. Tente novamente em alguns minutos.'

/**
 * As ações de um requerimento no acompanhamento: emitir a guia de parcelamento e cancelar.
 *
 * As regras de quando cada uma aparece são as do portal legado
 * (`tb_consulta_requerimento_parcelamento_dam.jsp`), que são também as que a `api-imoveis`
 * confere: guia quando o DAM gerou `requerimentoGuiaPagamentoId`, cancelamento enquanto não há
 * `datResposta`. Nenhuma depende do texto do andamento, que o DAM não documenta.
 *
 * - **Guia:** dois passos, como a guia à vista: o botão gera o PDF e vira o link "Abrir guia
 *   (PDF)". Abrir a aba depois do `await` esbarra no bloqueador de pop-up.
 * - **Cancelar:** nunca num toque só. O legado cancelava direto; aqui o botão abre uma
 *   confirmação, porque o cancelamento não se desfaz e um toque errado no celular é fácil.
 *   Com sucesso, a action revalida a tela e o card volta sem o botão.
 */
export function RequerimentoAcoes({
  protocolo,
  protocoloFormatado,
  temGuia,
  podeCancelar,
}: RequerimentoAcoesProps) {
  const [gerandoGuia, startGuia] = useTransition()
  const [cancelando, startCancelamento] = useTransition()
  const [urlGuia, setUrlGuia] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)

  if (!temGuia && !podeCancelar) return null

  function gerarGuia() {
    startGuia(async () => {
      const resultado = await emitirGuiaParcelamento(protocolo)

      if (!resultado.success) {
        toast.error(resultado.error)
        return
      }

      // A action já filtra o host; repetir aqui garante que nada de fora chega ao `href`.
      const urlPdf = urlPdfDaPrefeitura(resultado.data.urlPdf)
      if (!urlPdf) {
        toast.error(ERRO_LINK_GUIA)
        return
      }

      setUrlGuia(urlPdf)
    })
  }

  function confirmarCancelamento() {
    startCancelamento(async () => {
      const resultado = await cancelarRequerimento(protocolo)

      if (!resultado.success) {
        toast.error(resultado.error)
        return
      }

      // Sem `router.refresh()`: o `revalidatePath` da action já devolve a tela atualizada.
      setConfirmando(false)
      toast.success('Requerimento cancelado.')
    })
  }

  return (
    <div className="flex flex-col gap-2 pt-3">
      {temGuia &&
        (urlGuia ? (
          <CustomButton asChild variant="primary" size="lg" fullWidth>
            <a href={urlGuia} target="_blank" rel="noopener noreferrer">
              Abrir guia (PDF)
            </a>
          </CustomButton>
        ) : (
          <CustomButton
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            loading={gerandoGuia}
            onClick={gerarGuia}
          >
            Emitir guia de parcelamento
          </CustomButton>
        ))}

      {podeCancelar && (
        <CustomButton
          type="button"
          variant="secondary"
          size="lg"
          fullWidth
          onClick={() => setConfirmando(true)}
        >
          Cancelar requerimento
        </CustomButton>
      )}

      <BottomSheet
        open={confirmando}
        onOpenChange={aberto => {
          // Enquanto o cancelamento está em curso, o sheet não fecha: o resultado tem de
          // chegar ao cidadão.
          if (!cancelando) setConfirmando(aberto)
        }}
        title="Confirmação de cancelamento do requerimento"
      >
        <div className="flex flex-col gap-6 px-2 pt-6">
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-medium leading-6 text-popover-foreground">
              Você tem certeza que gostaria de cancelar o requerimento{' '}
              {protocoloFormatado}?
            </h2>

            <p className="text-sm font-normal leading-5 text-foreground-light">
              O cancelamento não poderá ser desfeito. Para parcelar essas
              dívidas depois, será preciso fazer um novo requerimento.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <CustomButton
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              loading={cancelando}
              onClick={confirmarCancelamento}
            >
              Cancelar requerimento
            </CustomButton>

            <CustomButton
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              disabled={cancelando}
              onClick={() => setConfirmando(false)}
            >
              Voltar
            </CustomButton>
          </div>
        </div>
      </BottomSheet>
    </div>
  )
}
