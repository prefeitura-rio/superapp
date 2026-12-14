import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ConfirmarImovel } from '@/app/components/divida-ativa/confirmar-imovel'
import { SecondaryHeader } from '@/app/components/secondary-header'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { getDalDividaAtivaCadastroFazenda } from '@/lib/dal'
import {
  completarInscricaoImobiliaria,
  isInscricaoImobiliariaValida,
} from '@/lib/divida-ativa-utils'
import { getUserInfoFromToken } from '@/lib/user-info'

/**
 * Segundo passo do cadastro: consulta a inscrição no sistema fiscal e mostra o que veio para
 * o cidadão conferir. **Ainda não grava** — quem grava é o "Continuar" do passo seguinte (o
 * nome do imóvel). No portal legado a consulta já cadastrava; a separação é deliberada
 * (premissa P20).
 *
 * A consulta é `GET /imoveis/{inscricao}/cadastro`, que lê o `WSFazenda_Iptu` sem tocar no
 * banco local. Até 31/08/2026 esse endpoint não existia e esta tela caía sempre no estado
 * "não encontrado" para imóvel novo — não confunda a ausência de dado com a tela quebrada
 * de antes.
 *
 * A inscrição vem por query param porque é estado compartilhável de UI, e a consulta acontece
 * aqui no servidor: assim o token não precisa chegar ao browser.
 */
export default async function ConfirmarImovelPage({
  searchParams,
}: {
  searchParams: Promise<{ inscricao?: string }>
}) {
  const { inscricao } = await searchParams

  // Sem um número plausível não há o que confirmar: volta para o campo em vez de consultar.
  if (!inscricao || !isInscricaoImobiliariaValida(inscricao)) {
    redirect('/divida-ativa/imoveis/novo')
  }

  const inscricaoLimpa = completarInscricaoImobiliaria(inscricao)
  const { cpf } = await getUserInfoFromToken()
  const imovel = await getDalDividaAtivaCadastroFazenda(inscricaoLimpa, cpf)

  return (
    <div className="mx-auto flex min-h-lvh max-w-4xl flex-col pt-20 pb-4 text-foreground">
      <SecondaryHeader
        title=""
        className="max-w-4xl"
        route="/divida-ativa/imoveis/novo"
      />

      {imovel ? (
        <ConfirmarImovel
          imovel={imovel}
          continuarHref={`/divida-ativa/imoveis/novo/nome?inscricao=${inscricaoLimpa}`}
        />
      ) : (
        <InscricaoNaoEncontrada />
      )}
    </div>
  )
}

function InscricaoNaoEncontrada() {
  return (
    <div className="flex flex-1 flex-col px-4">
      <h1 className="pt-2 pb-6 text-3xl font-medium leading-9 text-foreground">
        Não encontramos essa inscrição
      </h1>

      <p className="text-sm font-normal leading-5 text-foreground-light">
        Confira o número no canto superior direito do boleto que você recebeu no
        endereço do imóvel e tente de novo.
      </p>

      <div className="mt-auto pt-6">
        <CustomButton asChild variant="primary" size="lg" fullWidth>
          <Link href="/divida-ativa/imoveis/novo">Digitar outro número</Link>
        </CustomButton>
      </div>
    </div>
  )
}
