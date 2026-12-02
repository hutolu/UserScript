import { isShortLink, normalizeUrl } from './link'
import { platformOf } from './registry'
import { ParseError, type PlatformId } from './types'
import { createHttp, type HttpClient, type HttpResult } from './http'

export type ResolveShortLinkOptions = {
  http?: HttpClient
  signal?: AbortSignal
  /** 最多跟随 3 个新地址；传入更大的值也会被截断。 */
  maxHops?: number
  timeout?: number
}

export type ResolvedShortLink = {
  url: string
  hops: number
  platform: PlatformId | null
}

function finalUrlOf(result: HttpResult): string {
  const legacy = result as HttpResult & { finalUrl?: string }
  return normalizeUrl(result.url || legacy.finalUrl || '') || ''
}

/**
 * 展开注册表里的短链。只以 GM 请求返回的 finalUrl 为依据，不解析 Location 头，
 * 从而避免 manager / 浏览器自行跟随重定向后重复请求。
 */
export async function resolveShortLink(
  input: string,
  options: ResolveShortLinkOptions = {},
): Promise<ResolvedShortLink> {
  let current = normalizeUrl(input) || ''
  if (!current) throw new ParseError('unsupported', '链接格式无效')
  if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
  if (!isShortLink(current)) {
    return { url: current, hops: 0, platform: platformOf(current)?.platform.id || null }
  }

  const http = options.http || createHttp({ retry: 0 })
  const maxHops = Math.max(0, Math.min(3, Math.floor(options.maxHops ?? 3)))
  const visited = new Set<string>([current])
  let hops = 0

  while (hops < maxHops && isShortLink(current)) {
    if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
    const result = await http.request({
      method: 'GET',
      url: current,
      responseType: 'text',
      retry: 0,
      timeout: options.timeout,
      signal: options.signal,
      cacheTtl: 0,
    })
    if (result.status >= 400) {
      throw new ParseError('network', '短链请求失败（HTTP ' + result.status + '）', {
        status: result.status,
      })
    }
    const next = finalUrlOf(result)
    if (!next || next === current) break
    if (visited.has(next)) break

    current = next
    visited.add(current)
    hops += 1
  }

  if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
  return { url: current, hops, platform: platformOf(current)?.platform.id || null }
}
