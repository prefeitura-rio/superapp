'use client'

import {
  DigitalChannels,
  LegislationItem,
  MainInformation,
  QuickInfo,
  QuickInfoAddress,
  QuickInfoCategory,
  QuickInfoCost,
  QuickInfoDepartment,
  QuickInfoTime,
} from '@/app/components/service'
import { ServiceHtmlContent } from '@/app/components/service/service-html-content'
import { ServiceRating } from '@/app/components/service/service-rating'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card'
import { TICKET_FORM_BASE_URL } from '@/constants/url'
import { useAnalytics } from '@/hooks/useAnalytics'
import type { ModelsButton } from '@/http-busca-search/models/modelsButton'
import type { ModelsPrefRioService } from '@/http-busca-search/models/modelsPrefRioService'
import type {
  ServiceContentFormat,
  ServiceRatingTarget,
  ServiceTicketFlags,
} from '@/lib/carta-servicos/types'
import { formatTimestamp } from '@/lib/date'
import { formatTitleCase } from '@/lib/utils'
import { Clock } from 'lucide-react'
import { MarkdownRenderer } from './components/markdown-renderer'

interface PageClientProps {
  serviceData: ModelsPrefRioService
  orgaoGestorName: string | null
  contentFormat?: ServiceContentFormat
  ticketFlags?: ServiceTicketFlags
  ratingTarget?: ServiceRatingTarget
  /**
   * Layout de "Atualização da página de serviço" (título de 24px com a data logo abaixo).
   * Segue `FEATURE_AVALIACAO_SERVICO`: desligada, a página fica como antes.
   */
  isServiceUpdateEnabled?: boolean
  isPreview?: boolean
}

export function PageClient({
  serviceData,
  orgaoGestorName,
  contentFormat = 'markdown',
  ticketFlags,
  ratingTarget,
  isServiceUpdateEnabled = false,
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
      <div className="space-y-4 mb-8">
        {/* Title, last update and summary */}
        {isServiceUpdateEnabled ? (
          <div className="flex flex-col gap-3">
            <h1 className="text-2xl text-foreground leading-8 font-medium tracking-normal">
              {serviceData.nome_servico}
            </h1>
            {updatedAtFormatted && (
              <p className="text-sm text-primary leading-5 font-normal">
                Última atualização: {updatedAtFormatted}
              </p>
            )}
            {renderContent(
              serviceData.resumo,
              'text-sm font-normal text-foreground-light leading-5'
            )}
          </div>
        ) : (
          <div>
            <h1 className="text-4xl text-foreground leading-10 mb-2 font-medium">
              {serviceData.nome_servico}
            </h1>
            {renderContent(
              serviceData.resumo,
              'text-sm font-normal text-foreground-light leading-5'
            )}
          </div>
        )}

        {/* Ticket submission buttons (SF-linked services) take priority over generic buttons */}
        {canSubmitTicket ? (
          <div className="flex flex-col gap-3">
            <Button
              asChild
              className="w-full rounded-full text-background py-4 h-[52px]"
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
                variant="outline"
                className="w-full rounded-full py-4 h-[52px] text-foreground hover:text-foreground hover:bg-foreground/10"
                size="lg"
              >
                <a
                  href={isPreview ? '#preview' : ticketUrl(1)}
                  onClick={
                    isPreview ? event => event.preventDefault() : undefined
                  }
                  className="text-sm leading-5 font-normal"
                >
                  Solicitar sem login
                </a>
              </Button>
            )}
          </div>
        ) : (
          /* Fallback: generic buttons from API */
          enabledButtons.length > 0 && (
            <div>
              {enabledButtons.length === 1 ? (
                <Button
                  asChild
                  className="w-full rounded-full text-background py-4 h-[52px]"
                  size="lg"
                >
                  <a
                    href={
                      isPreview ? '#preview' : enabledButtons[0].url_service
                    }
                    onClick={e => handleButtonClick(e, enabledButtons[0], 0)}
                    className="text-background text-sm leading-5 font-normal"
                  >
                    {formatTitleCase(enabledButtons[0].titulo || '', 'first')}
                  </a>
                </Button>
              ) : (
                <div className="flex gap-4 overflow-x-auto md:flex-wrap pb-2 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-hide md:justify-left">
                  {enabledButtons.map((button, index) => (
                    <Card
                      key={index}
                      className="min-w-[268px] w-[268px] md:w-[268px] min-h-[128px] flex-shrink-0 border-0 shadow-none bg-card flex flex-col gap-2"
                    >
                      <CardHeader className="p-6 py-0 min-w-0 overflow-hidden">
                        {button.descricao && (
                          <CardDescription className="text-sm text-foreground-light line-clamp-2">
                            {button.descricao}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardContent className="p-6 py-0 mt-auto">
                        <Button
                          asChild
                          className="w-full rounded-full h-11 text-background"
                        >
                          <a
                            href={isPreview ? '#preview' : button.url_service}
                            onClick={e => handleButtonClick(e, button, index)}
                            className="text-background"
                          >
                            {button.titulo}
                          </a>
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )
        )}
      </div>

      {/* QuickInfo Items */}
      <div className="mb-8">
        <QuickInfo>
          {serviceCost && <QuickInfoCost value={serviceCost} />}
          {serviceTime && <QuickInfoTime value={serviceTime} />}
          {category && <QuickInfoCategory value={category} />}
          {addresses.length > 0 && <QuickInfoAddress addresses={addresses} />}
          {orgaoGestorName && <QuickInfoDepartment value={orgaoGestorName} />}
        </QuickInfo>
      </div>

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
        <div
          className={isServiceUpdateEnabled ? 'space-y-4' : 'space-y-4 mb-3'}
        >
          <h2 className="text-base font-medium text-foreground">Legislação</h2>
          <div className="flex flex-col gap-3">
            {legislation.map((law, index) => (
              <LegislationItem key={index} text={law} />
            ))}
          </div>
        </div>
      )}

      {/* Last Update (layout anterior, com a flag desligada) */}
      {!isServiceUpdateEnabled && updatedAtFormatted && (
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-foreground-light" />
          <span className="text-sm text-foreground-light leading-5 tracking-normal">
            Última atualização: {updatedAtFormatted}
          </span>
        </div>
      )}

      {isServiceUpdateEnabled && ratingTarget && (
        <ServiceRating target={ratingTarget} />
      )}
    </>
  )
}
