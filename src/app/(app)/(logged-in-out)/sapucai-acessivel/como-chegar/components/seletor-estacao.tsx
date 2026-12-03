'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { type KeyboardEvent, useRef, useState } from 'react'
import { CheckIcon, ChevronDownIcon, XIcon } from '@/assets/icons'
import { SearchIcon20 } from '@/assets/icons/search-icon'
import {
  type EstacaoMetro,
  filtrarEstacoesMetro,
  SAPUCAI_ESTACOES_METRO,
} from '@/constants/sapucai-como-chegar'
import { cn } from '@/lib/utils'

const CLASSE_FOCO =
  'outline-none focus-visible:ring-2 focus-visible:ring-sapucai-foco'

interface SeletorEstacaoProps {
  rotulo: string
  estacoes: readonly EstacaoMetro[]
  valor: string
  onEscolher: (nome: string) => void
}

/**
 * Acima do aviso de cookies (`z-51`), que o diálogo modal deixa sem clique:
 * sem isso, o aviso cobre o fim da lista no celular.
 */
const CAMADA = 'z-60'

/**
 * Seletor de estação no padrão de campo do PrefRio (DEV-957, documento de
 * homologação de "Como chegar", item 3). O campo fechado é um botão de 64px
 * com o rótulo acima; ele abre uma folha de baixo no celular e uma janela
 * centralizada de 480px a partir de 768px, com busca sem acento e caixa e a
 * lista das estações (linhas de 56px, a escolhida com fundo e ✓). Abrir leva
 * o foco à busca e centraliza a estação atual; ↑/↓ percorrem a lista; tocar
 * numa estação escolhe e fecha; X, fundo ou Esc fecham sem trocar; ao fechar,
 * o foco volta ao campo. O Radix Dialog dá o `role="dialog"`, a prisão de
 * foco e deixa o resto da página inerte (`aria-hidden` e sem clique fora).
 */
export function SeletorEstacao({
  rotulo,
  estacoes,
  valor,
  onEscolher,
}: SeletorEstacaoProps) {
  const { titulo, rotuloFechar, rotuloBusca, semResultado } =
    SAPUCAI_ESTACOES_METRO.folha
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const buscaRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)

  const visiveis = filtrarEstacoesMetro(estacoes, busca)
  const semEstacoes = visiveis.length === 0

  function mudarAbertura(abrir: boolean) {
    if (abrir) setBusca('')
    setAberto(abrir)
  }

  function escolher(nome: string) {
    onEscolher(nome)
    setAberto(false)
  }

  function centralizarEscolhida() {
    const lista = listaRef.current
    const escolhida = lista?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!lista || !escolhida) return
    lista.scrollTop =
      escolhida.offsetTop - (lista.clientHeight - escolhida.offsetHeight) / 2
  }

  function percorrerLista(evento: KeyboardEvent<HTMLDivElement>) {
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return
    const botoes = Array.from(
      listaRef.current?.querySelectorAll<HTMLButtonElement>(
        'button[data-estacao]'
      ) ?? []
    )
    if (botoes.length === 0) return
    const foco = document.activeElement
    const atual = foco instanceof HTMLButtonElement ? botoes.indexOf(foco) : -1

    if (atual === -1) {
      if (evento.key !== 'ArrowDown') return
      evento.preventDefault()
      const escolhida = botoes.find(
        botao => botao.getAttribute('aria-pressed') === 'true'
      )
      ;(escolhida ?? botoes[0]).focus()
      return
    }

    evento.preventDefault()
    if (evento.key === 'ArrowDown') {
      botoes[Math.min(atual + 1, botoes.length - 1)].focus()
    } else if (atual === 0) {
      buscaRef.current?.focus()
    } else {
      botoes[atual - 1].focus()
    }
  }

  return (
    <Dialog.Root open={aberto} onOpenChange={mudarAbertura}>
      <div className="flex flex-col gap-1">
        <span
          aria-hidden="true"
          className="text-sm leading-5 font-medium text-sapucai-titulo"
        >
          {rotulo}
        </span>
        <Dialog.Trigger asChild>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`${rotulo}, ${valor}`}
            className={cn(
              'flex h-16 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-[1.5px] border-sapucai-campo-borda bg-sapucai-campo pr-4 pl-5 text-left text-base leading-6 text-sapucai-texto',
              CLASSE_FOCO,
              'focus-visible:ring-offset-2 focus-visible:ring-offset-background'
            )}
          >
            <span className="truncate">{valor}</span>
            <ChevronDownIcon
              aria-hidden="true"
              focusable="false"
              className="size-6 shrink-0 text-sapucai-texto"
            />
          </button>
        </Dialog.Trigger>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay
          data-slot="seletor-estacao-fundo"
          className={cn(
            'fixed inset-0 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none',
            CAMADA
          )}
        />
        <Dialog.Content
          aria-modal="true"
          aria-describedby={undefined}
          onOpenAutoFocus={evento => {
            evento.preventDefault()
            buscaRef.current?.focus({ preventScroll: true })
            centralizarEscolhida()
          }}
          onKeyDown={percorrerLista}
          className={cn(
            'fixed inset-x-0 bottom-0 flex h-[85dvh] flex-col rounded-t-3xl bg-background pb-[env(safe-area-inset-bottom)] text-foreground shadow-lg outline-none',
            'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:h-140 md:max-h-[calc(100dvh-2rem)] md:w-120 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl md:pb-0',
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom md:data-[state=open]:fade-in-0 md:data-[state=open]:slide-in-from-bottom-0 motion-reduce:animate-none',
            CAMADA
          )}
        >
          <div
            aria-hidden="true"
            data-slot="seletor-estacao-alca"
            className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-popover-line md:hidden"
          />
          <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-4 md:pt-4">
            <Dialog.Title className="text-lg leading-6 font-medium text-foreground">
              {titulo}
            </Dialog.Title>
            <Dialog.Close
              aria-label={rotuloFechar}
              className={cn(
                'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground',
                CLASSE_FOCO
              )}
            >
              <XIcon aria-hidden="true" focusable="false" className="size-6" />
            </Dialog.Close>
          </div>
          <div className="relative shrink-0 px-4 pb-3">
            <SearchIcon20
              aria-hidden="true"
              focusable="false"
              className="pointer-events-none absolute top-3.5 left-8 size-5 text-foreground-light"
            />
            <input
              ref={buscaRef}
              type="search"
              value={busca}
              onChange={evento => setBusca(evento.target.value)}
              aria-label={rotuloBusca}
              placeholder={rotuloBusca}
              autoComplete="off"
              enterKeyHint="search"
              className={cn(
                'h-12 w-full appearance-none rounded-xl border-[1.5px] border-sapucai-campo-borda bg-sapucai-campo pr-4 pl-11 text-base leading-6 text-sapucai-texto placeholder:text-foreground-light [&::-webkit-search-cancel-button]:appearance-none',
                CLASSE_FOCO
              )}
            />
          </div>
          <div
            ref={listaRef}
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border"
          >
            <ul>
              {visiveis.map(estacao => {
                const escolhida = estacao.nome === valor
                return (
                  <li
                    key={estacao.nome}
                    className="border-b border-border last:border-b-0"
                  >
                    <button
                      type="button"
                      data-estacao={estacao.nome}
                      aria-pressed={escolhida}
                      onClick={() => escolher(estacao.nome)}
                      className={cn(
                        'flex h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 text-left text-base leading-6 text-foreground aria-pressed:bg-sapucai-escolhida aria-pressed:text-sapucai-texto',
                        CLASSE_FOCO,
                        'focus-visible:ring-inset'
                      )}
                    >
                      <span className="truncate">{estacao.nome}</span>
                      {escolhida && (
                        <CheckIcon
                          aria-hidden="true"
                          focusable="false"
                          className="size-5 shrink-0 text-sapucai-titulo"
                        />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
            <p
              role="status"
              className={
                semEstacoes
                  ? 'px-4 py-6 text-base leading-6 text-foreground-light'
                  : 'sr-only'
              }
            >
              {semEstacoes ? semResultado : ''}
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
