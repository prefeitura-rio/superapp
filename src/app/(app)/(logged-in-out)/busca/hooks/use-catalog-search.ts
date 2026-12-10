import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { saveSearchToHistory as saveSearchToHistoryHelper } from '@/helpers/search-helpers'
import type { ModelsSearchItem } from '@/http-app-catalogo/models'
import { fetchCatalogItems } from '../utils/fetch-catalog-items'

export type CatalogSearchContext = 'servicos' | 'empregos' | 'cursos' | 'mei'

const CONTEXT_TO_TYPE: Record<CatalogSearchContext, string> = {
  servicos: 'service',
  empregos: 'job',
  cursos: 'course',
  mei: 'mei_opportunity',
}

const HISTORY_STORAGE_KEY = 'catalog-search-history'

type SearchSource = 'input' | 'initial-url' | 'url'

interface PendingSearch {
  readonly results: Promise<ModelsSearchItem[]>
  historySaved: boolean
}

interface UseCatalogSearchReturn {
  query: string
  primaryResults: ModelsSearchItem[]
  secondaryResults: ModelsSearchItem[]
  loading: boolean
  isSearching: boolean
  /** A última busca falhou (resposta não `ok` ou erro de rede): não é "sem resultados". */
  searchError: boolean
  searchHistory: string[]
  setQuery: (query: string) => void
  onQueryChange: (newQuery: string) => void
  handleSearch: (searchQuery: string) => Promise<void>
  clearSearch: () => void
  removeFromHistory: (itemToRemove: string) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
}

function fetchCatalogSearch(q: string): Promise<ModelsSearchItem[]> {
  return fetchCatalogItems(new URLSearchParams({ q }))
}

function splitResults(
  items: ModelsSearchItem[],
  context: CatalogSearchContext | null
): { primary: ModelsSearchItem[]; secondary: ModelsSearchItem[] } {
  if (!context) {
    return { primary: items, secondary: [] }
  }

  const contextType = CONTEXT_TO_TYPE[context]
  const primary = items.filter(item => item.type === contextType)
  const secondary = items.filter(item => item.type !== contextType)
  return { primary, secondary }
}

function updateSearchUrl(
  query: string,
  pathname: string,
  lastUrlQuery: React.RefObject<string | null>
) {
  const url = new URL(window.location.href)
  if (url.pathname !== pathname) return

  const previousParams = url.searchParams.toString()
  if (query) url.searchParams.set('q', query)
  else url.searchParams.delete('q')

  lastUrlQuery.current = query
  if (url.searchParams.toString() !== previousParams) {
    window.history.replaceState(null, '', url)
  }
}

export function useCatalogSearch(
  context: CatalogSearchContext | null
): UseCatalogSearchReturn {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [query, setQuery] = useState('')
  const [primaryResults, setPrimaryResults] = useState<ModelsSearchItem[]>([])
  const [secondaryResults, setSecondaryResults] = useState<ModelsSearchItem[]>(
    []
  )
  const [loading, setLoading] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [searchHistory, setSearchHistory] = useState<string[]>([])

  const debounceTimeout = useRef<NodeJS.Timeout | null>(null)
  const activeSearch = useRef<{
    readonly term: string
    readonly source: SearchSource
  } | null>(null)
  const inFlightRequests = useRef(new Map<string, PendingSearch>())
  const searchInputRef = useRef<HTMLInputElement>(null)
  const lastUrlQuery = useRef<string | null>(null)

  const cancelPendingSearch = useCallback(() => {
    if (debounceTimeout.current === null) return
    clearTimeout(debounceTimeout.current)
    debounceTimeout.current = null
  }, [])

  useEffect(
    () => () => {
      cancelPendingSearch()
      activeSearch.current = null
      lastUrlQuery.current = null
    },
    [cancelPendingSearch]
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const saved = localStorage.getItem(HISTORY_STORAGE_KEY)
    if (!saved) return
    try {
      setSearchHistory(JSON.parse(saved) as string[])
    } catch {
      // ignore
    }
  }, [])

  const runSearch = useCallback(
    async (searchQuery: string, source: SearchSource = 'input') => {
      cancelPendingSearch()
      const term = searchQuery.trim()
      if (term.length <= 2) return
      const active = activeSearch.current
      if (active?.term === term && active.source === source) return

      const search = { term, source }
      activeSearch.current = search
      setLoading(true)
      setSearchError(false)

      const pending = inFlightRequests.current
      let request = pending.get(term)
      if (!request) {
        request = {
          results: fetchCatalogSearch(term).finally(() => {
            pending.delete(term)
          }),
          historySaved: false,
        }
        pending.set(term, request)
      }

      try {
        let items: ModelsSearchItem[] | null = null
        try {
          items = await request.results
        } catch (error) {
          console.error('Error in catalog search:', error)
        }

        const isCurrent = activeSearch.current === search
        if (isCurrent) {
          if (items !== null) {
            const { primary, secondary } = splitResults(items, context)
            setPrimaryResults(primary)
            setSecondaryResults(secondary)
          } else {
            // Falha da busca: nada de resultados de outro termo na tela e
            // nenhum "nenhum resultado", que só vale para uma resposta 200.
            setPrimaryResults([])
            setSecondaryResults([])
            setSearchError(true)
          }
        }

        // O termo só entra no histórico quando a busca respondeu.
        if (items !== null && source !== 'url' && !request.historySaved) {
          saveCatalogHistory(term)
          request.historySaved = true
          const saved = JSON.parse(
            localStorage.getItem(HISTORY_STORAGE_KEY) || '[]'
          ) as string[]
          setSearchHistory(saved)
        }
        if (isCurrent && source === 'input') {
          updateSearchUrl(term, pathname, lastUrlQuery)
        }
      } catch (error) {
        console.error('Error in catalog search:', error)
      } finally {
        if (activeSearch.current === search) {
          activeSearch.current = null
          setLoading(false)
          setIsSearching(false)
        }
      }
    },
    [cancelPendingSearch, context, pathname]
  )

  const resetResults = useCallback(() => {
    cancelPendingSearch()
    activeSearch.current = null
    setLoading(false)
    setIsSearching(false)
    setSearchError(false)
    setPrimaryResults([])
    setSecondaryResults([])
  }, [cancelPendingSearch])

  useEffect(() => {
    const urlQuery = searchParams.get('q') ?? ''
    const browserQuery =
      new URLSearchParams(window.location.search).get('q') ?? ''
    if (urlQuery !== browserQuery || urlQuery === lastUrlQuery.current) return

    const source = lastUrlQuery.current === null ? 'initial-url' : 'url'
    lastUrlQuery.current = urlQuery

    setQuery(urlQuery)
    if (urlQuery.trim().length > 2) {
      void runSearch(urlQuery, source)
    } else {
      resetResults()
    }
  }, [searchParams, runSearch, resetResults])

  useEffect(() => {
    searchInputRef.current?.focus()
  }, [])

  const onQueryChange = useCallback(
    (newQuery: string) => {
      setQuery(newQuery)
      const term = newQuery.trim()
      if (term.length <= 2) {
        resetResults()
        return
      }

      cancelPendingSearch()
      if (activeSearch.current?.term === term) return
      activeSearch.current = null
      setLoading(false)
      setSearchError(false)
      setIsSearching(true)
      debounceTimeout.current = setTimeout(() => {
        void runSearch(term)
      }, 500)
    },
    [cancelPendingSearch, resetResults, runSearch]
  )

  const clearSearch = useCallback(() => {
    setQuery('')
    resetResults()
    updateSearchUrl('', pathname, lastUrlQuery)
  }, [pathname, resetResults])

  const removeFromHistory = useCallback((itemToRemove: string) => {
    if (typeof window === 'undefined') return
    const current = JSON.parse(
      localStorage.getItem(HISTORY_STORAGE_KEY) || '[]'
    ) as string[]
    const updated = current.filter(item => item !== itemToRemove)
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated))
    setSearchHistory(updated)
  }, [])

  return {
    query,
    primaryResults,
    secondaryResults,
    loading,
    isSearching,
    searchError,
    searchHistory,
    setQuery,
    onQueryChange,
    handleSearch: runSearch,
    clearSearch,
    removeFromHistory,
    searchInputRef,
  }
}

export function saveCatalogHistory(query: string) {
  if (typeof window === 'undefined' || !query.trim() || query.length <= 2)
    return
  const trimmed = query.trim()
  const current = JSON.parse(
    localStorage.getItem(HISTORY_STORAGE_KEY) || '[]'
  ) as string[]
  const filtered = current.filter(item => item !== trimmed)
  const updated = [trimmed, ...filtered].slice(0, 10)
  localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated))
  saveSearchToHistoryHelper(query)
}
