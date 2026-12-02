import { platformOf, type PlatformHit } from './registry'
import type { PageKind, PlatformId } from './types'

export type LinkHit = {
  /** 文本里原样截出来的片段。 */
  raw: string
  /** 补全 scheme 后的地址。 */
  url: string
  supported: boolean
  platform?: PlatformId
}

const WITH_SCHEME = /https?:\/\/[^\s"'<>，。！？；：、（）【】「」《》…]+/gi
const BARE_HOST = /(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s"'<>，。！？；：、（）【】「」《》…]*)?/gi
/** URL 尾部常见的中英文标点，截断时要去掉。 */
const TAIL = /[，。！？；：、（）【】「」《》…·"'’”,.;:!?)\]}]+$/
/** 跟踪参数黑名单：只删这些明确无意义的键，其余原样保留。 */
const TRACKING = /^(?:utm_|spm$|from$|enter_from$|is_from_webapp$|sender_device$|web_id$|share_source$|share_medium$|timestamp$|tt_from$|wxshare_count$|scene$)/i

function trimTail(value: string): string {
  let out = value
  for (;;) {
    const next = out.replace(TAIL, '')
    if (next === out) return out
    out = next
  }
}

/** 补全 scheme；`b23.tv/abc`、`//t.me/x/1` 都按 https 处理。 */
export function normalizeUrl(input: string): string | null {
  const text = trimTail(String(input || '').trim())
  if (!text) return null
  const candidate = /^https?:\/\//i.test(text)
    ? text
    : /^\/\//.test(text)
      ? 'https:' + text
      : 'https://' + text.replace(/^\/+/, '')
  try {
    const url = new URL(candidate)
    if (!/^https?:$/.test(url.protocol)) return null
    if (!url.hostname.includes('.')) return null
    return url.href
  } catch {
    return null
  }
}

/** 去掉跟踪参数，保留 id / vid / pid / fid / xsec_token 这类必要参数。 */
export function cleanShareUrl(input: string): string {
  const normalized = normalizeUrl(input)
  if (!normalized) return ''
  const url = new URL(normalized)
  const drop: string[] = []
  url.searchParams.forEach((_value, key) => {
    if (TRACKING.test(key)) drop.push(key)
  })
  drop.forEach((key) => url.searchParams.delete(key))
  if (!url.search) url.hash = ''
  return url.href
}

/** 抽出文本里所有 URL（带 scheme 的优先，裸域名补位且不重复）。 */
export function extractUrls(text: string): string[] {
  const source = String(text || '')
  const taken: Array<[number, number]> = []
  const found: Array<{ at: number; url: string }> = []

  for (const match of source.matchAll(WITH_SCHEME)) {
    const at = match.index ?? 0
    const raw = trimTail(match[0])
    const url = normalizeUrl(raw)
    if (!url) continue
    taken.push([at, at + match[0].length])
    found.push({ at, url })
  }

  for (const match of source.matchAll(BARE_HOST)) {
    const at = match.index ?? 0
    if (taken.some(([from, to]) => at >= from && at < to)) continue
    if (!/[a-z]{2,}\//i.test(match[0]) && !match[0].includes('.')) continue
    const url = normalizeUrl(trimTail(match[0]))
    if (!url) continue
    found.push({ at, url })
  }

  found.sort((a, b) => a.at - b.at)
  const seen = new Set<string>()
  const out: string[] = []
  found.forEach((item) => {
    if (seen.has(item.url)) return
    seen.add(item.url)
    out.push(item.url)
  })
  return out
}

/** 文本 → 链接命中列表；supported 表示是否落在注册表内。 */
export function parseShareText(text: string): LinkHit[] {
  return extractUrls(text).map((url) => {
    const hit = platformOf(url)
    return hit
      ? { raw: url, url, supported: true, platform: hit.platform.id }
      : { raw: url, url, supported: false }
  })
}

/** 取第一个可用链接：优先落在注册表内的，其次任意 URL。 */
export function firstLink(text: string): LinkHit | null {
  const hits = parseShareText(text)
  if (!hits.length) return null
  return hits.find((item) => item.supported) || hits[0]
}

/** 是否为注册表里的短链域名。 */
export function isShortLink(url: string): boolean {
  const hit = platformOf(url)
  return !!hit?.short
}

type PageIdentity = {
  platform: PlatformId
  id: string
  pageKind?: PageKind
  canonicalUrl?: string
  pageUrl?: string
}

/** 当前结果必须同时命中页面类型与规范地址，不能只凭 platform:id 串页。 */
export function selectCurrentPageInfo<C extends PageIdentity>(
  current: C | null,
  hit: PlatformHit | null,
): C | null {
  if (!hit || !current) return null
  if (current.platform !== hit.platform.id || current.id !== hit.id) return null
  if (current.pageKind !== hit.pageKind) return null
  const canonical = current.canonicalUrl || current.pageUrl
  return canonical && canonical === hit.canonical ? current : null
}
