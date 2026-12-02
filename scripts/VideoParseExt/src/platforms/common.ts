import { decodeEntities, extractInlineJson, parseJsonLike, pickAttr, readMetaTags } from '../core/html'
import { platformMeta } from '../core/registry'
import { ParseError, errorOf } from '../core/types'
import type {
  MediaInfo,
  MediaKind,
  MediaStats,
  MediaTrack,
  PlatformAdapter,
  PlatformId,
  TrackGroup,
  TrackQuality,
} from '../core/types'
import type { HttpClient, HttpOptions } from '../core/http'

/** 与 core/http.ts 保持一致；平台层不直接依赖 userscript 运行时，便于 bun test。 */
export const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
export const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
export const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'

export type AdapterTarget = Parameters<PlatformAdapter['parse']>[0]
export type JsonObject = Record<string, unknown>

const MEDIA_LABEL: Record<MediaKind, string> = { video: '视频', audio: '音频', image: '图片' }

export function objectOf(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : {}
}

export function arrayOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function stringOf(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return ''
}

export function numberFrom(...values: unknown[]): number {
  for (const value of values) {
    const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
    if (Number.isFinite(number) && number >= 0) return number
  }
  return 0
}

export function firstObject(value: unknown, keys: string[]): JsonObject {
  const root = objectOf(value)
  for (const key of keys) {
    const found = objectOf(root[key])
    if (Object.keys(found).length) return found
  }
  return {}
}

/** 有上限的深度遍历，避免页面 JSON 过大或异常循环。 */
export function findObjects(root: unknown, predicate: (value: JsonObject) => boolean): JsonObject[] {
  const found: JsonObject[] = []
  const seen = new WeakSet<object>()
  let budget = 6000
  function visit(value: unknown, depth: number): void {
    if (budget-- <= 0 || depth > 12 || !value || typeof value !== 'object') return
    if (seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, depth + 1))
      return
    }
    const record = value as JsonObject
    if (predicate(record)) found.push(record)
    Object.values(record).forEach((item) => visit(item, depth + 1))
  }
  visit(root, 0)
  return found
}

export function findObject(root: unknown, predicate: (value: JsonObject) => boolean): JsonObject {
  return findObjects(root, predicate)[0] || {}
}

export function mediaUrl(value: unknown, base = ''): string {
  const raw = decodeEntities(stringOf(value)).replace(/\\u0026/gi, '&').replace(/\\\//g, '/')
  if (!raw || /^(?:data|blob):/i.test(raw)) return ''
  try {
    const url = new URL(raw.startsWith('//') ? 'https:' + raw : raw, base || undefined)
    return /^https?:$/i.test(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

export function urlFromList(value: unknown, base = ''): string {
  const direct = mediaUrl(value, base)
  if (direct) return direct
  if (Array.isArray(value)) {
    for (const item of value) {
      const direct = mediaUrl(item, base)
      if (direct) return direct
      const nested = urlFromList(objectOf(item), base)
      if (nested) return nested
    }
    return ''
  }
  const record = objectOf(value)
  for (const key of ['url', 'play_url', 'playUrl', 'src', 'baseUrl', 'backupUrl', 'main_url', 'urlList', 'url_list']) {
    const direct = mediaUrl(record[key], base)
    if (direct) return direct
    if (Array.isArray(record[key])) {
      const nested = urlFromList(record[key], base)
      if (nested) return nested
    }
  }
  return ''
}

/** 按优先级取多个候选字段，支持字符串、数组和常见 URL 对象。 */
export function firstUrl(...values: unknown[]): string {
  for (const value of values) {
    const direct = mediaUrl(value)
    if (direct) return direct
    const nested = urlFromList(value)
    if (nested) return nested
  }
  return ''
}

export function firstMediaUrl(...values: unknown[]): string {
  for (const value of values) {
    const url = mediaUrl(value)
    if (url) return url
  }
  return ''
}

export function timestampFrom(...values: unknown[]): number {
  for (const value of values) {
    if (typeof value === 'string' && !/^\d+$/.test(value)) {
      const parsed = Date.parse(value)
      if (Number.isFinite(parsed)) return parsed
    }
    const number = numberFrom(value)
    if (number) return number < 1e11 ? number * 1000 : number
  }
  return 0
}

export function durationFrom(...values: unknown[]): number {
  for (const value of values) {
    const number = numberFrom(value)
    if (number) return number > 10000 ? Math.round(number / 1000) : Math.round(number)
  }
  return 0
}

export function expiresFromUrl(value: string): number | undefined {
  try {
    const url = new URL(value)
    const expiry = numberFrom(url.searchParams.get('expires'), url.searchParams.get('expire'), url.searchParams.get('e'))
    if (expiry) return expiry < 1e11 ? expiry * 1000 : expiry
    const ttl = numberFrom(url.searchParams.get('vkey_ttl'))
    return ttl ? Date.now() + ttl * 1000 : undefined
  } catch {
    return undefined
  }
}

export function qualityFor(
  label: string,
  detail: { width?: unknown; height?: unknown; bitrate?: unknown; codec?: unknown } = {},
): TrackQuality {
  const quality: TrackQuality = { label }
  const width = numberFrom(detail.width)
  const height = numberFrom(detail.height)
  const bitrate = numberFrom(detail.bitrate)
  const codec = stringOf(detail.codec)
  if (width) quality.width = width
  if (height) quality.height = height
  if (bitrate) quality.bitrate = bitrate
  if (codec) quality.codec = codec
  return quality
}

export function videoQualityLabel(height: unknown, bitrate?: unknown): string {
  const resolution = numberFrom(height)
  if (resolution) return resolution >= 2160 ? '4K' : resolution + 'P'
  const rate = numberFrom(bitrate)
  return rate ? Math.round(rate / 1000) + ' kbps' : '视频'
}

export function makeGroup(kind: MediaKind, index: number, total: number, label = ''): TrackGroup {
  return {
    id: kind + '-' + index,
    label: label || MEDIA_LABEL[kind] + ' ' + index + '/' + total,
    kind,
    index,
  }
}

export function addImageGroups(
  tracks: MediaTrack[],
  groups: TrackGroup[],
  urls: string[],
  idPrefix: string,
  headers?: Record<string, string>,
): void {
  const unique = [...new Set(urls.map((url) => mediaUrl(url)).filter(Boolean))]
  unique.forEach((url, index) => {
    const group = makeGroup('image', index + 1, unique.length)
    groups.push(group)
    tracks.push(
      makeTrack({
        id: idPrefix + '-' + (index + 1),
        kind: 'image',
        url,
        group,
        quality: { label: '原图' },
        headers,
      }),
    )
  })
}

export function addVideoVariants(
  tracks: MediaTrack[],
  variants: unknown[],
  idPrefix: string,
  headers?: Record<string, string>,
  group?: TrackGroup,
): void {
  const normalized = variants
    .map(objectOf)
    .map((item, index) => {
      const url = urlFromList(item)
      if (!url) return null
      const bitrate = numberFrom(item.bitrate, item.bandwidth, objectOf(item.video).bitrate)
      const height = numberFrom(item.height, objectOf(item.video).height)
      return { item, index, url, bitrate, height }
    })
    .filter((item): item is { item: JsonObject; index: number; url: string; bitrate: number; height: number } => !!item)
    .sort((a, b) => b.bitrate - a.bitrate || b.height - a.height)
  normalized.forEach(({ item, index, url, bitrate, height }) => {
    tracks.push(
      makeTrack({
        id: idPrefix + '-' + index,
        kind: 'video',
        url,
        group,
        quality: {
          label: videoQualityLabel(height, bitrate),
          width: numberFrom(item.width) || undefined,
          height: height || undefined,
          bitrate: bitrate || undefined,
          codec: stringOf(item.codec, item.codecs, objectOf(item.video).codec) || undefined,
        },
        headers,
        expiresAt: expiresFromUrl(url),
      }),
    )
  })
}

export function makeTrack(input: {
  id: string
  kind: MediaKind
  url: string
  group?: TrackGroup
  quality?: TrackQuality
  headers?: Record<string, string>
  expiresAt?: number
  watermark?: 'none' | 'maybe'
}): MediaTrack {
  const url = mediaUrl(input.url)
  if (!url) throw new ParseError('parse', '媒体直链无效')
  return {
    id: input.id,
    kind: input.kind,
    url,
    ...(input.group ? { group: input.group } : {}),
    quality: input.quality || qualityFor(MEDIA_LABEL[input.kind]),
    ...(input.headers && Object.keys(input.headers).length ? { headers: input.headers } : {}),
    ...(input.expiresAt ? { expiresAt: input.expiresAt } : {}),
    watermark: input.watermark || 'none',
    source: 'local',
  }
}

export type MediaInfoInput = Partial<
  Omit<
    MediaInfo,
    | 'platform'
    | 'platformName'
    | 'category'
    | 'id'
    | 'pageUrl'
    | 'canonicalUrl'
    | 'groups'
    | 'tracks'
    | 'stats'
    | 'fetchedBy'
    | 'fetchedAt'
  >
> & {
  id?: string
  tracks: MediaTrack[]
  groups?: TrackGroup[]
  stats?: Partial<MediaStats>
}

/** 统一补齐 MediaInfo 的所有必填字段；无直链时绝不返回空壳。 */
export function makeMediaInfo(platform: PlatformId, target: AdapterTarget, input: MediaInfoInput): MediaInfo {
  const meta = platformMeta(platform)
  const unique = new Map<string, MediaTrack>()
  input.tracks.forEach((track) => {
    const key = track.kind + '|' + (track.group?.id || '') + '|' + track.url
    const previous = unique.get(key)
    if (!previous || numberFrom(track.quality.bitrate) > numberFrom(previous.quality.bitrate)) unique.set(key, track)
  })
  const tracks = [...unique.values()]
  if (!tracks.length) throw new ParseError('notfound', meta.name + '未返回可解析的媒体直链')

  const trackGroups = new Map<string, TrackGroup>()
  tracks.forEach((track) => {
    if (track.group && !trackGroups.has(track.group.id)) trackGroups.set(track.group.id, track.group)
  })
  const usedGroupIds = new Set(trackGroups.keys())
  const declaredGroups = (input.groups || []).filter((group) => usedGroupIds.has(group.id))
  const groups = declaredGroups.length ? declaredGroups : [...trackGroups.values()]
  if (!groups.length) groups.push(makeGroup(tracks[0].kind, 1, 1))
  tracks.forEach((track) => {
    if (!track.group) track.group = groups[0]
  })

  const kinds = new Set(tracks.filter((track) => track.kind !== 'audio').map((track) => track.kind))
  const kind = input.kind || (!kinds.size ? 'video' : kinds.size > 1 ? 'mixed' : kinds.has('image') ? 'image' : 'video')
  const desc = stringOf(input.desc)
  return {
    platform,
    platformName: meta.name,
    category: meta.category,
    kind,
    id: stringOf(input.id) || target.id,
    title: stringOf(input.title) || desc || meta.name + '作品 ' + target.id,
    author: stringOf(input.author),
    avatar: stringOf(input.avatar),
    cover: mediaUrl(input.cover) || (kind === 'image' ? tracks[0]?.url || '' : ''),
    desc,
    duration: Math.max(0, numberFrom(input.duration)),
    publishedAt: Math.max(0, numberFrom(input.publishedAt)),
    pageUrl: target.url,
    canonicalUrl: target.canonical,
    pageKind: input.pageKind || 'work',
    ...(input.user ? { user: { ...input.user } } : {}),
    ...(input.collection ? { collection: { ...input.collection } } : {}),
    ...(input.works ? { works: input.works.map((work) => ({ ...work })) } : {}),
    ...(input.playerUrl ? { playerUrl: input.playerUrl } : {}),
    groups: groups.map((group) => ({ ...group })),
    tracks,
    stats: {
      play: numberFrom(input.stats?.play),
      like: numberFrom(input.stats?.like),
      comment: numberFrom(input.stats?.comment),
      share: numberFrom(input.stats?.share),
    },
    notice: stringOf(input.notice),
    fetchedBy: 'local',
    fetchedAt: Date.now(),
  }
}

function statusFailure(status: number): ParseError {
  if (status === 401 || status === 403) return new ParseError('login', '需要登录或触发了风控', { status })
  if (status === 404) return new ParseError('notfound', '内容不存在或已删除', { status })
  return new ParseError('network', '请求失败（HTTP ' + status + '）', { status })
}

export async function fetchText(
  http: HttpClient,
  url: string,
  options: Omit<HttpOptions, 'url'> = {},
): Promise<string> {
  const result = await http.request({ ...options, url })
  if (result.status < 200 || result.status >= 300) throw statusFailure(result.status)
  return result.text
}

export async function fetchJson<T = unknown>(
  http: HttpClient,
  url: string,
  options: Omit<HttpOptions, 'url'> = {},
): Promise<T> {
  const text = await fetchText(http, url, options)
  const parsed = parseJsonLike(text)
  if (!parsed) throw new ParseError('parse', '响应不是合法 JSON')
  return parsed as T
}

function sliceLiteral(text: string, start: number): string {
  const pairs: Record<string, string> = { '{': '}', '[': ']' }
  const first = text[start]
  if (!pairs[first]) return ''
  const stack = [pairs[first]]
  let inString = false
  for (let index = start + 1; index < text.length; index += 1) {
    const ch = text[index]
    if (inString) {
      if (ch === '\\') index += 1
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (pairs[ch]) stack.push(pairs[ch])
    else if (ch === stack[stack.length - 1]) {
      stack.pop()
      if (!stack.length) return text.slice(start, index + 1)
    }
  }
  return ''
}

export function inlineState(html: string, markers: string[]): unknown {
  const source = String(html || '')
  for (const rawMarker of markers) {
    const marker = rawMarker.replace(/=\s*$/, '')
    const parsed = extractInlineJson(source, [marker])
    if (parsed) return parsed
    let offset = 0
    for (;;) {
      const at = source.indexOf(marker, offset)
      if (at < 0) break
      offset = at + marker.length
      const eq = source.indexOf('=', offset)
      if (eq < 0 || eq - offset > 12) continue
      const startMatch = /[\{\[]/.exec(source.slice(eq + 1, eq + 80))
      if (!startMatch) continue
      const start = eq + 1 + startMatch.index
      const literal = sliceLiteral(source, start)
      const value = literal ? parseJsonLike(literal) : null
      if (value && typeof value === 'object') return value
    }
  }
  const scripts = source.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || []
  for (const script of scripts) {
    if (!/application\/json|__next_data__/i.test(script)) continue
    const body = /<script\b[^>]*>([\s\S]*?)<\/script>/i.exec(script)?.[1] || ''
    const parsed = parseJsonLike(body)
    if (parsed) return parsed
  }
  return null
}

export function metaFields(html: string): Record<string, string> {
  const meta = readMetaTags(html)
  return {
    title: stringOf(meta['og:title'], meta['twitter:title'], meta['title']),
    desc: stringOf(meta['og:description'], meta['twitter:description'], meta['description']),
    cover: mediaUrl(stringOf(meta['og:image'], meta['twitter:image'], meta['twitter:image:src'])),
    video: mediaUrl(stringOf(meta['og:video'], meta['og:video:url'], meta['twitter:player:stream'])),
  }
}

export function stripHtml(value: string): string {
  return decodeEntities(String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).trim()
}

export type HtmlTag = { tag: string; index: number }

export function tagsWithClass(html: string, className: string): HtmlTag[] {
  const tags = String(html || '').match(/<[a-z][^>]*>/gi) || []
  const found: HtmlTag[] = []
  let offset = 0
  for (const tag of tags) {
    const index = String(html).indexOf(tag, offset)
    offset = index + tag.length
    const classes = (pickAttr(tag, 'class') || '').split(/\s+/)
    if (classes.includes(className)) found.push({ tag, index })
  }
  return found
}

const FALLBACK_ERROR_PRIORITY = ['login', 'notfound', 'network', 'parse'] as const
const FALLBACK_ERROR_TEXT = {
  login: '需要登录或触发了风控',
  notfound: '内容不存在或已删除',
  network: '网络请求失败',
  parse: '页面结构变化，未能提取媒体',
} as const

/** API 与 HTML 两条路径共用失败语义；取消和 DRM 不降级。 */
export async function parseWithFallback(
  platform: PlatformId,
  paths: Array<() => Promise<MediaInfo>>,
): Promise<MediaInfo> {
  const errors: ParseError[] = []
  for (const path of paths) {
    try {
      const result = await path()
      if (!result.tracks.length) throw new ParseError('notfound', platformMeta(platform).name + '未返回媒体')
      return result
    } catch (error) {
      const parsed = errorOf(error)
      if (parsed.code === 'canceled' || parsed.code === 'drm') throw parsed
      errors.push(parsed)
    }
  }
  const code = FALLBACK_ERROR_PRIORITY.find((candidate) => errors.some((error) => error.code === candidate)) || 'parse'
  const primary = errors.find((error) => error.code === code)
  throw new ParseError(code, platformMeta(platform).name + FALLBACK_ERROR_TEXT[code], {
    status: primary?.status,
    hint: errors.map((error) => error.message + (error.hint ? '：' + error.hint : '')).join('；'),
  })
}
