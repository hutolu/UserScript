import { decodeEntities } from './html'
import { contentIds, entityIds } from './ids'
import { normalizeMediaInfo } from './media'
import { platformHosts, platformMeta, platformOf, type PlatformHit } from './registry'
import { errorOf, ParseError, type MediaInfo, type MediaKind, type MediaTrack, type PlatformId } from './types'
import { createHttp, type HttpClient, type HttpOptions, type HttpResult } from './http'

export type RemoteTarget = {
  url: string
  id?: string
  platform?: PlatformId
  platformName?: string
  category?: MediaInfo['category']
  canonical?: string
  pageUrl?: string
  /** 当前解析源为该平台配置的自定义代号；缺省回落内部平台 ID。 */
  platformCode?: string
  /** 用户粘贴的原始分享文本，可能含口令。 */
  share?: string
  userId?: string
  userUrl?: string
  collectionId?: string
  collectionUrl?: string
}

export type RemoteOptions = {
  template: string
  /** 设置页保存的 JSON 字符串，也允许调用层直接传对象。 */
  headers?: string | Record<string, string>
  timeout?: number
  signal?: AbortSignal
  http?: HttpClient
}

export type RemotePayload = {
  title: string
  desc: string
  cover: string
  author: string
  tracks: MediaTrack[]
}

export type RemoteTestResult = {
  ok: boolean
  status: number
  duration: number
  host: string
  kind: MediaKind | 'unknown'
  preview: string
  error: ParseError | null
}

export type RemoteVariableGroup = 'page' | 'platform' | 'content'

export type RemoteVariableDef = {
  key: string
  label: string
  group: RemoteVariableGroup
  /** 旧版扁平占位符，保留兼容。 */
  alias?: string[]
}

/**
 * 解析源模板变量。兜底发生在本地解析失败之后，此时只有 URL 识别结果与分享原文，
 * 所以不提供 media.* / 标题 / 封面这类依赖本地解析结果的变量。
 */
export const REMOTE_VARIABLES: RemoteVariableDef[] = [
  { key: 'page.url', label: '目标页面地址', group: 'page', alias: ['url'] },
  { key: 'page.urlEnc', label: '目标页面地址（编码）', group: 'page', alias: ['urlEnc'] },
  { key: 'page.urlBase64', label: '目标页面地址（Base64）', group: 'page' },
  { key: 'page.canonical', label: '规范化页面地址', group: 'page' },
  { key: 'page.canonicalEnc', label: '规范化地址（编码）', group: 'page' },
  { key: 'page.host', label: '页面域名', group: 'page' },
  { key: 'page.path', label: '页面路径', group: 'page' },
  { key: 'page.share', label: '原始分享文本', group: 'page' },
  { key: 'platform.id', label: '平台 ID（内部）', group: 'platform', alias: ['platform'] },
  { key: 'platform.code', label: '平台代号（当前解析源）', group: 'platform', alias: ['platformCode'] },
  { key: 'video.id', label: '内容 ID（数字）', group: 'content', alias: ['id'] },
  { key: 'video.code', label: '内容代号', group: 'content' },
  { key: 'user.id', label: '用户 ID（数字）', group: 'content' },
  { key: 'user.code', label: '用户代号', group: 'content' },
  { key: 'user.url', label: '用户主页地址', group: 'content' },
  { key: 'user.urlEnc', label: '用户主页地址（编码）', group: 'content' },
  { key: 'collection.id', label: '合集 ID（数字）', group: 'content' },
  { key: 'collection.code', label: '合集代号', group: 'content' },
  { key: 'collection.url', label: '合集页面地址', group: 'content' },
]

export const REMOTE_VARIABLE_GROUPS: { key: RemoteVariableGroup; label: string }[] = [
  { key: 'page', label: '页面' },
  { key: 'platform', label: '平台' },
  { key: 'content', label: '内容' },
]

const VARIABLE_INDEX = new Map<string, string>()
REMOTE_VARIABLES.forEach((item) => {
  VARIABLE_INDEX.set(item.key, item.key)
  item.alias?.forEach((alias) => VARIABLE_INDEX.set(alias, item.key))
})

export function remoteVariableLabel(key: string): string {
  return REMOTE_VARIABLES.find((item) => item.key === key)?.label || key
}

const STRONG_KEYS = new Set([
  'video_url',
  'play_url',
  'mp4',
  'm3u8',
  'stream_url',
  'masterurl',
  'download_url',
  'play',
  'video',
  'hd',
  'sd',
  'urls',
])
const WEAK_KEYS = new Set(['url', 'src', 'link'])
const META_KEYS = new Set(['title', 'desc', 'description', 'cover', 'poster', 'author', 'nickname', 'name', 'avatar'])
const PLATFORM_HOSTS = platformHosts()

function targetUrl(target: string | RemoteTarget): string {
  return typeof target === 'string' ? target : target.url || target.pageUrl || target.canonical || ''
}

function targetId(target: string | RemoteTarget): string {
  if (typeof target !== 'string' && target.id) return target.id
  return platformOf(targetUrl(target))?.id || ''
}

function targetPlatform(target: string | RemoteTarget): PlatformId | null {
  if (typeof target !== 'string' && target.platform) return target.platform
  return platformOf(targetUrl(target))?.platform.id || null
}

function encode(value: string): string {
  return value ? encodeURIComponent(value) : ''
}

/** UTF-8 安全的 Base64：TextEncoder 分块后 btoa，避免中文/emoji 乱码。 */
function base64(value: string): string {
  if (!value) return ''
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

function hostOf(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function pathOf(value: string): string {
  try {
    return new URL(value).pathname
  } catch {
    return ''
  }
}

/** 把目标上下文摊平成变量表；取不到的值统一为空串。 */
export function remoteValues(target: string | RemoteTarget): Record<string, string> {
  const url = targetUrl(target).trim()
  const hit = platformOf(url)
  const canonical = (typeof target === 'string' ? '' : target.canonical || '') || hit?.canonical || url
  const platform = targetPlatform(target)
  const video = contentIds(platform, targetId(target))
  const user = entityIds(platform, typeof target === 'string' ? '' : target.userId || '', 'user')
  const collection = entityIds(platform, typeof target === 'string' ? '' : target.collectionId || '', 'collection')
  const code = (typeof target === 'string' ? '' : target.platformCode || '') || platform || ''
  const userUrl = typeof target === 'string' ? '' : target.userUrl || ''
  return {
    'page.url': url,
    'page.urlEnc': encode(url),
    'page.urlBase64': base64(url),
    'page.canonical': canonical,
    'page.canonicalEnc': encode(canonical),
    'page.host': hostOf(url),
    'page.path': pathOf(url),
    'page.share': typeof target === 'string' ? '' : target.share || '',
    'platform.id': platform || '',
    'platform.code': code,
    'video.id': video.id,
    'video.code': video.code,
    'user.id': user.id,
    'user.code': user.code,
    'user.url': userUrl,
    'user.urlEnc': encode(userUrl),
    'collection.id': collection.id,
    'collection.code': collection.code,
    'collection.url': typeof target === 'string' ? '' : target.collectionUrl || '',
  }
}

export type RemoteResolved = {
  url: string
  /** 已知但取不到值的变量（替换为空串）。 */
  missing: string[]
  /** 模板里不认识的变量（保留原样，由调用方决定是否报错）。 */
  unknown: string[]
}

/**
 * 单次正则查表替换，避免链式 split 时 {platform} 误伤 {platform.code}。
 * 未知变量保留原样并记录，已知无值替换为空串并记录。
 */
export function resolveRemoteTemplate(template: string, target: string | RemoteTarget): RemoteResolved {
  const values = remoteValues(target)
  const missing = new Set<string>()
  const unknown = new Set<string>()
  const url = String(template || '').replace(/\{([A-Za-z][\w.]*)\}/g, (match, raw: string) => {
    const key = VARIABLE_INDEX.get(raw)
    if (!key) {
      unknown.add(raw)
      return match
    }
    const value = values[key] || ''
    if (!value) missing.add(key)
    return value
  })
  return { url, missing: [...missing], unknown: [...unknown] }
}

/** 替换模板并校验结果；未知变量与非法协议直接报错。 */
export function buildRemoteUrl(template: string, target: string | RemoteTarget): string {
  const source = String(template || '').trim()
  if (!source) throw new ParseError('parse', '解析源 URL 模板为空')
  const pageUrl = targetUrl(target).trim()
  if (!pageUrl) throw new ParseError('unsupported', '没有可发送给解析源的目标链接')
  const resolved = resolveRemoteTemplate(source, target)
  if (resolved.unknown.length) {
    throw new ParseError('parse', '未知变量 {' + resolved.unknown.join('}、{') + '}')
  }
  try {
    const parsed = new URL(resolved.url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol')
    return parsed.href
  } catch {
    throw new ParseError('parse', '解析源 URL 模板无效')
  }
}

export function parseRemoteHeaders(input?: string | Record<string, string>): Record<string, string> {
  if (!input) return {}
  let value: unknown = input
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input)
    } catch {
      throw new ParseError('parse', '解析源请求头不是合法 JSON')
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ParseError('parse', '解析源请求头必须是 JSON 对象')
  }
  const out: Record<string, string> = {}
  Object.entries(value).forEach(([key, item]) => {
    if (!key.trim() || typeof item !== 'string') {
      throw new ParseError('parse', '解析源请求头的键和值都必须是字符串')
    }
    out[key] = item
  })
  return out
}

function mediaUrl(input: unknown): string {
  let text = decodeEntities(String(input || '')).trim()
  if (!text) return ''
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    text = text.slice(1, -1).trim()
  }
  const candidate = text.startsWith('//') ? 'https:' + text : text
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return url.href
  } catch {
    return ''
  }
}

function hostMatches(hostname: string, hosts: string[]): boolean {
  const host = hostname.toLowerCase()
  return hosts.some((item) => host === item || host.endsWith('.' + item))
}

function isPlatformPage(input: string, target: string | RemoteTarget): boolean {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return true
  }
  const page = targetUrl(target)
  if (page && input === page) return true
  if (!page) return hostMatches(url.hostname, PLATFORM_HOSTS)
  try {
    return hostMatches(url.hostname, PLATFORM_HOSTS) || hostMatches(url.hostname, [new URL(page).hostname])
  } catch {
    return hostMatches(url.hostname, PLATFORM_HOSTS)
  }
}

function kindOf(rawUrl: string, hint: string): MediaKind {
  const path = new URL(rawUrl).pathname.toLowerCase()
  if (/\.(?:jpe?g|png|webp|gif|avif)$/i.test(path)) return 'image'
  if (/\.(?:mp3|m4a|aac|ogg|wav|flac)$/i.test(path)) return 'audio'
  if (/m3u8|mpd/i.test(hint)) return 'video'
  return 'video'
}

function qualityOf(hint: string): MediaTrack['quality'] {
  const label = /^hd$/i.test(hint) ? '高清' : /^sd$/i.test(hint) ? '标清' : hint ? hint.toUpperCase() : '原画'
  return { label }
}

type QueueItem = { value: unknown; depth: number; strength: 'none' | 'strong' | 'weak' | 'ignore'; hint: string }

function enqueue(queue: QueueItem[], value: unknown, depth: number, strength: QueueItem['strength'], hint = '') {
  if (depth <= 8) queue.push({ value, depth, strength, hint })
}

/**
 * 从纯文本或任意 JSON 形状里挖媒体直链。对象/数组最多 BFS 8 层，强字段可信，
 * url/src/link 这类弱字段会排除目标平台域名，避免把分享页本身误当直链。
 */
export function parseRemotePayload(payload: unknown, target: string | RemoteTarget = ''): RemotePayload {
  const targetValue = target || ''
  const queue: QueueItem[] = [{ value: payload, depth: 0, strength: typeof payload === 'string' ? 'strong' : 'none', hint: '' }]
  const seen = new WeakSet<object>()
  const tracks: MediaTrack[] = []
  const taken = new Set<string>()
  const meta: Record<string, string> = {}

  const addTrack = (value: unknown, strength: QueueItem['strength'], hint: string) => {
    const url = mediaUrl(value)
    if (!url || taken.has(url)) return
    if (strength === 'weak' && isPlatformPage(url, targetValue)) return
    taken.add(url)
    tracks.push({
      id: 'remote-' + (tracks.length + 1),
      kind: kindOf(url, hint),
      url,
      quality: qualityOf(hint),
      watermark: 'maybe',
      source: 'remote',
    })
  }

  while (queue.length) {
    const item = queue.shift()!
    if (item.depth > 8) continue
    const value = item.value
    if (typeof value === 'string') {
      if (item.strength === 'strong' || item.strength === 'weak') addTrack(value, item.strength, item.hint)
      else if (item.strength === 'none') addTrack(value, 'weak', item.hint)
      continue
    }
    if (!value || typeof value !== 'object') continue
    if (seen.has(value)) continue
    seen.add(value)

    if (Array.isArray(value)) {
      const strength = item.strength === 'none' ? 'weak' : item.strength
      value.forEach((child) => enqueue(queue, child, item.depth + 1, strength, item.hint))
      continue
    }

    Object.entries(value as Record<string, unknown>).forEach(([rawKey, child]) => {
      const key = rawKey.toLowerCase()
      if (META_KEYS.has(key) && !meta[key]) {
        if (typeof child === 'string' && child.trim()) meta[key] = decodeEntities(child.trim())
        else if (child && typeof child === 'object') {
          const record = child as Record<string, unknown>
          const nested = record.name || record.nickname || record.value || record.url
          if (typeof nested === 'string' && nested.trim()) meta[key] = decodeEntities(nested.trim())
        }
      }

      let strength: QueueItem['strength'] = item.strength
      let hint = item.hint
      if (STRONG_KEYS.has(key)) {
        strength = 'strong'
        hint = key
      } else if (item.strength !== 'strong' && WEAK_KEYS.has(key)) {
        strength = 'weak'
        hint = key
      } else if (META_KEYS.has(key)) {
        strength = 'ignore'
      }
      enqueue(queue, child, item.depth + 1, strength, hint)
    })
  }

  if (!tracks.length) throw new ParseError('notfound', '解析源未返回可用媒体直链')
  return {
    title: meta.title || '',
    desc: meta.desc || meta.description || '',
    cover: mediaUrl(meta.cover || meta.poster || ''),
    author: meta.author || meta.nickname || meta.name || '',
    tracks,
  }
}

async function requestRemote(target: string | RemoteTarget, options: RemoteOptions): Promise<HttpResult> {
  const http = options.http || createHttp({ retry: 0 })
  const request: HttpOptions = {
    method: 'GET',
    url: buildRemoteUrl(options.template, target),
    headers: parseRemoteHeaders(options.headers),
    timeout: options.timeout ?? 15000,
    retry: 0,
    signal: options.signal,
    cacheTtl: 0,
    /** 第三方接口默认匿名，避免管理器把平台 Cookie 带给它。 */
    anonymous: true,
  }
  return http.request(request)
}

function payloadOf(result: HttpResult): unknown {
  const text = String(result.text || '').trim()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function ensureSuccess(result: HttpResult): void {
  if (result.status < 200 || result.status >= 300) {
    throw new ParseError('network', '解析源请求失败（HTTP ' + result.status + '）', { status: result.status })
  }
}

function remoteInfo(target: string | RemoteTarget, payload: RemotePayload): MediaInfo {
  const platform = targetPlatform(target)
  if (!platform) throw new ParseError('unsupported', '无法识别解析源结果的平台')
  const meta = platformMeta(platform)
  const pageUrl = targetUrl(target)
  const group = {
    id: 'remote-group',
    label: '',
    kind: payload.tracks[0]?.kind || 'video',
    index: 1,
  } as const
  return normalizeMediaInfo({
    platform,
    platformName: typeof target === 'string' ? meta.name : target.platformName || meta.name,
    category: typeof target === 'string' ? meta.category : target.category || meta.category,
    kind: payload.tracks.every((track) => track.kind === 'image')
      ? 'image'
      : payload.tracks.some((track) => track.kind === 'image') && payload.tracks.some((track) => track.kind === 'video')
        ? 'mixed'
        : 'video',
    id: targetId(target),
    title: payload.title || targetId(target) || meta.name,
    author: payload.author,
    avatar: '',
    cover: payload.cover,
    desc: payload.desc,
    duration: 0,
    publishedAt: 0,
    pageUrl,
    canonicalUrl: (typeof target === 'string' ? undefined : target.canonical) || platformOf(pageUrl)?.canonical || pageUrl,
    groups: [group],
    tracks: payload.tracks.map((track) => ({ ...track, group })),
    stats: { play: 0, like: 0, comment: 0, share: 0 },
    notice: '',
    fetchedBy: 'remote',
    fetchedAt: Date.now(),
  }, {
    platform,
    platformName: typeof target === 'string' ? meta.name : target.platformName || meta.name,
    category: typeof target === 'string' ? meta.category : target.category || meta.category,
    id: targetId(target),
    pageUrl,
    canonicalUrl: (typeof target === 'string' ? undefined : target.canonical) || pageUrl,
    fetchedBy: 'remote',
  })
}

/** 请求解析源并转成主流水线可直接使用的 MediaInfo。 */
export async function remoteParse(target: string | RemoteTarget, options: RemoteOptions): Promise<MediaInfo> {
  if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
  const result = await requestRemote(target, options)
  if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
  ensureSuccess(result)
  return remoteInfo(target, parseRemotePayload(payloadOf(result), target))
}

export type RemoteSourceOption = {
  id: string
  name: string
  template: string
  headers?: string
  timeout?: number
  enabled?: boolean
  /** null / undefined = 全部平台。 */
  platforms?: PlatformId[] | null
  /** 平台 → 自定义代号；缺失回落内部平台 ID。 */
  codes?: Partial<Record<PlatformId, string>>
}

export type RemoteAttempt = {
  id: string
  name: string
  ok: boolean
  duration: number
  error?: ParseError
}

export type RemoteRunOptions = {
  enabled?: boolean
  sources: RemoteSourceOption[]
  budget?: number
  share?: string
  http?: HttpClient
  signal?: AbortSignal
}

export type RemoteRunResult =
  | { ok: true; info: MediaInfo; attempts: RemoteAttempt[] }
  | { ok: false; attempts: RemoteAttempt[]; error: ParseError }

/** 全部解析源的总耗时上限，避免 N 个源串行拖到几分钟。 */
export const REMOTE_BUDGET = 45000

/** 按启用状态、平台范围与模板非空筛出本次可用的解析源，保持配置顺序。 */
export function usableRemoteSources(hit: PlatformHit, sources: RemoteSourceOption[]): RemoteSourceOption[] {
  return sources.filter((source) => (
    source.enabled !== false
    && !!String(source.template || '').trim()
    && (source.platforms == null || source.platforms.includes(hit.platform.id))
  ))
}

function summarizeAttempts(attempts: RemoteAttempt[]): string {
  const failed = attempts.filter((item) => !item.ok)
  if (!failed.length) return '没有可用的解析源'
  const detail = failed.slice(0, 3)
    .map((item) => item.name + '（' + (item.error?.message || '失败') + '）')
    .join('；')
  const more = failed.length > 3 ? '；等 ' + failed.length + ' 个' : ''
  return '全部 ' + failed.length + ' 个解析源失败：' + detail + more
}

/**
 * 按顺序尝试解析源：单个源失败继续下一个，取消立即停止，超预算记 timeout。
 * 全失败时返回聚合错误与每个源的尝试记录，由调用层决定如何呈现。
 */
export async function runRemoteSources(hit: PlatformHit, options: RemoteRunOptions): Promise<RemoteRunResult> {
  const attempts: RemoteAttempt[] = []
  if (options.enabled === false) {
    return { ok: false, attempts, error: new ParseError('parse', '解析源未启用') }
  }
  const sources = usableRemoteSources(hit, options.sources)
  if (!sources.length) {
    return { ok: false, attempts, error: new ParseError('parse', '没有可用的解析源') }
  }

  const base: RemoteTarget = {
    url: hit.pageUrl,
    id: hit.id,
    platform: hit.platform.id,
    platformName: hit.platform.name,
    category: hit.platform.category,
    canonical: hit.canonical,
    share: options.share,
    ...(hit.userId ? { userId: hit.userId } : {}),
    ...(hit.userUrl ? { userUrl: hit.userUrl } : {}),
    ...(hit.collectionId ? { collectionId: hit.collectionId } : {}),
    ...(hit.collectionUrl ? { collectionUrl: hit.collectionUrl } : {}),
  }
  const deadline = Date.now() + (options.budget ?? REMOTE_BUDGET)

  for (const source of sources) {
    if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
    const remaining = deadline - Date.now()
    if (remaining <= 0) {
      attempts.push({
        id: source.id,
        name: source.name,
        ok: false,
        duration: 0,
        error: new ParseError('network', '解析源总耗时超出预算'),
      })
      break
    }
    const started = Date.now()
    try {
      const info = await remoteParse(
        { ...base, platformCode: source.codes?.[hit.platform.id] || hit.platform.id },
        {
          template: source.template,
          headers: source.headers,
          timeout: Math.min(source.timeout ?? 15000, remaining),
          http: options.http,
          signal: options.signal,
        },
      )
      attempts.push({ id: source.id, name: source.name, ok: true, duration: Date.now() - started })
      return { ok: true, info, attempts }
    } catch (error) {
      const parsed = errorOf(error)
      if (parsed.code === 'canceled' || options.signal?.aborted) throw parsed
      attempts.push({
        id: source.id,
        name: source.name,
        ok: false,
        duration: Date.now() - started,
        error: parsed,
      })
    }
  }

  const last = [...attempts].reverse().find((item) => !item.ok)?.error || null
  const error = new ParseError('parse', summarizeAttempts(attempts), {
    status: last?.status,
    hint: attempts.filter((item) => !item.ok).map((item) => item.name + '：' + (item.error?.message || '失败')).join('；'),
  })
  return { ok: false, attempts, error }
}

/** 解析源测试：不写结果，返回状态、耗时、命中 host/kind 与前 300 字原文。 */
export async function testRemote(target: string | RemoteTarget, options: RemoteOptions): Promise<RemoteTestResult> {
  const started = Date.now()
  let status = 0
  let preview = ''
  try {
    const result = await requestRemote(target, options)
    status = result.status
    preview = String(result.text || '').slice(0, 300)
    ensureSuccess(result)
    const payload = parseRemotePayload(payloadOf(result), target)
    let host = ''
    try {
      host = new URL(payload.tracks[0].url).hostname
    } catch {
      /* parseRemotePayload 已保证 URL 合法 */
    }
    return {
      ok: true,
      status,
      duration: Date.now() - started,
      host,
      kind: payload.tracks[0].kind,
      preview,
      error: null,
    }
  } catch (error) {
    const parsed = errorOf(error)
    return {
      ok: false,
      status: status || parsed.status,
      duration: Date.now() - started,
      host: '',
      kind: 'unknown',
      preview,
      error: parsed,
    }
  }
}
