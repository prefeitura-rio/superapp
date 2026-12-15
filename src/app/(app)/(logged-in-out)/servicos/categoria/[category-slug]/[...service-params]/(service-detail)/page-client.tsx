'use client'

import { Check, Copy, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'
import { MostAccessedScrollContainer } from '@/app/components/most-accessed-scroll-container'
import {
  DigitalChannels,
  MainInformation,
  QuickInfoAddress,
  QuickInfoCategory,
  QuickInfoCost,
  QuickInfoDepartment,
  QuickInfoTime,
} from '@/app/components/service'
import { ServiceHtmlContent } from '@/app/components/service/service-html-content'
import { ServiceRating } from '@/app/components/service/service-rating'
import { Button } from '@/components/ui/button'
import { TICKET_FORM_BASE_URL } from '@/constants/url'
import { useAnalytics } from '@/hooks/useAnalytics'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'
import type { ModelsButton } from '@/http-busca-search/models/modelsButton'
import type { ModelsPrefRioService } from '@/http-busca-search/models/modelsPrefRioService'
import type {
  ServiceContentFormat,
  ServiceRatingTarget,
  ServiceTicketFlags,
} from '@/lib/carta-servicos/types'
import { formatTimestamp } from '@/lib/date'
import { formatTitleCase } from '@/lib/utils'
import { MarkdownRenderer } from './components/markdown-renderer'

const MD_LINK_RE = /^\[([^\]]+)\]\(([^)]+)\)$/

const primaryCtaClass =
  'rounded-full text-background h-13 hover:bg-primary-focused active:bg-primary-focused'

function parseLegislationText(raw: string): {
  label: string
  url: string | null
} {
  const match = raw.trim().match(MD_LINK_RE)
  if (match) return { label: match[1].trim(), url: match[2].trim() }
  return { label: raw, url: null }
}

function LegislationCard({ text, wide }: { text: string; wide: boolean }) {
  const { copy, isCopied } = useCopyToClipboard()
  const { label, url } = parseLegislationText(text)
  const cardClass = `flex shrink-0 p-4 flex-col justify-between items-end self-stretch rounded-2xl bg-card cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:bg-card/80 transition-colors ${wide ? 'w-56' : 'w-37.5'}`

  const handleCopy = async () => {
    const success = await copy(text)
    if (success) toast.success('Copiado!')
    else toast.error('Erro ao copiar')
  }

  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        className={cardClass}
      >
        <p className="text-xs text-foreground font-normal leading-4 w-full uppercase text-left">
          {label}
        </p>
        <span className="mt-3 p-1">
          <ExternalLink className="w-5 h-5 text-foreground" />
        </span>
      </a>
    )
  }

  return (
    <button type="button" onClick={handleCopy} className={cardClass}>
      {/* Sem aria-label: o nome vem do conteúdo ("Copiar" + a norma visível),
          como pede o WCAG 2.5.3 (rótulo no nome). */}
      <span className="sr-only">Copiar </span>
      <p className="text-xs text-foreground font-normal leading-4 w-full uppercase">
        {label}
      </p>
      <span className="mt-3 p-1">
        {isCopied ? (
          <Check className="w-5 h-5 text-green-600 animate-in zoom-in-50 duration-200" />
        ) : (
          <Copy className="w-5 h-5 text-foreground" />
        )}
      </span>
    </button>
  )
}

function LegislationCarousel({ items }: { items: string[] }) {
  const wide =
    items.length > 4 ||
    items.some(i => parseLegislationText(i).label.length > 140)
  return (
    <MostAccessedScrollContainer>
      <div className="flex items-stretch gap-2 w-max">
        {items.map((law, index) => (
          <LegislationCard key={index} text={law} wide={wide} />
        ))}
      </div>
    </MostAccessedScrollContainer>
  )
}

interface PageClientProps {
  serviceData: ModelsPrefRioService
  orgaoGestorName: string | null
  contentFormat?: ServiceContentFormat
  ticketFlags?: ServiceTicketFlags
  ratingTarget?: ServiceRatingTarget
  isPreview?: boolean
}

export function PageClient({
  serviceData,
  orgaoGestorName,
  contentFormat = 'markdown',
  ticketFlags,
  ratingTarget,
  isPreview = false,
}: PageClientProps) {
  const buttons: ModelsButton[] = serviceData?.buttons || []
  const enabledButtons = buttons.filter(btn => btn.is_enabled)

  const canSubmitTicket =
    ticketFlags?.allowTicketSubmission === true &&
    !!ticketFlags?.activeCategoryConfigId &&
    !!TICKET_FORM_BASE_URL

  const ticketUrl = (a: 0 | 1) =>
    `${TICKET_FORM_BASE_URL}?a=${a}&id=${ticketFlags?.activeCategoryConfigId}`

  // Analytics tracking
  const { trackServiceClick } = useAnalytics()

  // Handle button click tracking with delay to ensure event is sent
  const handleButtonClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    button: ModelsButton,
    index: number
  ) => {
    if (isPreview) {
      event.preventDefault()
      return
    }

    const destination = button.url_service
    if (!destination) return

    const opensInNewTab =
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0

    if (!opensInNewTab) {
      event.preventDefault()
    }

    trackServiceClick({
      service_id: serviceData.id || '',
      service_name: serviceData.nome_servico,
      service_category: serviceData.tema_geral,
      button_label: button.titulo || '',
      button_index: index,
      destination_url: destination,
    })

    if (!opensInNewTab) {
      setTimeout(() => {
        window.location.assign(destination)
      }, 200)
    }
  }

  // Extract data for QuickInfo
  const serviceCost = serviceData?.custo_servico
  const serviceTime = serviceData?.tempo_atendimento
  const category = serviceData?.tema_geral
  const addresses: string[] = serviceData?.canais_presenciais || []

  // Extract digital channels and legislation
  const digitalChannels: string[] = serviceData?.canais_digitais || []
  const legislation: string[] = serviceData?.legislacao_relacionada || []

  const renderContent = (content: string, className?: string) =>
    contentFormat === 'html' ? (
      <ServiceHtmlContent content={content} className={className} />
    ) : (
      <MarkdownRenderer content={content} className={className} />
    )

  // Format last_update date (timestamp in seconds)
  const updatedAtFormatted = serviceData?.last_update
    ? formatTimestamp(serviceData.last_update)
    : null

  return (
    <>
      {/* Grey card wrapping header + quick info items */}
      <div className="flex flex-col gap-2 bg-card rounded-2xl p-4 mb-8">
        {/* Title, last update, summary and buttons — white card */}
        <div className="flex flex-col gap-4 bg-background border border-border rounded-2xl p-6">
          <div className="flex flex-col gap-4">
            <h1 className="text-2xl text-foreground leading-8 font-medium tracking-normal">
              {serviceData.nome_servico}
            </h1>
            <div className="flex flex-col gap-1">
              {renderContent(
                serviceData.resumo,
                'text-sm font-normal text-foreground leading-5 prose-p:text-foreground prose-p:font-normal prose-p:leading-5'
              )}
              {updatedAtFormatted && (
                <p className="text-xs text-foreground-light leading-4 font-normal">
                  Última atualização: {updatedAtFormatted}
                </p>
              )}
            </div>
          </div>

          {/* Ticket submission buttons (SF-linked services) take priority over generic buttons */}
          {canSubmitTicket ? (
            <div
              className={
                ticketFlags?.allowsAnonymity
                  ? 'flex flex-col min-[896px]:flex-row gap-2'
                  : 'flex'
              }
            >
              <Button
                asChild
                className={
                  ticketFlags?.allowsAnonymity
                    ? `w-full min-[896px]:flex-1 ${primaryCtaClass}`
                    : `w-full min-[896px]:w-40 ${primaryCtaClass}`
                }
                size="lg"
              >
                <a
                  href={isPreview ? '#preview' : ticketUrl(0)}
                  onClick={
                    isPreview ? event => event.preventDefault() : undefined
                  }
                  className="text-background text-sm leading-5 font-normal"
                >
                  Solicitar serviço
                </a>
              </Button>
              {ticketFlags?.allowsAnonymity && (
                <Button
                  asChild
                  variant="ghost"
                  className="w-full min-[896px]:flex-1 rounded-full h-13 bg-card text-foreground hover:bg-card/80 hover:text-foreground"
                  size="lg"
                >
                  <a
                    href={isPreview ? '#preview' : ticketUrl(1)}
                    onClick={
                      isPreview ? event => event.preventDefault() : undefined
                    }
                    className="text-sm leading-5 font-normal"
                  >
                    Acessar sem login
                  </a>
                </Button>
              )}
            </div>
          ) : (
            /* Fallback: generic buttons from API */
            enabledButtons.length > 0 &&
            (enabledButtons.length === 1 ? (
              <Button
                asChild
                className={`w-full min-[896px]:w-40 ${primaryCtaClass}`}
                size="lg"
              >
                <a
                  href={isPreview ? '#preview' : enabledButtons[0].url_service}
                  onClick={e => handleButtonClick(e, enabledButtons[0], 0)}
                  className="text-background text-sm leading-5 font-normal"
                >
                  {formatTitleCase(enabledButtons[0].titulo || '', 'first')}
                </a>
              </Button>
            ) : enabledButtons.length <= 3 ? (
              /* 2–3 botões: lado a lado */
              <div className="flex flex-col min-[896px]:flex-row gap-2">
                {enabledButtons.map((button, index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-4 bg-card rounded-2xl p-6 flex-1"
                  >
                    {button.descricao && (
                      <p className="text-sm text-foreground leading-5 font-normal">
                        {button.descricao}
                      </p>
                    )}
                    <Button
                      asChild
                      className={`w-full mt-auto ${primaryCtaClass}`}
                      size="lg"
                    >
                      <a
                        href={isPreview ? '#preview' : button.url_service}
                        onClick={e => handleButtonClick(e, button, index)}
                        className="text-background text-sm leading-5 font-normal"
                      >
                        {button.titulo}
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              /* 4+ botões: grid 2 colunas */
              <div className="grid grid-cols-1 min-[896px]:grid-cols-2 gap-2 min-[896px]:gap-x-2 min-[896px]:gap-y-4">
                {enabledButtons.map((button, index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-4 bg-card rounded-2xl p-6"
                  >
                    {button.descricao && (
                      <p className="text-sm text-foreground leading-5 font-normal">
                        {button.descricao}
                      </p>
                    )}
                    <Button
                      asChild
                      className={`w-full mt-auto ${primaryCtaClass}`}
                      size="lg"
                    >
                      <a
                        href={isPreview ? '#preview' : button.url_service}
                        onClick={e => handleButtonClick(e, button, index)}
                        className="text-background text-sm leading-5 font-normal"
                      >
                        {button.titulo}
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
        {/* end white header card */}

        {/* QuickInfo items — inside the grey wrapper */}
        {(serviceCost ||
          serviceTime ||
          category ||
          addresses.length > 0 ||
          orgaoGestorName) && (
          <>
            {serviceCost && <QuickInfoCost value={serviceCost} />}
            {serviceTime && <QuickInfoTime value={serviceTime} />}
            {category && <QuickInfoCategory value={category} />}
            {addresses.length > 0 && <QuickInfoAddress addresses={addresses} />}
            {orgaoGestorName && <QuickInfoDepartment value={orgaoGestorName} />}
          </>
        )}
      </div>
      {/* end grey wrapper */}

      {/* Main Information */}
      <div className="mb-8">
        <MainInformation
          serviceData={serviceData}
          contentFormat={contentFormat}
          renderContent={renderContent}
        />
      </div>

      {/* Digital Channels */}
      <div className="mb-8">
        <DigitalChannels channels={digitalChannels} />
      </div>

      {/* Legislation */}
      {legislation.length > 0 && (
        <div className="space-y-4 mb-8">
          <h2 className="text-base font-medium text-foreground">Legislação</h2>
          <LegislationCarousel items={legislation} />
        </div>
      )}

      {ratingTarget && <ServiceRating target={ratingTarget} />}
    </>
  )
}
