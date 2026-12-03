'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { ServiceContentFormat } from '@/lib/carta-servicos/types'
import { cn } from '@/lib/utils'

interface TextBlockProps {
  title: string
  content: string | string[]
  contentFormat?: ServiceContentFormat
  renderContent: (content: string) => React.ReactNode
}

const MAX_CHARS = 500
/** Matches Tailwind `max-h-40` (10rem) so the collapse check follows root font size. */
const COLLAPSED_MAX_REM = 10

function HtmlTextBlock({
  title,
  content,
  renderContent,
}: {
  title: string
  content: string | string[]
  renderContent: (content: string) => React.ReactNode
}) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isOverflowing, setIsOverflowing] = useState(false)
  const measureKey = typeof content === 'string' ? content : content.join('\n')

  useLayoutEffect(() => {
    const el = contentRef.current
    if (!el || measureKey.length === 0) {
      setIsOverflowing(false)
      return
    }
    const maxPx =
      COLLAPSED_MAX_REM *
      Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    setIsOverflowing(el.scrollHeight > maxPx + 1)
  }, [measureKey])

  const body =
    typeof content === 'string' ? (
      renderContent(content)
    ) : (
      <div className="flex flex-col gap-2">
        {content.map((item, index) => (
          <div key={index}>{renderContent(item)}</div>
        ))}
      </div>
    )

  return (
    <div className="bg-card rounded-2xl p-6 w-full">
      <h3 className="text-foreground font-medium text-base mb-5">{title}</h3>

      <div className="text-terciary-foreground text-sm">
        <div className="relative">
          <div
            ref={contentRef}
            className={cn(!isExpanded && 'max-h-40 overflow-hidden')}
          >
            {body}
          </div>
          {!isExpanded && isOverflowing && (
            <div className="absolute bottom-0 left-0 right-0 h-12 bg-linear-to-t from-card to-transparent pointer-events-none" />
          )}
        </div>
      </div>

      {isOverflowing && (
        <button
          type="button"
          aria-expanded={isExpanded}
          className="mt-4 bg-secondary text-foreground py-1.5 px-4 rounded-2xl hover:bg-secondary/80 transition-colors text-sm cursor-pointer"
          onClick={() => setIsExpanded(current => !current)}
        >
          {isExpanded ? 'Ver menos' : 'Ver mais'}
        </button>
      )}
    </div>
  )
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text

  let truncated = text.slice(0, maxLength)

  const lastSpace = truncated.lastIndexOf(' ')
  if (lastSpace > 0) {
    truncated = truncated.slice(0, lastSpace)
  }

  return truncated
}

function MarkdownTextBlock({
  title,
  content,
  renderContent,
}: {
  title: string
  content: string | string[]
  renderContent: (content: string) => React.ReactNode
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const [fullHeight, setFullHeight] = useState<number | null>(null)

  const contentString =
    typeof content === 'string'
      ? content
      : content.length === 1
        ? (() => {
            const item = content[0].trim()
            if (
              item.includes('\n') ||
              item.match(/^[-*]\s/) ||
              item.match(/^\d+\.\s/) ||
              item.match(/^- \[[ x]\]/)
            ) {
              return item
            }
            return item.replace(/^-\s*/, '')
          })()
        : content
            .map(item => {
              const cleanedItem = item.trim().replace(/^-\s*/, '')
              return `• ${cleanedItem}`
            })
            .join('\n')

  const shouldTruncate = contentString.length > MAX_CHARS

  useLayoutEffect(() => {
    if (!shouldTruncate) return
    const el = contentRef.current
    if (el) setFullHeight(el.scrollHeight)
  }, [contentString, shouldTruncate])

  const collapsedHeight = 160 // px — equivalente a max-h-40

  return (
    <div className="bg-card rounded-2xl p-6 w-full">
      <h3 className="text-foreground font-medium text-base mb-5">{title}</h3>

      <div className="text-terciary-foreground text-sm">
        {shouldTruncate ? (
          <div
            ref={contentRef}
            className="relative overflow-hidden transition-[max-height] duration-300 ease-in-out"
            style={{ maxHeight: isExpanded ? (fullHeight ?? 9999) : collapsedHeight }}
          >
            {renderContent(contentString)}
            {!isExpanded && (
              <div className="absolute bottom-0 left-0 right-0 h-12 bg-linear-to-t from-card to-transparent pointer-events-none" />
            )}
          </div>
        ) : (
          renderContent(contentString)
        )}
      </div>

      {shouldTruncate && (
        <button
          type="button"
          onClick={() => setIsExpanded(v => !v)}
          className="mt-4 bg-secondary text-foreground py-1.5 px-4 rounded-2xl hover:bg-secondary/80 transition-colors text-sm cursor-pointer"
        >
          {isExpanded ? 'ver menos' : 'ver mais'}
        </button>
      )}
    </div>
  )
}

export function TextBlock({
  title,
  content,
  contentFormat = 'markdown',
  renderContent,
}: TextBlockProps) {
  if (contentFormat === 'html') {
    return (
      <HtmlTextBlock
        title={title}
        content={content}
        renderContent={renderContent}
      />
    )
  }

  return (
    <MarkdownTextBlock
      title={title}
      content={content}
      renderContent={renderContent}
    />
  )
}
