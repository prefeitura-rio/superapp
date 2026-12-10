import { cookies } from 'next/headers'
import { fetchWithUpstreamTimeout } from '@/lib/upstream-timeout'

// NOTE: Supports cases where `content-type` is other than `json`.
// An empty body (204, or an upstream error without payload) resolves to `null`
// instead of throwing `SyntaxError: Unexpected end of JSON input`, and a body
// labelled as JSON that does not parse is returned as text.
const getBody = async <T>(c: Response | Request): Promise<T> => {
  const contentType = c.headers.get('content-type')

  if (contentType?.includes('application/pdf')) {
    return c.blob() as Promise<T>
  }

  const text = await c.text()

  if (text.trim() === '') {
    return null as T
  }

  if (contentType?.includes('application/json')) {
    try {
      return JSON.parse(text) as T
    } catch {
      return text as T
    }
  }

  return text as T
}

// NOTE: Update just base url
const getUrl = (contextUrl: string): string => {
  const baseUrl = process.env.BASE_API_URL_PREF_RIO_CIDADAO

  if (!baseUrl) {
    throw new Error(
      'BASE_API_URL_PREF_RIO_CIDADAO environment variable is not set.'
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
    console.warn(
      '[CUSTOM_FETCH_PREF_RIO_CIDADAO] No access token found in cookies'
    )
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

export const customFetchPrefRioCidadao = async <T>(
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
    'cidadao',
    'CUSTOM_FETCH_PREF_RIO_CIDADAO',
    requestUrl,
    requestInit,
    getBody<T>
  )) as T
}
