import Image from 'next/image'
import {
  type BarreirasCaminhoSetor,
  rotuloListaBarreiras,
  SAPUCAI_BARREIRAS_METRO,
} from '@/constants/sapucai-barreiras-metro'

interface BarreirasCaminhoProps {
  /** Usado para o id do título; um bloco por card de setor. */
  id: string
  barreiras: BarreirasCaminhoSetor
}

/**
 * Bloco "Barreiras identificadas no caminho" do card de setor (Figma 235:23,
 * 237:2 e 237:43; DEV-969), o mesmo nos lados par e ímpar: título 13/500,
 * apoio 13/400, o mapa com os pinos numerados e a lista das barreiras, 8px
 * entre eles. O mapa é informativo: sem link e sem "Ampliar mapa", na largura
 * do bloco e na proporção do arquivo, com fundo cinza enquanto carrega. A
 * lista, numa caixa branca, tem uma linha por barreira com o selo numerado
 * (24px, o mesmo número do pino), o título e o detalhe, e um separador de 1px
 * entre as linhas.
 */
export function BarreirasCaminho({ id, barreiras }: BarreirasCaminhoProps) {
  const tituloId = `sapucai-barreiras-${id}`
  const { mapa, itens } = barreiras

  return (
    <section
      aria-labelledby={tituloId}
      className="flex flex-col gap-2"
      data-barreiras-caminho
    >
      <div className="flex flex-col text-[13px] leading-4.5">
        <h5 id={tituloId} className="font-medium text-sapucai-texto">
          {SAPUCAI_BARREIRAS_METRO.titulo}
        </h5>
        <p className="text-sapucai-apoio">{barreiras.apoio}</p>
      </div>
      <div className="w-full bg-sapucai-mapa">
        <Image
          src={mapa.src}
          alt={barreiras.alt}
          width={mapa.largura}
          height={mapa.altura}
          sizes="(min-width: 1200px) 504px, (min-width: 768px) 60vw, 100vw"
          className="block h-auto w-full"
        />
      </div>
      <ul
        // biome-ignore lint/a11y/noRedundantRoles: com list-style none (preflight do Tailwind), o Safari/VoiceOver tira a semântica de lista do <ul>; o role explícito a devolve (critério da DEV-969)
        role="list"
        aria-label={rotuloListaBarreiras(itens.length)}
        className="flex flex-col rounded-xl bg-white px-3.5 py-1"
      >
        {itens.map((barreira, indice) => (
          <li
            key={barreira.titulo + barreira.detalhe}
            // biome-ignore lint/a11y/noRedundantRoles: mesmo motivo do role="list" acima
            role="listitem"
            className="flex gap-3 border-sapucai-titulo/15 py-3 not-first:border-t"
          >
            <span
              data-selo-barreira
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sapucai-barreira text-[13px] leading-4 font-bold text-white"
            >
              {indice + 1}
            </span>
            <span className="flex flex-col">
              <span className="text-sm leading-5 font-medium text-sapucai-texto">
                {barreira.titulo}
              </span>
              <span className="text-[13px] leading-4.5 text-sapucai-apoio">
                {barreira.detalhe}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
