import { gmRequest, type GmRequestHandle, type GmRequestOptions } from '@hutolu/core'
import { ParseError } from './types'

export const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
export const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

export type HttpOptions = {
  method?: string
  url: string
  headers?: Record<string, string>
  body?: string
  /** 自动写 Referer 头，部分站点（Telegram / 小红书）必需。 */
  referer?: string
  ua?: string
  timeout?: number
  /** 仅对网络错误 / 超时 / 5xx / 429 生效。 */
  retry?: number
  anonymous?: boolean
  responseType?: 'text' | 'arraybuffer'
  signal?: AbortSignal
  onProgress?: (done: number, total: number) => void
  /** GET 文本的短期缓存（毫秒），0 表示不缓存。 */
  cacheTtl?: number
}

export type HttpResult = {
  status: number
  url: string
  headers: Record<string, string>
  text: string
  data: ArrayBuffer | null
}

export type HttpTransport = (
  options: GmRequestOptions,
  onHandle?: (handle: GmRequestHandle) => void,
) => Promise<Record<string, unknown>>

export type HttpClient = {
  defaults: Required<Pick<HttpOptions, 'timeout' | 'retry' | 'ua'>>
  request(options: HttpOptions): Promise<HttpResult>
  text(url: string, options?: Omit<HttpOptions, 'url'>): Promise<string>
  json<T>(url: string, options?: Omit<HttpOptions, 'url'>): Promise<T>
  binary(url: string, options?: Omit<HttpOptions, 'url'>): Promise<HttpResult>
}

function parseHeaders(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  String(raw || '')
    .split(/\r?\n/)
    .forEach((line) => {
      const index = line.indexOf(':')
      if (index <= 0) return
      out[line.slice(0, index).trim().toLowerCase()] = line.slice(index + 1).trim()
    })
  return out
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ParseError('canceled', '已取消'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new ParseError('canceled', '已取消'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function shouldRetry(status: number): boolean {
  return status === 429 || status >= 500
}

const textCache = new Map<string, { at: number; text: string }>()

export function createHttp(
  defaults: { timeout?: number; retry?: number; ua?: string } = {},
  transport: HttpTransport = gmRequest,
): HttpClient {
  const base = {
    timeout: defaults.timeout ?? 12000,
    retry: defaults.retry ?? 1,
    ua: defaults.ua || DESKTOP_UA,
  }

  async function request(options: HttpOptions): Promise<HttpResult> {
    const method = (options.method || 'GET').toUpperCase()
    const timeout = options.timeout ?? base.timeout
    const retry = options.retry ?? base.retry
    const responseType = options.responseType || 'text'
    const cacheTtl = options.cacheTtl ?? 0
    const cacheKey = method === 'GET' && responseType === 'text' && cacheTtl > 0 ? options.url : ''
    if (cacheKey) {
      const cached = textCache.get(cacheKey)
      if (cached && Date.now() - cached.at < cacheTtl) {
        return { status: 200, url: options.url, headers: {}, text: cached.text, data: null }
      }
    }

    const headers: Record<string, string> = {
      Accept: '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'User-Agent': options.ua || base.ua,
      ...(options.headers || {}),
    }
    if (options.referer && !headers.Referer) headers.Referer = options.referer

    let attempt = 0
    for (;;) {
      if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
      let result: HttpResult
      try {
        result = await new Promise<HttpResult>((resolve, reject) => {
          let settled = false
          const finish = (fn: () => void) => {
            if (settled) return
            settled = true
            options.signal?.removeEventListener('abort', onAbort)
            fn()
          }
          const onAbort = () => {
            handle?.abort?.()
            finish(() => reject(new ParseError('canceled', '已取消')))
          }
          let handle: { abort?: () => void } | undefined
          transport(
            {
              method,
              url: options.url,
              headers,
              data: options.body,
              timeout,
              responseType,
              anonymous: options.anonymous ?? false,
              redirect: 'follow',
              onprogress: options.onProgress
                ? (event: unknown) => {
                    const detail = event as { loaded?: number; total?: number }
                    options.onProgress?.(Number(detail.loaded) || 0, Number(detail.total) || 0)
                  }
                : undefined,
            },
            (value) => {
              handle = value
            },
          )
            .then((res) => {
              const status = Number(res.status) || 0
              finish(() =>
                resolve({
                  status,
                  url: String(res.finalUrl || options.url),
                  headers: parseHeaders(res.responseHeaders),
                  text: responseType === 'text' ? String(res.responseText ?? res.response ?? '') : '',
                  data: responseType === 'arraybuffer' ? (res.response as ArrayBuffer) || null : null,
                }),
              )
            })
            .catch((error: unknown) => {
              const message = error instanceof Error ? error.message : String(error)
              if (/abort/i.test(message)) {
                finish(() => reject(new ParseError('canceled', '已取消')))
                return
              }
              const timedOut = /timeout/i.test(message)
              finish(() =>
                reject(
                  new ParseError('network', timedOut ? '请求超时' : '网络请求失败', {
                    hint: message,
                  }),
                ),
              )
            })
          options.signal?.addEventListener('abort', onAbort, { once: true })
        })
      } catch (error) {
        if (attempt >= retry || (error instanceof ParseError && error.code === 'canceled')) throw error
        attempt += 1
        await sleep(200 * attempt, options.signal)
        continue
      }

      if (shouldRetry(result.status) && attempt < retry) {
        attempt += 1
        await sleep(200 * attempt, options.signal)
        continue
      }
      if (cacheKey && result.status === 200) {
        textCache.set(cacheKey, { at: Date.now(), text: result.text })
      }
      return result
    }
  }

  return {
    defaults: base,
    request,
    async text(url, options = {}) {
      const result = await request({ ...options, url })
      return result.text
    },
    async json<T>(url: string, options: Omit<HttpOptions, 'url'> = {}): Promise<T> {
      const result = await request({ ...options, url })
      const raw = String(result.text || '').trim()
      if (!raw) throw new ParseError('parse', '响应为空', { status: result.status })
      try {
        return JSON.parse(raw) as T
      } catch {
        throw new ParseError('parse', '响应不是合法 JSON', { status: result.status })
      }
    },
    async binary(url, options = {}) {
      return request({ ...options, url, responseType: 'arraybuffer' })
    },
  }
}

export function statusError(status: number, hint = ''): ParseError {
  if (status === 401 || status === 403) return new ParseError('login', '需要登录或触发了风控', { status, hint })
  if (status === 404) return new ParseError('notfound', '内容不存在或已删除', { status, hint })
  if (status === 429) return new ParseError('network', '请求过于频繁', { status, hint })
  return new ParseError('network', '请求失败（HTTP ' + status + '）', { status, hint })
}

/** 请求文本并在非 2xx 时抛出对应错误码。 */
export async function expectText(
  http: HttpClient,
  url: string,
  options: Omit<HttpOptions, 'url'> = {},
): Promise<string> {
  const result = await http.request({ ...options, url })
  if (result.status < 200 || result.status >= 300) throw statusError(result.status)
  return result.text
}
