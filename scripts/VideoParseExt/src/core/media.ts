import { PLATFORMS, platformOf } from './registry'
import { ParseError } from './types'
import type {
  MediaInfo,
  MediaKind,
  MediaTrack,
  PlatformCategory,
  PlatformId,
  TrackGroup,
  TrackQuality,
} from './types'

export type QualityPreference = 'origin' | '1080' | '720' | 'audio'
export type PickBestOptions = { quality?: QualityPreference; preferNoWatermark?: boolean }

const KIND_LABEL: Record<MediaKind, string> = { video: '视频', audio: '音频', image: '图片' }
const EXTENSIONS: Record<MediaKind, string> = { video: 'mp4', audio: 'mp3', image: 'jpg' }
const MEDIA_EXTENSIONS: Record<string, MediaKind> = {
  mp4: 'video', m4v: 'video', mov: 'video', webm: 'video', mkv: 'video',
  mp3: 'audio', m4a: 'audio', aac: 'audio', ogg: 'audio', wav: 'audio', flac: 'audio',
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image', avif: 'image',
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function finite(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : 0
}

function epochMs(value: unknown): number {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return 0
  const ms = number < 1e11 ? number * 1000 : number
  return ms >= 1e11 ? ms : 0
}

/** 只替换已知安全模式，查询参数原样保留。 */
export function deWatermark(url: string, _platform?: PlatformId): string {
  const value = String(url || '')
  try {
    const target = new URL(value)
    target.pathname = target.pathname.replace(/\/playwm(?=\/|$)/g, '/play')
    const query = target.search.slice(1).replace(/(^|&)watermark=1(?=&|$)/g, '$1watermark=0')
    target.search = query
    return target.href
  } catch {
    return value
  }
}

export function isWatermarked(url: string, _platform?: PlatformId): boolean {
  try {
    const target = new URL(url)
    return /\/playwm(?:\/|$)/.test(target.pathname) || /(?:^|&)watermark=1(?:&|$)/.test(target.search.slice(1))
  } catch {
    return false
  }
}

function labelScore(label: string): number {
  if (/原画|origin|source/i.test(label)) return Infinity
  const scaled = /(\d+(?:\.\d+)?)\s*k/i.exec(label)
  if (scaled) return Number(scaled[1]) * 1000
  const number = /(\d+(?:\.\d+)?)/.exec(label)
  return number ? Number(number[1]) : 0
}

function compareQuality(a: MediaTrack, b: MediaTrack): number {
  const aLabel = labelScore(a.quality.label)
  const bLabel = labelScore(b.quality.label)
  if (aLabel !== bLabel) return aLabel > bLabel ? -1 : 1
  const aSize = a.quality.height || a.quality.width || 0
  const bSize = b.quality.height || b.quality.width || 0
  if (aSize !== bSize) return aSize > bSize ? -1 : 1
  const aBitrate = a.quality.bitrate || 0
  const bBitrate = b.quality.bitrate || 0
  if (aBitrate !== bBitrate) return aBitrate > bBitrate ? -1 : 1
  return 0
}

function betterTrack(a: MediaTrack, b: MediaTrack): MediaTrack {
  if (a.watermark !== b.watermark) return a.watermark === 'none' ? a : b
  return compareQuality(a, b) <= 0 ? a : b
}

function dedupeKey(url: string): string {
  try {
    const target = new URL(url)
    target.searchParams.delete('watermark')
    return target.href
  } catch {
    return url
  }
}

/** 按去水印后的直链去重；重复项保留更清晰、优先无水印的一条。 */
export function dedupeTracks(tracks: readonly MediaTrack[]): MediaTrack[] {
  const unique = new Map<string, MediaTrack>()
  tracks.forEach((track) => {
    if (!track.url) return
    const url = deWatermark(track.url)
    const candidate = url === track.url
      ? track
      : { ...track, url, watermark: track.watermark === 'maybe' ? 'none' as const : track.watermark }
    const key = dedupeKey(url)
    const previous = unique.get(key)
    unique.set(key, previous ? betterTrack(previous, candidate) : candidate)
  })
  return [...unique.values()]
}

function groupKey(track: MediaTrack): string {
  return track.group?.id || ''
}

/** 分组内按清晰度降序；图片位置与原顺序不变。 */
export function sortTracks(tracks: readonly MediaTrack[]): MediaTrack[] {
  const out = [...tracks]
  const keys = [...new Set(out.map(groupKey))]
  keys.forEach((key) => {
    const slots: number[] = []
    const media: MediaTrack[] = []
    out.forEach((track, index) => {
      if (groupKey(track) === key && track.kind !== 'image') {
        slots.push(index)
        media.push(track)
      }
    })
    media.sort(compareQuality)
    slots.forEach((slot, index) => { out[slot] = media[index] })
  })
  return out
}

function bestOf(tracks: readonly MediaTrack[]): MediaTrack | null {
  let best: MediaTrack | null = null
  tracks.forEach((track) => {
    if (!best || compareQuality(track, best) < 0) best = track
  })
  return best
}

export function pickBest(
  tracks: readonly MediaTrack[],
  options: PickBestOptions | QualityPreference = {},
  preferNoWatermark = true,
): MediaTrack | null {
  const config = typeof options === 'string' ? { quality: options, preferNoWatermark } : options
  const quality = config.quality || 'origin'
  let candidates = tracks.filter((track) => track.kind !== 'image' && !!track.url)
  if (quality === 'audio') {
    candidates = candidates.filter((track) => track.kind === 'audio')
  } else {
    const video = candidates.filter((track) => track.kind === 'video')
    if (video.length) candidates = video
  }
  if (config.preferNoWatermark !== false && candidates.some((track) => track.watermark === 'none')) {
    candidates = candidates.filter((track) => track.watermark === 'none')
  }
  if (quality === 'origin' || quality === 'audio') return bestOf(candidates)

  const target = Number(quality)
  const sized = candidates.filter((track) => {
    const score = track.quality.height || track.quality.width || labelScore(track.quality.label)
    return Number.isFinite(score)
  })
  if (!sized.length) return bestOf(candidates)
  const within = sized.filter((track) => (track.quality.height || track.quality.width || labelScore(track.quality.label)) <= target)
  return bestOf(within.length ? within : sized)
}

function validKind(value: unknown): value is MediaKind {
  return value === 'video' || value === 'audio' || value === 'image'
}

/** 平铺 tracks 折为展示分组；无分组信息时视为同一媒体。 */
export function groupTracks(tracks: readonly MediaTrack[]): TrackGroup[] {
  const found = new Map<string, TrackGroup>()
  tracks.forEach((track) => {
    const id = track.group?.id || 'default'
    if (found.has(id)) return
    found.set(id, {
      id,
      label: track.group?.label || KIND_LABEL[track.kind],
      kind: track.group && validKind(track.group.kind) ? track.group.kind : track.kind,
      index: track.group?.index || 1,
    })
  })
  const groups = [...found.values()]
  return groups.map((group, index) => {
    const base = String(group.label || '').trim().replace(/\s+\d+(?:\s*\/\s*\d+)?$/, '') || KIND_LABEL[group.kind]
    return {
      ...group,
      label: groups.length > 1 ? `${base} ${index + 1}/${groups.length}` : base,
      index: index + 1,
    }
  })
}

export type FileNameInfo = Partial<Pick<MediaInfo,
  'id' | 'title' | 'author' | 'platform' | 'platformName' | 'publishedAt' | 'fetchedAt'
>>

function extensionFor(track?: MediaTrack): string {
  if (track) {
    try {
      const extension = /\.([a-z0-9]{2,5})$/i.exec(new URL(track.url).pathname)?.[1]?.toLowerCase() || ''
      if (MEDIA_EXTENSIONS[extension]) return extension
    } catch {
      /* 使用媒体类型兜底 */
    }
  }
  return EXTENSIONS[track?.kind || 'video']
}

function localDate(value: number): string {
  const date = new Date(value || Date.now())
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
}

export function fileNameFor(info: FileNameInfo, track?: MediaTrack | string, template = '{author}-{title}'): string {
  const media = typeof track === 'string' ? undefined : track
  const pattern = typeof track === 'string' ? track : template
  const ext = extensionFor(media)
  const values: Record<string, string> = {
    author: text(info.author),
    title: text(info.title),
    platform: text(info.platform),
    platformName: text(info.platformName),
    quality: text(media?.quality.label),
    kind: media?.kind || '',
    id: text(info.id) || text(media?.id),
    index: media?.group ? String(media.group.index) : '',
    date: localDate(info.publishedAt || info.fetchedAt || 0),
    ext,
  }
  const clean = (value: string) => value.normalize('NFKC')
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([-_])/g, '$1')
    .replace(/^[-. ]+|[-. ]+$/g, '')
  let name = clean(pattern.replace(/\{(\w+)\}/g, (_match, key: string) => values[key] ?? ''))
  if (!name) name = clean(text(info.title) || text(info.id) || text(media?.id) || 'media')
  const stem = name.split('.', 1)[0]
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem)) name = '_' + name
  if (name.length > 180) name = name.slice(0, 180).replace(/[. ]+$/, '')
  return name.toLowerCase().endsWith('.' + ext) ? name : `${name}.${ext}`
}

/** 从常见过期参数读取 ms epoch；未知参数与非法值返回 0。 */
export function readExpiry(url: string): number {
  try {
    const target = new URL(url)
    const keys = new Set(['expire', 'expires', 'expiry', 'exp', 'deadline', 'expireat', 'expiresat', 'xexpires', 'expiration'])
    for (const [key, value] of target.searchParams) {
      if (!keys.has(key.toLowerCase().replace(/[_-]/g, ''))) continue
      const raw = value.trim()
      const numeric = /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : NaN
      const ms = Number.isFinite(numeric) ? epochMs(numeric) : Date.parse(raw)
      if (Number.isFinite(ms) && ms >= 1e11) return ms
    }
  } catch {
    /* 未知链接没有过期时间 */
  }
  return 0
}

export type MediaInfoContext = {
  platform?: PlatformId
  platformName?: string
  category?: PlatformCategory
  id?: string
  url?: string
  pageUrl?: string
  canonical?: string
  canonicalUrl?: string
  target?: { id?: string; url?: string; canonical?: string }
  fetchedBy?: 'local' | 'remote'
}

function normalizeHeaders(value: unknown): Record<string, string> | undefined {
  const source = record(value)
  const headers: Record<string, string> = {}
  Object.entries(source).forEach(([key, item]) => {
    if (key && typeof item === 'string' && !/^(?:cookie|host|content-length)$/i.test(key)) headers[key] = item
  })
  return Object.keys(headers).length ? headers : undefined
}

function normalizeGroup(value: unknown, fallback: MediaKind): TrackGroup | null {
  const source = record(value)
  const id = text(source.id)
  if (!id) return null
  return {
    id,
    label: text(source.label) || KIND_LABEL[fallback],
    kind: validKind(source.kind) ? source.kind : fallback,
    index: Math.max(1, Math.floor(finite(source.index) || 1)),
  }
}

export function mediaKindFromUrl(url: string): MediaKind | null {
  try {
    const target = new URL(url)
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return null
    const extension = /\.([a-z0-9]{2,5})$/i.exec(target.pathname)?.[1]?.toLowerCase() || ''
    if (extension === 'm3u8' || extension === 'mpd') return 'video'
    const format = (target.searchParams.get('format') || '').toLowerCase()
    if (format === 'm3u8' || format === 'applempegurl' || format === 'mpd' || format === 'dash') return 'video'
    return MEDIA_EXTENSIONS[extension] || null
  } catch {
    return null
  }
}

function inferKind(url: string): MediaKind {
  return mediaKindFromUrl(url) || 'video'
}

function normalizeTrack(value: unknown, index: number, fetchedBy: 'local' | 'remote'): MediaTrack | null {
  const source = record(value)
  const rawUrl = text(source.url)
  if (!rawUrl) return null
  let kind = validKind(source.kind) ? source.kind : 'video'
  try {
    const target = new URL(rawUrl)
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return null
    if (source.kind === undefined) kind = inferKind(rawUrl)
  } catch {
    return null
  }
  const quality = record(source.quality)
  const normalizedQuality: TrackQuality = { label: text(quality.label) || text(source.quality) || KIND_LABEL[kind] }
  const width = finite(quality.width)
  const height = finite(quality.height)
  const bitrate = finite(quality.bitrate)
  if (width) normalizedQuality.width = width
  if (height) normalizedQuality.height = height
  if (bitrate) normalizedQuality.bitrate = bitrate
  if (typeof quality.codec === 'string' && quality.codec.trim()) normalizedQuality.codec = quality.codec.trim()
  const url = deWatermark(rawUrl)
  return {
    id: text(source.id) || `track-${index + 1}`,
    kind,
    url,
    group: normalizeGroup(source.group, kind) || undefined,
    quality: normalizedQuality,
    headers: normalizeHeaders(source.headers),
    expiresAt: epochMs(source.expiresAt) || readExpiry(url),
    watermark: url !== rawUrl ? 'none' : source.watermark === 'maybe' || source.watermark === 'none'
      ? source.watermark
      : isWatermarked(url) ? 'maybe' : 'none',
    source: source.source === 'local' || source.source === 'remote' ? source.source : fetchedBy,
  }
}

function inferredKind(tracks: readonly MediaTrack[], current: unknown): MediaInfo['kind'] {
  if (current === 'video' || current === 'image' || current === 'mixed' || current === 'unknown') return current
  const kinds = new Set(tracks.map((track) => track.kind))
  if (kinds.has('video') && kinds.has('image')) return 'mixed'
  if (kinds.has('image')) return 'image'
  if (kinds.has('video') || kinds.has('audio')) return 'video'
  return 'unknown'
}

/** 清洗适配器 / 解析源数据，并统一去重、排序、分组与过期时间。 */
export function normalizeMediaInfo(
  input: unknown,
  context: MediaInfoContext | PlatformId = {},
  fallback: MediaInfoContext = {},
): MediaInfo {
  const source = record(input)
  const options = typeof context === 'string' ? { ...fallback, platform: context } : { ...fallback, ...context }
  const target = options.target || {}
  const pageUrl = text(source.pageUrl) || text(options.pageUrl) || text(options.url) || text(target.url)
  const sourcePlatform = record(source.platform).id || source.platform
  const contextPlatform = PLATFORMS.some((item) => item.id === options.platform) ? options.platform : undefined
  const inputPlatform = PLATFORMS.some((item) => item.id === sourcePlatform) ? sourcePlatform as PlatformId : undefined
  const platform = inputPlatform || contextPlatform || platformOf(pageUrl)?.platform.id
  if (!platform) throw new ParseError('parse', '无法识别媒体平台')
  const meta = PLATFORMS.find((item) => item.id === platform)!
  const category = source.category === 'long' || source.category === 'short' || source.category === 'social'
    ? source.category
    : options.category || meta.category
  const fetchedBy = source.fetchedBy === 'local' || source.fetchedBy === 'remote' ? source.fetchedBy : options.fetchedBy || 'local'
  const rawTracks = Array.isArray(source.tracks) ? source.tracks : []
  let tracks = dedupeTracks(rawTracks
    .map((track, index) => normalizeTrack(track, index, fetchedBy))
    .filter((track): track is MediaTrack => track !== null))
  tracks = sortTracks(tracks)
  const groups = groupTracks(tracks)
  const byId = new Map(groups.map((group) => [group.id, group]))
  tracks = tracks.map((track) => ({ ...track, group: track.group ? byId.get(track.group.id) : byId.get('default') }))
  const stats = record(source.stats)
  const hit = platformOf(pageUrl)
  const pageKind = source.pageKind === 'user' || source.pageKind === 'collection' || source.pageKind === 'work'
    ? source.pageKind
    : hit?.pageKind || 'work'
  const user = record(source.user)
  const collection = record(source.collection)
  const works = Array.isArray(source.works)
    ? source.works.map((value) => {
        const item = record(value)
        return {
          id: text(item.id),
          title: text(item.title),
          url: text(item.url),
          playerUrl: text(item.playerUrl),
          cover: text(item.cover),
          author: text(item.author),
          duration: finite(item.duration),
        }
      }).filter((item) => item.id && item.url)
    : undefined
  return {
    platform,
    platformName: text(source.platformName) || text(options.platformName) || meta.name,
    category,
    kind: inferredKind(tracks, source.kind),
    id: text(source.id) || text(options.id) || text(target.id) || hit?.id || '',
    title: text(source.title),
    author: text(source.author),
    avatar: text(source.avatar),
    cover: text(source.cover),
    desc: text(source.desc),
    duration: finite(source.duration),
    publishedAt: epochMs(source.publishedAt),
    pageUrl,
    canonicalUrl: text(source.canonicalUrl) || text(options.canonicalUrl) || text(options.canonical) || text(target.canonical) || pageUrl,
    pageKind,
    ...(user.id || user.name || user.url ? {
      user: {
        id: text(user.id),
        name: text(user.name),
        bio: text(user.bio),
        url: text(user.url),
        avatar: text(user.avatar),
      },
    } : {}),
    ...(collection.id || collection.name || collection.url ? {
      collection: {
        id: text(collection.id),
        name: text(collection.name),
        url: text(collection.url),
        desc: text(collection.desc),
      },
    } : {}),
    ...(works ? { works } : {}),
    ...(text(source.playerUrl) ? { playerUrl: text(source.playerUrl) } : {}),
    groups,
    tracks,
    stats: {
      play: finite(stats.play),
      like: finite(stats.like),
      comment: finite(stats.comment),
      share: finite(stats.share),
    },
    notice: text(source.notice),
    fetchedBy,
    fetchedAt: epochMs(source.fetchedAt) || Date.now(),
  }
}
