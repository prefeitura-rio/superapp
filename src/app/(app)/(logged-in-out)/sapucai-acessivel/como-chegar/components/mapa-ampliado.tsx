'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { LocateFixed, Minus } from 'lucide-react'
import Image from 'next/image'
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { PlusIcon } from '@/assets/icons/plus-icon'
import { XIcon } from '@/assets/icons/x-icon'
import {
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  type RotaSetorMetro,
  SAPUCAI_COMO_CHEGAR_METRO,
  ZOOM_MAPA_AMPLIADO,
} from '@/constants/sapucai-como-chegar'
import { cn } from '@/lib/utils'
import { ItensLegendaMapa } from './itens-legenda-mapa'
import {
  aplicarZoom,
  arrastarVista,
  enquadramentoMapa,
  limitarVista,
  type TamanhoMapa,
  tamanhoBaseMapa,
  type VistaMapa,
  vistaPelaTecla,
} from './vista-mapa'

/** A partir desta largura, o ampliado abre em janela, com a imagem do desktop. */
const MEDIA_DESKTOP = '(min-width: 768px)'

/**
 * Acima do aviso de cookies (`z-51`), como o seletor de estação: sem isso, o
 * aviso cobre os controles e o botão "Legenda" até a pessoa responder a ele.
 */
const CAMADA = 'z-60'

const CLASSE_CONTROLE =
  'flex size-12 items-center justify-center rounded-full bg-white text-sapucai-titulo shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sapucai-foco disabled:text-sapucai-nao-tem'

const CLASSE_FECHAR =
  'flex size-11 shrink-0 items-center justify-center rounded-full bg-sapucai-mapa text-sapucai-titulo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sapucai-foco'

interface MapaAmpliadoProps {
  rota: RotaSetorMetro
  aberto: boolean
  onAbertoChange: (aberto: boolean) => void
  /** Volta o foco a quem abriu o mapa (o mapa ou o botão "Ampliar mapa"). */
  onFechado?: () => void
}

/**
 * Mapa ampliado da rota de um lado (Handoff 6, Figma 206:166, 206:187, 237:325
 * e 237:338): o mesmo componente no ímpar e no par, que muda título,
 * subtítulo, imagem e legenda pela `rota`.
 *
 * Abaixo de 768px ocupa a tela toda: cabeçalho de 56px (título, subtítulo e X
 * de 44px), o mapa arrastável na largura da tela e, por cima dele, os botões
 * +, − e centralizar (48px) e "Legenda", que abre a folha inferior com os três
 * itens. A partir de 768px abre numa janela de 1136×740 sobre o fundo
 * #0c1a2c: cabeçalho de 72px, o mapa de 840×644 (cantos de 20px) e o painel
 * da legenda, de 224px, à direita, com 24px entre eles e nas bordas.
 *
 * Arrastar move o mapa sem tirá-lo da área; + aproxima 1,6× (até 5×), −
 * afasta (até 1×) e centralizar volta ao enquadramento da rota. Pelo teclado,
 * a área do mapa recebe o foco: as setas o movem e + e − aproximam e afastam
 * (DEV-967). Fechado, o
 * conteúdo sai da página: ao reabrir, o mapa volta ao enquadramento.
 */
export function MapaAmpliado({
  rota,
  aberto,
  onAbertoChange,
  onFechado,
}: MapaAmpliadoProps) {
  return (
    <DialogPrimitive.Root open={aberto} onOpenChange={onAbertoChange}>
      <DialogPortal>
        <DialogOverlay className={cn('bg-sapucai-janela', CAMADA)} />
        <DialogPrimitive.Content
          onCloseAutoFocus={evento => {
            if (!onFechado) return
            evento.preventDefault()
            onFechado()
          }}
          className={cn(
            'fixed inset-0 flex flex-col overflow-hidden bg-white text-sapucai-texto outline-none md:inset-auto md:top-1/2 md:left-1/2 md:h-185 md:max-h-[calc(100dvh-2rem)] md:w-284 md:max-w-[calc(100vw-2rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl',
            CAMADA
          )}
        >
          <ConteudoMapaAmpliado rota={rota} />
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  )
}

function ConteudoMapaAmpliado({ rota }: { rota: RotaSetorMetro }) {
  const textos = SAPUCAI_COMO_CHEGAR_METRO.mapaAmpliado
  const desktop = useMediaQuery(MEDIA_DESKTOP)
  const imagem = desktop ? rota.ampliado.mapaDesktop : rota.ampliado.mapaMobile
  const [legendaAberta, setLegendaAberta] = useState(false)
  const folhaId = useId()
  const botaoLegendaRef = useRef<HTMLButtonElement>(null)

  const fecharLegenda = useCallback(() => {
    setLegendaAberta(false)
    botaoLegendaRef.current?.focus()
  }, [])

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-3 pr-2 pl-4 md:h-18 md:pr-4 md:pl-6">
        <div className="flex min-w-0 flex-1 flex-col">
          <DialogTitle className="text-base leading-5.5 font-bold text-sapucai-titulo">
            {rota.ampliado.titulo}
          </DialogTitle>
          <DialogDescription className="truncate text-xs leading-4 text-sapucai-texto">
            {rota.ampliado.subtitulo}
          </DialogDescription>
        </div>
        <DialogPrimitive.Close
          aria-label={textos.fechar}
          className={CLASSE_FECHAR}
        >
          <XIcon aria-hidden="true" className="size-6" />
        </DialogPrimitive.Close>
      </header>
      <div className="flex min-h-0 flex-1 md:gap-6 md:px-6 md:pb-6">
        <AreaMapa key={imagem.src} alt={rota.alt} imagem={imagem}>
          <button
            ref={botaoLegendaRef}
            type="button"
            aria-expanded={legendaAberta}
            // A folha só existe aberta: o botão só aponta para ela nessa hora.
            aria-controls={legendaAberta ? folhaId : undefined}
            onClick={() => setLegendaAberta(aberta => !aberta)}
            className="absolute bottom-4 left-4 inline-flex h-12 items-center rounded-full bg-sapucai-titulo px-5 text-sm font-medium text-sapucai-claro shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sapucai-foco md:hidden"
          >
            {textos.legenda}
          </button>
        </AreaMapa>
        <aside
          aria-labelledby={`${folhaId}-painel`}
          className="hidden w-56 shrink-0 flex-col gap-2 md:flex"
        >
          <h3
            id={`${folhaId}-painel`}
            className="text-[13px] leading-4.5 font-bold text-sapucai-titulo"
          >
            {textos.legenda}
          </h3>
          <ul
            aria-label={SAPUCAI_COMO_CHEGAR_METRO.rotuloLegenda}
            className="flex flex-col gap-2.5 rounded-xl bg-white py-3 text-[13px] leading-4.5 text-sapucai-texto"
          >
            <ItensLegendaMapa legenda={rota.legenda} />
          </ul>
        </aside>
      </div>
      {legendaAberta && (
        <section
          id={folhaId}
          aria-labelledby={`${folhaId}-titulo`}
          className="absolute inset-x-0 bottom-0 flex flex-col gap-2 rounded-t-2xl bg-white px-4 pt-3 pb-5 shadow-[0_-2px_12px_rgba(0,0,0,0.18)] md:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <h3
              id={`${folhaId}-titulo`}
              className="text-[13px] leading-4.5 font-bold text-sapucai-titulo"
            >
              {textos.legenda}
            </h3>
            <button
              type="button"
              aria-label={textos.fecharLegenda}
              onClick={fecharLegenda}
              className={CLASSE_FECHAR}
            >
              <XIcon aria-hidden="true" className="size-5" />
            </button>
          </div>
          <ul
            aria-label={SAPUCAI_COMO_CHEGAR_METRO.rotuloLegenda}
            className="flex flex-col gap-2.5 rounded-xl bg-sapucai-mapa px-3.5 py-3 text-[13px] leading-4.5 text-sapucai-texto"
          >
            <ItensLegendaMapa legenda={rota.legenda} />
          </ul>
        </section>
      )}
    </>
  )
}

interface AreaMapaProps {
  alt: string
  imagem: TamanhoMapa & { src: string }
  children: ReactNode
}

/** Vista que a pessoa escolheu, com o tamanho da área em que ela valia. */
interface VistaSalva {
  vista: VistaMapa
  area: TamanhoMapa
}

/**
 * Área do mapa: a imagem na largura da área (escala 1×), arrastável com o
 * dedo ou o mouse, e os botões +, − e centralizar no canto inferior direito.
 */
function AreaMapa({ alt, imagem, children }: AreaMapaProps) {
  const textos = SAPUCAI_COMO_CHEGAR_METRO.mapaAmpliado
  const areaRef = useRef<HTMLDivElement>(null)
  const area = useTamanhoElemento(areaRef)
  const instrucaoId = useId()
  const base = tamanhoBaseMapa(area, imagem)
  const [vistaSalva, setVistaSalva] = useState<VistaSalva | null>(null)
  const arrasto = useRef<{
    id: number
    x: number
    y: number
    vista: VistaMapa
  } | null>(null)

  // Sem vista salva (ao abrir, ao centralizar ou quando a área muda de
  // tamanho, como ao girar o celular), o mapa fica no enquadramento da rota.
  const vista =
    vistaSalva &&
    vistaSalva.area.largura === area.largura &&
    vistaSalva.area.altura === area.altura
      ? vistaSalva.vista
      : enquadramentoMapa(area, base)

  function setVista(nova: VistaMapa | null) {
    setVistaSalva(nova ? { vista: limitarVista(nova, area, base), area } : null)
  }

  function aoPressionar(evento: PointerEvent<HTMLDivElement>) {
    if (evento.button !== 0) return
    arrasto.current = {
      id: evento.pointerId,
      x: evento.clientX,
      y: evento.clientY,
      vista,
    }
    evento.currentTarget.setPointerCapture?.(evento.pointerId)
  }

  function aoMover(evento: PointerEvent<HTMLDivElement>) {
    const inicio = arrasto.current
    if (!inicio || inicio.id !== evento.pointerId) return
    setVista(
      arrastarVista(
        inicio.vista,
        evento.clientX - inicio.x,
        evento.clientY - inicio.y,
        area,
        base
      )
    )
  }

  function aoSoltar(evento: PointerEvent<HTMLDivElement>) {
    if (arrasto.current?.id !== evento.pointerId) return
    arrasto.current = null
    evento.currentTarget.releasePointerCapture?.(evento.pointerId)
  }

  function aoTeclar(evento: KeyboardEvent<HTMLDivElement>) {
    if (evento.altKey || evento.ctrlKey || evento.metaKey) return
    const nova = vistaPelaTecla(evento.key, vista, area, base)
    if (!nova) return
    evento.preventDefault()
    setVista(nova)
  }

  return (
    <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-sapucai-mapa md:rounded-[20px]">
      <p id={instrucaoId} className="sr-only">
        {textos.instrucaoTeclado}
      </p>
      <div
        ref={areaRef}
        data-area-mapa
        role="region"
        aria-label={textos.rotuloArea}
        aria-describedby={instrucaoId}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a área precisa do foco para o mapa se mover pelas setas, a alternativa ao arrasto (DEV-967)
        tabIndex={0}
        onKeyDown={aoTeclar}
        onPointerDown={aoPressionar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        className="absolute inset-0 cursor-grab touch-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sapucai-foco active:cursor-grabbing md:rounded-[20px]"
      >
        <Image
          src={imagem.src}
          alt={alt}
          width={imagem.largura}
          height={imagem.altura}
          // O PNG @2x tem o dobro da largura de exibição: nítido até 2× de zoom.
          sizes={`${imagem.largura}px`}
          draggable={false}
          data-escala={vista.escala}
          // Posição e escala mudam a cada arrasto: só um estilo dinâmico cobre.
          style={{
            width: base.largura,
            height: base.altura,
            transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.escala})`,
          }}
          className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left"
        />
      </div>
      <div
        role="group"
        aria-label={textos.rotuloControles}
        className="absolute right-4 bottom-4 flex flex-col gap-2"
      >
        <button
          type="button"
          aria-label={textos.aproximar}
          disabled={vista.escala >= ZOOM_MAPA_AMPLIADO.maximo}
          onClick={() => setVista(aplicarZoom(vista, 1, area, base))}
          className={CLASSE_CONTROLE}
        >
          <PlusIcon aria-hidden="true" className="size-6" />
        </button>
        <button
          type="button"
          aria-label={textos.afastar}
          disabled={vista.escala <= ZOOM_MAPA_AMPLIADO.minimo}
          onClick={() => setVista(aplicarZoom(vista, -1, area, base))}
          className={CLASSE_CONTROLE}
        >
          <Minus aria-hidden="true" className="size-6" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          aria-label={textos.centralizar}
          onClick={() => setVista(null)}
          className={CLASSE_CONTROLE}
        >
          <LocateFixed
            aria-hidden="true"
            className="size-6"
            strokeWidth={1.5}
          />
        </button>
      </div>
      {children}
    </div>
  )
}

/** Largura e altura atuais do elemento, atualizadas quando ele muda. */
function useTamanhoElemento(ref: RefObject<HTMLElement | null>): TamanhoMapa {
  const [tamanho, setTamanho] = useState<TamanhoMapa>({ largura: 0, altura: 0 })

  useEffect(() => {
    const elemento = ref.current
    if (!elemento) return
    const medir = () =>
      setTamanho(anterior =>
        anterior.largura === elemento.clientWidth &&
        anterior.altura === elemento.clientHeight
          ? anterior
          : { largura: elemento.clientWidth, altura: elemento.clientHeight }
      )
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [ref])

  return tamanho
}

function useMediaQuery(consulta: string): boolean {
  return useSyncExternalStore(
    aoMudar => {
      const lista = window.matchMedia?.(consulta)
      lista?.addEventListener('change', aoMudar)
      return () => lista?.removeEventListener('change', aoMudar)
    },
    () => window.matchMedia?.(consulta).matches ?? false,
    () => false
  )
}
