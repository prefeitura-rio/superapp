'use client'

import { useMemo, useState } from 'react'
import { CustomInput } from '@/components/ui/custom/custom-input'
import { RadioList } from '@/components/ui/custom/radio-list'

type SelectOption =
  | string
  | {
      label: string
      value: string
    }

interface SelectOptionDrawerContentProps {
  options: SelectOption[]
  value?: string
  onSelect: (value: string) => void
  onClose?: () => void
  name?: string
  /** When set, shows a search field above the list. */
  searchPlaceholder?: string
  /** Shown when search has no matches (Outro still listed below). */
  emptySearchMessage?: string
  /** When set (e.g. API load failure), shows this instead of the option list. */
  errorMessage?: string
  /** Shown when there are no options (e.g. API returned an empty list). */
  emptyMessage?: string
  /** Value of the "Outro" option — always listed last regardless of search. */
  otherOptionValue?: string
}

function normalizeSearch(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
}

function optionLabel(option: SelectOption) {
  return typeof option === 'string' ? option : option.label
}

function optionValue(option: SelectOption) {
  return typeof option === 'string' ? option : option.value
}

export function SelectOptionDrawerContent({
  options,
  value,
  onSelect,
  onClose,
  name = 'select-option',
  searchPlaceholder,
  emptySearchMessage,
  errorMessage,
  emptyMessage,
  otherOptionValue,
}: SelectOptionDrawerContentProps) {
  const [query, setQuery] = useState('')
  const [draftValue, setDraftValue] = useState(value)

  const normalizedOptions = useMemo(
    () =>
      options.map(option => ({
        label: optionLabel(option),
        value: optionValue(option),
      })),
    [options]
  )

  // Always expose "Outro" when requested, even if the API omitted it or returned [].
  const otherOption = useMemo(() => {
    if (!otherOptionValue) return undefined
    return (
      normalizedOptions.find(option => option.value === otherOptionValue) ?? {
        label: 'Outro',
        value: otherOptionValue,
      }
    )
  }, [normalizedOptions, otherOptionValue])

  const filteredOptions = useMemo(() => {
    const mainOptions = otherOptionValue
      ? normalizedOptions.filter(option => option.value !== otherOptionValue)
      : normalizedOptions

    if (!searchPlaceholder || !query.trim()) {
      return otherOption ? [...mainOptions, otherOption] : mainOptions
    }

    const normalizedQuery = normalizeSearch(query)
    const matched = mainOptions.filter(option =>
      normalizeSearch(option.label).includes(normalizedQuery)
    )

    return otherOption ? [...matched, otherOption] : matched
  }, [
    normalizedOptions,
    otherOption,
    otherOptionValue,
    query,
    searchPlaceholder,
  ])

  const hasActiveSearch = !!searchPlaceholder && !!query.trim()
  const mainMatchCount = otherOptionValue
    ? filteredOptions.filter(option => option.value !== otherOptionValue).length
    : filteredOptions.length
  const catalogIsEmpty = mainMatchCount === 0
  const showEmptySearchMessage =
    hasActiveSearch && catalogIsEmpty && !!emptySearchMessage
  const showEmptyCatalogMessage =
    !hasActiveSearch && catalogIsEmpty && !!emptyMessage

  const handleChange = (nextValue: string) => {
    setDraftValue(nextValue)
    onSelect(nextValue)
    onClose?.()
  }

  if (errorMessage) {
    return (
      <div className="flex w-full flex-col py-2">
        <p className="text-center text-sm font-normal leading-5 text-muted-foreground">
          {errorMessage}
        </p>
      </div>
    )
  }

  // Loading / no data yet: avoid flashing empty or a lone "Outro".
  if (options.length === 0 && !emptyMessage) {
    return null
  }

  // Empty catalog without an "Outro" escape hatch (e.g. colors).
  if (options.length === 0 && !otherOptionValue) {
    return (
      <div className="flex w-full flex-col py-2">
        <p className="text-center text-sm font-normal leading-5 text-muted-foreground">
          {emptyMessage}
        </p>
      </div>
    )
  }

  return (
    <div className="flex w-full flex-col gap-8">
      {searchPlaceholder && (
        <CustomInput
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={searchPlaceholder}
        />
      )}

      <div className="flex w-full flex-col gap-4">
        {(showEmptySearchMessage || showEmptyCatalogMessage) && (
          <p className="text-sm font-normal leading-5 text-foreground">
            {showEmptySearchMessage ? emptySearchMessage : emptyMessage}
          </p>
        )}

        {filteredOptions.length > 0 && (
          <RadioList
            options={filteredOptions}
            value={draftValue}
            onValueChange={handleChange}
            name={name}
          />
        )}
      </div>
    </div>
  )
}
