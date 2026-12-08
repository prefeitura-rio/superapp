import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { saveSearchToHistory as saveSearchToHistoryHelper } from '@/helpers/search-helpers'
import type { ModelsSearchItem } from '@/http-app-catalogo/models'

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
  searchHistory: string[]
  setQuery: (query: string) => void
  onQueryChange: (newQuery: string) => void
  handleSearch: (searchQuery: string) => Promise<void>
  clearSearch: () => void
  removeFromHistory: (itemToRemove: string) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
}

async function fetchCatalogSearch(q: string): Promise<ModelsSearchItem[]> {
  const params = new URLSearchParams({ q })
  const response = await fetch(`/api/catalog-search?${params.toString()}`)
  if (!response.ok) return []
  const data = await response.json()
  return (data.items as ModelsSearchItem[]) || []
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
  router: ReturnType<typeof useRouter>,
  isUpdatingUrlRef: React.MutableRefObject<boolean>
) {
  if (typeof window === 'undefined') return

  const params = new URLSearchParams(window.location.search)

  if (query && query.trim().length > 2) {
    params.set('q', query.trim())
  } else {
    params.delete('q')
  }

  const newUrl = params.toString()
    ? `${pathname}?${params.toString()}`
    : pathname

  if (newUrl === `${pathname}${window.location.search}`) return

  isUpdatingUrlRef.current = true
  router.replace(newUrl, { scroll: false })
}

export function useCatalogSearch(
  context: CatalogSearchContext | null
): UseCatalogSearchReturn {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [query, setQuery] = useState('')
  const [primaryResults, setPrimaryResults] = useState<ModelsSearchItem[]>([])
  const [secondaryResults, setSecondaryResults] = useState<ModelsSearchItem[]>(
    []
  )
  const [loading, setLoading] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [searchHistory, setSearchHistory] = useState<string[]>([])

  const debounceTimeout = useRef<NodeJS.Timeout | null>(null)
  const activeSearch = useRef<{
    readonly term: string
    readonly source: SearchSource
  } | null>(null)
  const inFlightRequests = useRef(new Map<string, PendingSearch>())
  const searchInputRef = useRef<HTMLInputElement>(null)
  const isInitialMount = useRef(true)
  const isUpdatingUrl = useRef(false)
  const currentQueryRef = useRef('')

  const cancelPendingSearch = useCallback(() => {
    if (debounceTimeout.current === null) return
    clearTimeout(debounceTimeout.current)
    debounceTimeout.current = null
  }, [])

  useEffect(
    () => () => {
      cancelPendingSearch()
      activeSearch.current = null
    },
    [cancelPendingSearch]
  )

  useEffect(() => {
    currentQueryRef.current = query
  }, [query])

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
        const items = await request.results
        const isCurrent = activeSearch.current === search
        if (isCurrent) {
          const { primary, secondary } = splitResults(items, context)
          setPrimaryResults(primary)
          setSecondaryResults(secondary)
        }

        if (source !== 'url' && !request.historySaved) {
          saveCatalogHistory(term)
          request.historySaved = true
          const saved = JSON.parse(
            localStorage.getItem(HISTORY_STORAGE_KEY) || '[]'
          ) as string[]
          setSearchHistory(saved)
        }
        if (isCurrent && source === 'input') {
          updateSearchUrl(term, pathname, router, isUpdatingUrl)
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
    [cancelPendingSearch, context, pathname, router]
  )

  const resetResults = useCallback(() => {
    cancelPendingSearch()
    activeSearch.current = null
    setLoading(false)
    setIsSearching(false)
    setPrimaryResults([])
    setSecondaryResults([])
  }, [cancelPendingSearch])

  useEffect(() => {
    if (isUpdatingUrl.current) {
      isUpdatingUrl.current = false
      return
    }

    const urlQuery = searchParams.get('q') || ''
    const source = isInitialMount.current ? 'initial-url' : 'url'
    isInitialMount.current = false
    if (urlQuery === currentQueryRef.current) return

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
    updateSearchUrl('', pathname, router, isUpdatingUrl)
  }, [router, pathname, resetResults])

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
