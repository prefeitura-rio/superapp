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
  const baseUrl = process.env.BASE_API_URL_APP_CATALOGO

  if (!baseUrl) {
    throw new Error(
      'BASE_API_URL_APP_CATALOGO environment variable is not set.'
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

/**
 * Carta navigation is public and cached with `revalidate`. Calling `cookies()`
 * here would opt those pages into dynamic rendering.
 */
function isCartaPublicNavigationPath(url: string): boolean {
  const path = url.split('?')[0] ?? url
  return (
    path === '/api/public/themes' ||
    path.startsWith('/api/public/themes/') ||
    path.startsWith('/api/public/subthemes/') ||
    path.startsWith('/api/public/services/') ||
    path === '/api/public/services' ||
    path === '/api/public/org-units' ||
    path.startsWith('/api/public/org-units/')
  )
}

const getHeaders = async (
  url: string,
  headers?: HeadersInit
): Promise<HeadersInit> => {
  const hasContentType =
    headers && typeof headers === 'object' && 'Content-Type' in headers
  const contentType = hasContentType
    ? {}
    : { 'Content-Type': 'application/json' }

  if (isCartaPublicNavigationPath(url)) {
    return {
      ...headers,
      ...contentType,
    } as HeadersInit
  }

  const cookieStore = await cookies()
  const access_token = cookieStore.get('access_token')?.value

  if (!access_token) {
    console.warn('[CUSTOM_FETCH_APP_CATALOGO] No access token found in cookies')
  }

  return {
    ...headers,
    ...(access_token && { Authorization: `Bearer ${access_token}` }),
    ...contentType,
  } as HeadersInit
}

export const customFetchAppCatalogo = async <T>(
  url: string,
  options: RequestInit
): Promise<T> => {
  const requestUrl = getUrl(url)
  const requestHeaders = await getHeaders(url, options.headers)

  const requestInit: RequestInit = {
    ...options,
    headers: requestHeaders,
  }

  return (await fetchWithUpstreamTimeout(
    'catalogo',
    'CUSTOM_FETCH_APP_CATALOGO',
    requestUrl,
    requestInit,
    getBody<T>
  )) as T
}
