import { cookies } from 'next/headers'
import { fetchWithUpstreamTimeout } from '@/lib/upstream-timeout'

// NOTE: Supports cases where `content-type` is other than `json`
const getBody = <T>(c: Response | Request): Promise<T> => {
  const contentType = c.headers.get('content-type')

  if (contentType?.includes('application/json')) {
    return c.json()
  }

  if (contentType?.includes('application/pdf')) {
    return c.blob() as Promise<T>
  }

  return c.text() as Promise<T>
}

// NOTE: Update just base url
const getUrl = (contextUrl: string): string => {
  const baseUrl = process.env.BASE_API_URL_DIVIDA_ATIVA

  if (!baseUrl) {
    throw new Error(
      'BASE_API_URL_DIVIDA_ATIVA environment variable is not set.'
    )
  }

  // Ensure baseUrl ends with '/' and contextUrl doesn't start with '/'
  const normalizedBaseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const normalizedContextUrl = contextUrl.startsWith('/')
    ? contextUrl.slice(1)
    : contextUrl

  // Construct the URL using contextUrl as the path relative to baseUrl.
  const requestUrl = new URL(normalizedContextUrl, normalizedBaseUrl)

  return requestUrl.toString()
}

const getHeaders = async (headers?: HeadersInit): Promise<HeadersInit> => {
  const cookieStore = await cookies()
  const access_token = cookieStore.get('access_token')?.value

  if (!access_token) {
    console.warn('[CUSTOM_FETCH_DIVIDA_ATIVA] No access token found in cookies')
  }

  const hasContentType =
    headers && typeof headers === 'object' && 'Content-Type' in headers

  return {
    ...headers,
    ...(access_token && { Authorization: `Bearer ${access_token}` }),
    // Don't override Content-Type if it's already set (multipart uploads set their own)
    ...(hasContentType ? {} : { 'Content-Type': 'application/json' }),
  }
}

/**
 * `timeoutMs` troca o tempo limite padrão da API só nesta chamada: as emissões que gravam no
 * DAM e geram PDF passam dos 25 s das gravações (`getDividaAtivaEmissaoTimeoutMs`).
 */
export type DividaAtivaFetchOptions = RequestInit & { timeoutMs?: number }

export const customFetchDividaAtiva = async <T>(
  url: string,
  options: DividaAtivaFetchOptions
): Promise<T> => {
  const { timeoutMs, ...init } = options
  const requestUrl = getUrl(url)
  const requestHeaders = await getHeaders(init.headers)

  const requestInit: RequestInit = {
    ...init,
    headers: requestHeaders,
  }

  return (await fetchWithUpstreamTimeout(
    'dividaAtiva',
    'CUSTOM_FETCH_DIVIDA_ATIVA',
    requestUrl,
    requestInit,
    getBody<T>,
    timeoutMs
  )) as T
}
