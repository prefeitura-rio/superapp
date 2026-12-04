import { notFound } from 'next/navigation'
import { getDepartmentsCdUa } from '@/http/departments/departments'
import { sanitizePrefRioServiceHtml } from '@/lib/carta-servicos/sanitize-service-html'
import type {
  ServiceContentFormat,
  ServiceRatingTarget,
  ServiceTicketFlags,
} from '@/lib/carta-servicos/types'
import {
  isSalesforceServicesEnabled,
  isServiceRatingEnabled,
} from '@/lib/feature-flags'
import { fetchServiceBySlug, getCategoryNameBySlug } from '@/lib/services-utils'
import { PageClientWrapper } from './page-client-wrapper'

export const revalidate = 1800

const SERVICE_WHITELIST = [
  'iptu-2025-94ff5567',
  '5b6ac4fc-b4c7-4ce4-9d0a-3b6f48619694',
  'inscricao-e-atualizacao-do-cadastro-unico-8cafda60',
  'b774f0a8-53dd-44d3-850f-50087f9b62c3',
  'd1343d86-eb7d-4e65-85c9-47b975896f2a',
  'licenca-sanitaria-de-funcionamento-ffa3f857',
  '4fecdbea-be40-45c3-ac71-6641bf4a0f1e',
  '6a5daf79-0022-4cab-af61-96f3a10360e0',
]

export default async function ServicePage({
  params,
}: {
  params: Promise<{ 'category-slug': string; 'service-params': string[] }>
}) {
  const { 'category-slug': categorySlug, 'service-params': serviceParams } =
    await params

  // Extract service slug from params (first param is the service slug)
  const serviceSlug = serviceParams?.[0]

  if (!serviceSlug) {
    notFound()
  }

  // Fetch the service data using the slug endpoint
  const serviceData = await fetchServiceBySlug(serviceSlug)

  if (!serviceData) {
    notFound()
  }

  // Publication guard for app-busca-search (Typesense status + whitelist).
  // Carta de Serviços only returns public services — trust the API response.
  if (
    !isSalesforceServicesEnabled() &&
    serviceData.id &&
    !SERVICE_WHITELIST.includes(serviceData.id) &&
    (serviceData.status !== 1 || serviceData.awaiting_approval === true)
  ) {
    notFound()
  }

  const decodedCategorySlug = decodeURIComponent(categorySlug)

  // Slugs canônicos: a URL é fonte de verdade, a API pode retornar nomes
  // divergentes (ex: "Imóveis" ou "Taxas" para o slug "tributos").
  const CANONICAL_CATEGORY_NAMES: Record<string, string> = {
    tributos: 'Tributos',
    imoveis: 'Tributos',
    taxas: 'Tributos',
  }

  let categoryName =
    CANONICAL_CATEGORY_NAMES[decodedCategorySlug] ??
    decodedCategorySlug.charAt(0).toUpperCase() + decodedCategorySlug.slice(1)
  if (!CANONICAL_CATEGORY_NAMES[decodedCategorySlug]) {
    try {
      const fetched = await getCategoryNameBySlug(decodedCategorySlug)
      if (fetched) categoryName = fetched
    } catch {
      // fallback ao slug decodificado
    }
  }

  // Fetch orgao gestor name from Departments API
  let orgaoGestorName: string | null = null
  const orgaoGestorValue = serviceData?.orgao_gestor?.[0]

  if (orgaoGestorValue) {
    // Check if it's a number (ID) or a string (name)
    const numericValue = Number(orgaoGestorValue)
    const isNumericId =
      !Number.isNaN(numericValue) && String(orgaoGestorValue).trim() !== ''

    if (isNumericId) {
      // It's an ID - fetch from API
      try {
        const departmentResult = await getDepartmentsCdUa(
          String(orgaoGestorValue)
        )

        if (departmentResult.status === 200 && departmentResult.data) {
          const { nome_ua, sigla_ua } = departmentResult.data

          if (nome_ua) {
            orgaoGestorName = sigla_ua ? `${nome_ua} (${sigla_ua})` : nome_ua
          }
        }
      } catch (error) {
        console.error('Error fetching orgao gestor:', error)
        // Fallback to the ID
        orgaoGestorName = String(orgaoGestorValue)
      }
    } else {
      // It's already a name - use it directly
      orgaoGestorName = String(orgaoGestorValue)
    }
  }

  const ticketFlags: ServiceTicketFlags | undefined = serviceData.ticketFlags
  const contentFormat: ServiceContentFormat = isSalesforceServicesEnabled()
    ? 'html'
    : 'markdown'
  const serviceForPage =
    contentFormat === 'html'
      ? sanitizePrefRioServiceHtml(serviceData)
      : serviceData

  const ratingTarget: ServiceRatingTarget | undefined =
    isServiceRatingEnabled() && serviceData.slug && serviceData.articleId
      ? { slug: serviceData.slug, articleId: serviceData.articleId }
      : undefined

  return (
    <PageClientWrapper
      serviceData={serviceForPage}
      orgaoGestorName={orgaoGestorName}
      categorySlug={categorySlug}
      categoryName={categoryName}
      contentFormat={contentFormat}
      ticketFlags={ticketFlags}
      ratingTarget={ratingTarget}
    />
  )
}
