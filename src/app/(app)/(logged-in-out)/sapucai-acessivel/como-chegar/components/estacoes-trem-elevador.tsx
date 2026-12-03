import {
  ESTACOES_TREM_COM_ELEVADOR,
  FONTE_ESTACOES_TREM_HREF,
  SAPUCAI_ESTACOES_TREM,
} from '@/constants/sapucai-como-chegar'

const TITULO_ID = 'sapucai-como-chegar-trem-estacoes'

/**
 * Seção "Estações de trem com elevador" da aba Trem (Figma 167:2460,
 * PREF-823): título e texto de apoio, as 13 estações com elevador informado
 * num único card (#f1f1f4, padding 8px 16px, raio 16px) com divisores de 1px
 * (#d4d4d8) entre as linhas, e a nota da fonte com o link para o site dos
 * Trens RJ. Cada linha tem a marca ✓ (decorativa: o nome é o conteúdo) e o
 * nome da estação, que quebra em vez de ser cortado. Informativa: sem toque,
 * sem seletor de estação e sem cards de recursos.
 */
export function EstacoesTremElevador() {
  const { titulo, apoio, nota } = SAPUCAI_ESTACOES_TREM

  return (
    <section aria-labelledby={TITULO_ID} className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h3
          id={TITULO_ID}
          className="text-base leading-6 font-medium text-foreground"
        >
          {titulo}
        </h3>
        <p className="text-sm leading-5 text-foreground-light">{apoio}</p>
      </div>
      <ul
        aria-labelledby={TITULO_ID}
        className="flex flex-col rounded-2xl bg-card px-4 py-2"
      >
        {ESTACOES_TREM_COM_ELEVADOR.map(estacao => (
          <li
            key={estacao}
            className="flex items-center gap-3 border-t border-terciary py-2.5 first:border-t-0"
          >
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sapucai-tem text-[13px] leading-6 text-sapucai-claro"
            >
              ✓
            </span>
            <span className="min-w-0 break-words text-sm leading-5 text-foreground">
              {estacao}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] leading-4.5 text-foreground-light">
        {nota.texto}{' '}
        <a
          href={FONTE_ESTACOES_TREM_HREF}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {nota.link} <span className="sr-only">{nota.rotuloNovaAba}</span>
        </a>
        .
      </p>
    </section>
  )
}
