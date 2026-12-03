import { SAPUCAI_COMO_CHEGAR_CABECALHO } from '@/constants/sapucai-acessivel'

export const COMO_CHEGAR_TITULO_ID = 'sapucai-como-chegar-titulo'

/**
 * Título e texto de apoio da etapa "Como chegar" (20/24 Medium e 14/20, 8px
 * entre eles), iguais nas abas Metrô e Trem (Figma 167:1020 e 167:2618).
 */
export function ComoChegarCabecalho() {
  return (
    <div className="flex flex-col gap-2">
      <h2
        id={COMO_CHEGAR_TITULO_ID}
        className="text-xl leading-6 font-medium text-foreground"
      >
        {SAPUCAI_COMO_CHEGAR_CABECALHO.titulo}
      </h2>
      <p className="text-sm leading-5 text-foreground-light">
        {SAPUCAI_COMO_CHEGAR_CABECALHO.apoio}
      </p>
    </div>
  )
}
