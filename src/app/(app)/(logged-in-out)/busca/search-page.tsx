'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { ExternalLinkDrawer } from '@/app/components/drawer-contents/external-link-drawer'
import HeaderWrapperClient from '@/app/components/header-wrapper-client'
import { OportunidadesSubHeader } from '@/app/components/oportunidades/oportunidades-sub-header'
import { SearchResultSkeleton } from '@/app/components/search-result-skeleton'
import { ChevronRightIcon, XIcon } from '@/assets/icons'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/custom/search-input'
import { ThemeAwareVideo } from '@/components/ui/custom/theme-aware-video'
import {
  type PopularServiceId,
  popularServiceHrefs,
} from '@/constants/most-accessed-services'
import { VIDEO_SOURCES } from '@/constants/videos-sources'
import type { ModelsSearchItem } from '@/http-app-catalogo/models'
import { sendGAEvent } from '@/lib/analytics/send-ga-event'
import type { CatalogSearchContext } from './hooks/use-catalog-search'
import {
  saveCatalogHistory,
  useCatalogSearch,
} from './hooks/use-catalog-search'
import SearchLoading from './loading'
import { fetchCatalogItems } from './utils/fetch-catalog-items'
import {
  handleBackNavigation,
  handleCatalogItemClick as handleItemClick,
} from './utils/navigation-helpers'

const TYPE_BADGE: Record<string, { label: string; className: string }> = {
  service: {
    label: 'Serviço',
    className: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
  },
  course: {
    label: 'Curso',
    className: 'bg-primary/10 text-primary border border-primary/20',
  },
  job: {
    label: 'Trabalho',
    className: 'bg-green-500/10 text-green-500 border border-green-500/20',
  },
  mei_opportunity: {
    label: 'MEI',
    className: 'bg-orange-500/10 text-orange-400 border border-orange-500/20',
  },
}

const STATIC_POPULAR: { id: PopularServiceId; title: string }[] = [
  { id: 'iptu', title: 'IPTU 2026' },
  { id: 'cadrio', title: 'CADRio Agendamento' },
  { id: 'multas', title: 'Consulta de Multas' },
  { id: 'alvara', title: 'Alvará: Consulta prévia de local' },
  { id: 'licenca-sanitaria', title: 'Licença Sanitária de Funcionamento' },
  { id: 'divida-ativa', title: 'Dívida Ativa: Débitos de IPTU' },
]

const DYNAMIC_CONTEXT_TYPE: Record<string, string> = {
  empregos: 'job',
  mei: 'mei_opportunity',
  cursos: 'course',
}

const ROW_FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const SUGGESTION_CONTROL = `flex w-full cursor-pointer items-center justify-between py-4 text-left ${ROW_FOCUS}`

function fetchSuggestions(type: string): Promise<ModelsSearchItem[]> {
  const params = new URLSearchParams({ per_page: '4' })
  params.append('types', type)
  return fetchCatalogItems(params)
}

function SearchFailure({
  message,
  hint,
  onRetry,
  className,
}: {
  message: string
  hint?: string
  onRetry: () => void
  className: string
}) {
  return (
    <div className={`flex flex-col items-center text-center ${className}`}>
      <div role="alert" className="space-y-1">
        <p className="text-lg text-muted-foreground">{message}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      <Button type="button" className="mt-4" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}

function ResultItem({
  item,
  onClick,
}: {
  item: ModelsSearchItem
  onClick: () => void
}) {
  const badge = item.type ? TYPE_BADGE[item.type] : undefined
  const metadataDescription = (
    item.metadata as Record<string, unknown> | undefined
  )?.description as string | undefined
  const description =
    metadataDescription ||
    item.short_desc ||
    (item.tags && item.tags.length > 0 ? item.tags[0] : '')

  return (
    <li>
      <button
        type="button"
        className={`block w-full cursor-pointer rounded-lg bg-card p-4 text-left text-sm text-gray-300 hover:bg-card/70 ${ROW_FOCUS}`}
        onClick={onClick}
      >
        <span className="flex items-center gap-2 flex-wrap">
          <span className="text-card-foreground line-clamp-2 text-sm font-normal leading-5">
            {item.title || '—'}
          </span>
          {badge && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${badge.className}`}
            >
              {badge.label}
            </span>
          )}
        </span>
        {description && (
          <span className="pt-1 line-clamp-2 text-muted-foreground text-xs font-normal leading-4">
            {description}
          </span>
        )}
      </button>
    </li>
  )
}

interface SearchPageProps {
  readonly cartaServicosEnabled: boolean
}

const subscribeToHydration = () => () => undefined

export function SearchPage(props: SearchPageProps) {
  // O HTML de /busca pode ser compartilhado pelo CDN entre valores de tipo.
  // Hidrate o mesmo esqueleto antes de renderizar a busca com a URL do navegador.
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false
  )
  if (isHydrated) return <SearchContent {...props} />

  return (
    <div role="status">
      <span className="sr-only">Carregando busca</span>
      <SearchLoading />
    </div>
  )
}

function SearchContent({ cartaServicosEnabled }: SearchPageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [externalLinkDrawerOpen, setExternalLinkDrawerOpen] = useState(false)
  const [selectedExternalUrl, setSelectedExternalUrl] = useState<string>('')
  const [dynamicSuggestions, setDynamicSuggestions] = useState<
    ModelsSearchItem[]
  >([])
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)
  const [suggestionsError, setSuggestionsError] = useState(false)
  const [suggestionsAttempt, setSuggestionsAttempt] = useState(0)

  const tipoParam = searchParams.get('tipo') as CatalogSearchContext | null
  const context: CatalogSearchContext | null =
    tipoParam && ['servicos', 'empregos', 'cursos', 'mei'].includes(tipoParam)
      ? tipoParam
      : null

  const isDynamicContext = context !== null && context in DYNAMIC_CONTEXT_TYPE

  // Fetch suggestions for dynamic contexts (empregos, mei, cursos).
  // `suggestionsAttempt` refaz a consulta no "Tentar de novo".
  // biome-ignore lint/correctness/useExhaustiveDependencies: suggestionsAttempt só dispara a nova consulta
  useEffect(() => {
    if (!isDynamicContext) {
      setDynamicSuggestions([])
      setSuggestionsError(false)
      return
    }
    const type = DYNAMIC_CONTEXT_TYPE[context!]
    let isStale = false
    setSuggestionsLoading(true)
    setSuggestionsError(false)
    fetchSuggestions(type)
      .then(items => {
        if (!isStale) setDynamicSuggestions(items)
      })
      .catch(error => {
        console.error('Error fetching catalog suggestions:', error)
        if (isStale) return
        setDynamicSuggestions([])
        setSuggestionsError(true)
      })
      .finally(() => {
        if (!isStale) setSuggestionsLoading(false)
      })
    return () => {
      isStale = true
    }
  }, [context, isDynamicContext, suggestionsAttempt])

  const {
    query,
    primaryResults,
    secondaryResults,
    loading,
    isSearching,
    searchError,
    searchHistory,
    setQuery,
    onQueryChange,
    handleSearch,
    clearSearch,
    removeFromHistory,
    searchInputRef,
  } = useCatalogSearch(context)

  const CONTEXT_BACK_ROUTE: Record<CatalogSearchContext, string> = {
    servicos: '/servicos',
    empregos: '/servicos/trabalho',
    cursos: '/servicos/cursos',
    mei: '/servicos/mei',
  }

  const handleBack = () => {
    if (context) {
      router.push(CONTEXT_BACK_ROUTE[context])
    } else {
      handleBackNavigation(router)
    }
  }

  const handleResultClick = (item: ModelsSearchItem) => {
    handleItemClick(
      item,
      query,
      router,
      (url: string) => {
        setSelectedExternalUrl(url)
        setExternalLinkDrawerOpen(true)
      },
      { cartaServicosEnabled }
    )
  }

  const isLoading = loading || isSearching
  const hasQuery = query.trim().length > 2
  const hasPrimary = primaryResults.length > 0
  const hasSecondary = secondaryResults.length > 0

  const showStaticPopular = context === 'servicos' || context === null
  const popularHrefs = popularServiceHrefs(cartaServicosEnabled)

  const logoHref =
    context === 'empregos' ? '/servicos/trabalho' : '/servicos/cursos'
  const searchUrl =
    context === 'empregos' ? '/busca?tipo=empregos' : '/busca?tipo=cursos'

  return (
    <div>
      {context === 'empregos' || context === 'cursos' ? (
        <OportunidadesSubHeader
          logoHref={logoHref}
          showSearchIcon
          searchUrl={searchUrl}
        />
      ) : (
        <HeaderWrapperClient />
      )}
      <main>
        <h1 className="sr-only">Busca</h1>
        <div className="max-w-4xl px-4 mx-auto pt-6 flex flex-col pb-4">
          <form
            role="search"
            onSubmit={event => {
              event.preventDefault()
              void handleSearch(query)
            }}
          >
            <SearchInput
              ref={searchInputRef}
              aria-label="Buscar no catálogo"
              enterKeyHint="search"
              searchButtonType="submit"
              placeholder="Do que você precisa?"
              value={query}
              onChange={e => onQueryChange(e.target.value)}
              onBack={handleBack}
              onClear={clearSearch}
            />
          </form>

          <div className="text-white space-y-3 mt-6">
            {isLoading ? (
              <div>
                <h2 className="text-base text-foreground font-medium">
                  Resultados da Pesquisa
                </h2>
                <SearchResultSkeleton />
              </div>
            ) : hasQuery && searchError ? (
              <SearchFailure
                className="justify-center py-8"
                message="Ops... não foi possível buscar agora"
                hint="Tente de novo em instantes."
                onRetry={() => {
                  // O botão sai da tela durante a nova consulta: mantém o foco no campo.
                  searchInputRef.current?.focus()
                  void handleSearch(query)
                }}
              />
            ) : hasQuery ? (
              <>
                {/* Primary results – context type */}
                {hasPrimary ? (
                  <div>
                    <h2 className="text-base text-foreground font-medium">
                      Resultados da Pesquisa
                    </h2>
                    <ul className="space-y-2 pt-4">
                      {primaryResults.map((item, index) => (
                        <ResultItem
                          key={item.id ?? index}
                          item={item}
                          onClick={() => handleResultClick(item)}
                        />
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center justify-center py-8">
                    <ThemeAwareVideo
                      source={VIDEO_SOURCES.emptyAddress}
                      containerClassName="mb-6 flex items-center justify-center h-[min(328px,40vh)] max-h-[328px]"
                    />
                    <p className="text-lg text-muted-foreground">
                      Ops... nenhum resultado encontrado para a sua busca
                    </p>
                  </div>
                )}

                {/* Secondary results – other types */}
                {hasSecondary && (
                  <div className={hasPrimary ? 'pt-4' : ''}>
                    <h2 className="text-base text-foreground font-medium">
                      Você também pode estar procurando
                    </h2>
                    <ul className="space-y-2 pt-4">
                      {secondaryResults.map((item, index) => (
                        <ResultItem
                          key={item.id ?? index}
                          item={item}
                          onClick={() => handleResultClick(item)}
                        />
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              /* Mais pesquisados / Mais recentes */
              <div>
                <h2 className="text-base font-medium text-foreground">
                  {isDynamicContext ? 'Mais recentes' : 'Mais pesquisados'}
                </h2>

                {/* Static list (default / servicos) */}
                {showStaticPopular && (
                  <ul>
                    {STATIC_POPULAR.map(({ id, title }) => {
                      const href = popularHrefs[id]
                      return (
                        <li
                          key={href}
                          className="border-b border-border text-sm text-muted-foreground"
                        >
                          <Link
                            href={href}
                            prefetch={false}
                            className={SUGGESTION_CONTROL}
                            onClick={() => {
                              sendGAEvent('event', 'mais_pesquisados_click', {
                                search_query: title,
                                event_timestamp: new Date().toISOString(),
                              })
                              saveCatalogHistory(title)
                            }}
                          >
                            <span>{title}</span>
                            <ChevronRightIcon
                              aria-hidden="true"
                              className="text-primary h-6 w-6"
                            />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {/* Dynamic list (empregos / mei / cursos) */}
                {isDynamicContext &&
                  (suggestionsLoading ? (
                    <ul>
                      {Array.from({ length: 4 }).map((_, i) => (
                        <li
                          key={i}
                          className="flex justify-between items-center py-4 border-b border-border"
                        >
                          <div className="h-4 w-48 rounded bg-card-foreground/10 animate-pulse" />
                          <div className="h-6 w-6 rounded-full bg-card-foreground/10 animate-pulse" />
                        </li>
                      ))}
                    </ul>
                  ) : suggestionsError ? (
                    <SearchFailure
                      className="py-6"
                      message="Ops... não foi possível carregar as sugestões agora"
                      onRetry={() =>
                        setSuggestionsAttempt(attempt => attempt + 1)
                      }
                    />
                  ) : (
                    <ul>
                      {dynamicSuggestions.slice(0, 4).map((item, index) => (
                        <li
                          key={item.id ?? index}
                          className="border-b border-border text-sm text-muted-foreground"
                        >
                          <button
                            type="button"
                            className={SUGGESTION_CONTROL}
                            onClick={() => {
                              if (item.title) saveCatalogHistory(item.title)
                              handleResultClick(item)
                            }}
                          >
                            <span>{item.title || '—'}</span>
                            <ChevronRightIcon
                              aria-hidden="true"
                              className="text-primary h-6 w-6"
                            />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ))}
              </div>
            )}
          </div>

          {/* Search history */}
          {!hasQuery && searchHistory.length > 0 && (
            <div className="pt-6 flex flex-col">
              <h2 className="text-base font-medium text-foreground">
                Pesquisados por você
              </h2>
              <ul>
                {searchHistory.map((text, index) => (
                  <li
                    key={index}
                    className="flex items-center border-b border-border text-sm text-muted-foreground"
                  >
                    <button
                      type="button"
                      className={`min-w-0 flex-1 cursor-pointer py-4 text-left ${ROW_FOCUS}`}
                      onClick={() => {
                        setQuery(text)
                        searchInputRef.current?.focus()
                        handleSearch(text)
                      }}
                    >
                      {text}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromHistory(text)}
                      className={`h-5 w-5 shrink-0 cursor-pointer text-primary hover:text-destructive transition-colors ${ROW_FOCUS}`}
                      aria-label={`Remove "${text}" from search history`}
                    >
                      <XIcon className="h-5 w-5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <ExternalLinkDrawer
            open={externalLinkDrawerOpen}
            onOpenChange={setExternalLinkDrawerOpen}
            externalUrl={selectedExternalUrl}
          />
        </div>
      </main>
    </div>
  )
}
