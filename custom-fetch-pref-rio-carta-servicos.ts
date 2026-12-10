import { fetchWithUpstreamTimeout } from '@/lib/upstream-timeout'

function parseJsonText<T>(text: string): T | null {
  const trimmed = text.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return null
  }

  try {
    return JSON.parse(trimmed) as T
  } catch {
    return null
  }
}

// NOTE: Supports cases where `content-type` is other than `json`
const getBody = async <T>(c: Response | Request): Promise<T> => {
  const contentType = c.headers.get('content-type') ?? ''

  if (
    contentType.includes('application/json') ||
    contentType.includes('+json')
  ) {
    return c.json()
  }

  if (contentType.includes('application/pdf')) {
    return c.blob() as Promise<T>
  }

  const text = await c.text()
  const parsed = parseJsonText<T>(text)
  if (parsed !== null) {
    return parsed
  }

  return text as T
}

// NOTE: Update just base url
const getUrl = (contextUrl: string): string => {
  const baseUrl = process.env.BASE_API_URL_PREF_RIO_CARTA_SERVICOS

  if (!baseUrl) {
    throw new Error(
      'BASE_API_URL_PREF_RIO_CARTA_SERVICOS environment variable is not set.'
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

const getHeaders = (headers?: HeadersInit): HeadersInit => {
  const hasContentType =
    headers && typeof headers === 'object' && 'Content-Type' in headers

  return {
    ...headers,
    ...(hasContentType ? {} : { 'Content-Type': 'application/json' }),
  }
}

export const customFetchPrefRioCartaServicos = async <T>(
  url: string,
  options: RequestInit
): Promise<T> => {
  const requestUrl = getUrl(url)
  const requestHeaders = getHeaders(options.headers)

  const requestInit: RequestInit = {
    ...options,
    headers: requestHeaders,
  }

  return (await fetchWithUpstreamTimeout(
    'cartaServicos',
    'CUSTOM_FETCH_PREF_RIO_CARTA_SERVICOS',
    requestUrl,
    requestInit,
    getBody<T>
  )) as T
}
