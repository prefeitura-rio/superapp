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
  const baseUrl = process.env.BASE_API_URL_APP_BUSCA_SEARCH

  if (!baseUrl) {
    throw new Error(
      'BASE_API_URL_APP_BUSCA_SEARCH environment variable is not set.'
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
    console.warn('[CUSTOM_FETCH_BUSCA] No access token found in cookies')
  }

  // Check if Content-Type is already set in headers
  const hasContentType =
    headers && typeof headers === 'object' && 'Content-Type' in headers

  return {
    ...headers,
    ...(access_token && { Authorization: `Bearer ${access_token}` }),
    // Don't override Content-Type if it's already set in headers
    ...(hasContentType ? {} : { 'Content-Type': 'application/json' }),
  }
}

export const customFetchBuscaSearch = async <T>(
  url: string,
  options: RequestInit
): Promise<T> => {
  const requestUrl = getUrl(url)
  const requestHeaders = await getHeaders(options.headers)

  const requestInit: RequestInit = {
    ...options,
    headers: requestHeaders,
  }

  return (await fetchWithUpstreamTimeout(
    'busca',
    'CUSTOM_FETCH_BUSCA',
    requestUrl,
    requestInit,
    getBody<T>
  )) as T
}
