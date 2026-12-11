'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useId, useState } from 'react'
import { DebitoCard } from '@/app/components/divida-ativa/debito-card'
import { Checkbox } from '@/components/ui/checkbox'
import { CustomButton } from '@/components/ui/custom/custom-button'
import type { DebitoDividaAtiva } from '@/types/divida-ativa'

/** Onde a seleção viaja na URL, aqui e na tela seguinte. */
const PARAM_CDAS = 'cdas'

/**
 * `pj=1` quando alguma CDA escolhida é de pessoa jurídica. Só orienta a tela de documentos a
 * pedir CNPJ e contrato social de antemão — quem decide é a API, que reconsulta as CDAs no
 * envio. Editar a URL não burla nada; no máximo esconde campos que a API vai cobrar.
 */
const PARAM_PJ = 'pj'

interface DebitosSelecaoProps {
  cdas: DebitoDividaAtiva[]
}

/**
 * Seleção das CDAs que entram no parcelamento.
 *
 * **Só por CDA** (decisão D5): `ParcelamentoSimularRequest` recebe uma lista de `cdas` e
 * nada mais, então não há o que selecionar em separado para principal e honorários — eles
 * andam juntos na certidão, mesmo sendo exibidos apartados.
 *
 * ### Por que a seleção não vai para a URL a cada clique
 *
 * A convenção do projeto manda estado de UI compartilhável para query params, e ela vale
 * aqui — mas com uma ressalva que o custo desta tela impõe. A consulta que a alimenta
 * atravessa o ePortal e leva ~16 s; no App Router não há navegação rasa, então um
 * `router.replace` por checkbox marcado refaria a chamada inteira e o cidadão veria a lista
 * sumir no meio da escolha.
 *
 * O meio-termo: a seleção é **lida** da URL na montagem e **escrita** nela no "Continuar".
 * Quem volta da simulação reencontra o que marcou, o endereço continua compartilhável, e
 * nenhum clique custa 16 s.
 *
 * ### Selecionar todos
 *
 * Acima da lista, um checkbox "Selecionar todos" — o mesmo `Checkbox` dos cards, alinhado à
 * coluna deles — marca de uma vez **só as CDAs parceláveis**: a indisponível tem o checkbox
 * desativado no card e não entra por aqui também. Ele fica marcado quando todas as
 * parceláveis estão marcadas (inclusive à mão), e desmarcá-lo limpa a seleção. Só aparece
 * com duas ou mais parceláveis: com uma, o próprio checkbox do card já faz isso.
 */
export function DebitosSelecao({ cdas }: DebitosSelecaoProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const idSelecionarTodos = useId()

  const [selecionadas, setSelecionadas] = useState<Set<string>>(() => {
    const daUrl = searchParams.get(PARAM_CDAS)?.split(',').filter(Boolean) ?? []

    // Só o que existe nesta lista: uma CDA herdada de um link velho, que a consulta atual
    // não devolveu, viraria seleção fantasma — marcada em nenhum card e mandada à simulação.
    const existentes = new Set(
      cdas.filter(cda => cda.parcelavel).map(cda => cda.numeroCda)
    )

    return new Set(daUrl.filter(numero => existentes.has(numero)))
  })

  const parcelaveis = cdas
    .filter(cda => cda.parcelavel)
    .map(cda => cda.numeroCda)
  const todasSelecionadas =
    parcelaveis.length > 0 &&
    parcelaveis.every(numero => selecionadas.has(numero))

  function alternarTodas() {
    setSelecionadas(todasSelecionadas ? new Set() : new Set(parcelaveis))
  }

  function alternar(numeroCda: string) {
    setSelecionadas(atual => {
      const proxima = new Set(atual)

      if (proxima.has(numeroCda)) {
        proxima.delete(numeroCda)
      } else {
        proxima.add(numeroCda)
      }

      return proxima
    })
  }

  function continuar() {
    // A ordem vem da lista, não da ordem dos cliques: a URL de duas seleções iguais tem de
    // ser a mesma string, senão dois cidadãos com a mesma escolha geram endereços diferentes.
    const escolhidas = cdas
      .filter(cda => selecionadas.has(cda.numeroCda))
      .map(cda => cda.numeroCda)

    // O critério da consulta (`inscricao`, `cda` ou `execucaoFiscal`) segue junto: a tela de
    // revisão precisa dele para repetir a consulta e chegar ao mesmo conjunto de CDAs.
    const destino = new URLSearchParams(searchParams)
    destino.set(PARAM_CDAS, escolhidas.join(','))
    if (
      cdas.some(
        cda => selecionadas.has(cda.numeroCda) && cda.devedorPessoaJuridica
      )
    ) {
      destino.set(PARAM_PJ, '1')
    } else {
      destino.delete(PARAM_PJ)
    }

    // Próxima etapa: revisão das informações de pagamento, antes da simulação (data +
    // parcelas). "Continuar" aqui não simula nada ainda — só confirma a seleção.
    router.push(`/divida-ativa/parcelamento/revisao?${destino}`)
  }

  return (
    <div className="flex flex-1 flex-col px-4">
      <h1 className="pt-2 pb-6 text-3xl font-medium leading-9 text-foreground">
        Selecione os débitos que deseja pagar
      </h1>

      {/* `px-4` = padding do card: o checkbox fica na mesma coluna dos checkboxes dos cards. */}
      {parcelaveis.length > 1 && (
        <label
          htmlFor={idSelecionarTodos}
          className="flex cursor-pointer items-center justify-end gap-4 px-4 pb-3"
        >
          <span className="text-sm font-medium leading-5 text-foreground">
            Selecionar todos
          </span>
          <Checkbox
            id={idSelecionarTodos}
            checked={todasSelecionadas}
            onCheckedChange={alternarTodas}
          />
        </label>
      )}

      <ul className="flex flex-col gap-2">
        {cdas.map(cda => (
          <li key={cda.numeroCda}>
            <DebitoCard
              debito={cda}
              selecionado={selecionadas.has(cda.numeroCda)}
              onToggle={alternar}
            />
          </li>
        ))}
      </ul>

      {/* `mt-auto` sozinho zera quando a lista passa da altura da tela; o `pt-6` garante o
          respiro mínimo entre o último card e o botão. */}
      <div className="mt-auto pt-6">
        <CustomButton
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          disabled={selecionadas.size === 0}
          onClick={continuar}
        >
          Continuar
        </CustomButton>
      </div>
    </div>
  )
}
