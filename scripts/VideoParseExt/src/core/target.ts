import { firstLink } from './link'
import { isWatermarked, mediaKindFromUrl, normalizeMediaInfo } from './media'
import { platformOf, type PlatformHit } from './registry'
import { ParseError, type MediaInfo, type MediaTrack } from './types'

export const PARSE_VARIABLES = [
  'page.url',
  'page.urlEnc',
  'page.host',
  'page.path',
  'player.url',
  'player.urlEnc',
  'media.url',
  'media.urlEnc',
  'media.title',
  'video.id',
  'user.id',
  'user.url',
  'work.id',
  'work.url',
  'work.playerUrl',
  'collection.id',
  'collection.url',
  'platform.id',
  'platform.name',
] as const

export type ParseVariableKey = typeof PARSE_VARIABLES[number]
export type ParseVariables = Record<ParseVariableKey, string>

export type ParseVariableContext = {
  pageUrl: string
  hit: PlatformHit | null
  playerUrl?: string
  track?: MediaTrack | null
  info?: Partial<MediaInfo> | null
}

export type DirectMediaContext = ParseVariableContext & { title?: string }

export const PARSE_VARIABLE_LABELS: Record<ParseVariableKey, string> = {
  'page.url': '当前页面地址',
  'page.urlEnc': '当前页面地址（编码）',
  'page.host': '当前页面域名',
  'page.path': '当前页面路径',
  'player.url': '当前播放地址',
  'player.urlEnc': '当前播放地址（编码）',
  'media.url': '已获取媒体地址',
  'media.urlEnc': '已获取媒体地址（编码）',
  'media.title': '已获取媒体标题',
  'video.id': '平台内容 ID',
  'user.id': '用户 ID',
  'user.url': '用户主页地址',
  'work.id': '作品 ID',
  'work.url': '作品页面地址',
  'work.playerUrl': '作品播放地址',
  'collection.id': '合集 ID',
  'collection.url': '合集页面地址',
  'platform.id': '平台 ID',
  'platform.name': '平台名称',
}

function httpUrl(value: unknown): string {
  const raw = typeof value === 'string' ? value.trim() : ''
  try {
    const url = new URL(raw)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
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

export function playbackUrlFrom(videos: readonly HTMLVideoElement[]): string {
  for (const video of videos) {
    const current = httpUrl(video.currentSrc)
    if (current) return current
    const source = httpUrl(video.getAttribute('src'))
    if (source) return source
    for (const item of video.querySelectorAll('source')) {
      const url = httpUrl(item.getAttribute('src'))
      if (url) return url
    }
  }
  return ''
}

export function readPlaybackUrl(doc: Document = document): string {
  return playbackUrlFrom([...doc.querySelectorAll('video')])
}

export function createParseVariables(context: ParseVariableContext): ParseVariables {
  const pageUrl = httpUrl(context.pageUrl)
  const playerUrl = httpUrl(context.playerUrl)
  const info = context.info || null
  const platform = context.hit?.platform || (info?.platform ? platformOf(info.pageUrl || '')?.platform : null)
  const id = context.hit?.id || info?.id || platformOf(info?.pageUrl || '')?.id || ''
  return {
    'page.url': pageUrl,
    'page.urlEnc': pageUrl ? encodeURIComponent(pageUrl) : '',
    'page.host': hostOf(pageUrl),
    'page.path': pathOf(pageUrl),
    'player.url': playerUrl,
    'player.urlEnc': playerUrl ? encodeURIComponent(playerUrl) : '',
    'media.url': httpUrl(context.track?.url),
    'media.urlEnc': context.track?.url ? encodeURIComponent(context.track.url) : '',
    'media.title': info?.title || '',
    'video.id': id,
    'user.id': info?.user?.id || context.hit?.userId || '',
    'user.url': info?.user?.url || context.hit?.userUrl || '',
    'work.id': context.hit?.pageKind === 'work' ? id : '',
    'work.url': context.hit?.pageKind === 'work' ? context.hit?.canonical || pageUrl : '',
    'work.playerUrl': context.hit?.pageKind === 'work' ? playerUrl || info?.playerUrl || '' : '',
    'collection.id': info?.collection?.id || context.hit?.collectionId || '',
    'collection.url': info?.collection?.url || context.hit?.collectionUrl || '',
    'platform.id': platform?.id || info?.platform || '',
    'platform.name': platform?.name || info?.platformName || '',
  }
}

export function expandParseTemplate(template: string, variables: ParseVariables): string {
  return template.replace(/<([^<>\s]+)>/g, (_match, rawKey: string) => {
    const key = rawKey as ParseVariableKey
    if (!PARSE_VARIABLES.includes(key)) throw new ParseError('unsupported', '未知变量 <' + rawKey + '>')
    const value = variables[key]
    if (!value) throw new ParseError('notfound', '无法获取' + PARSE_VARIABLE_LABELS[key])
    return value
  })
}

export function directMediaInfo(raw: string, context: DirectMediaContext): MediaInfo | null {
  const url = firstLink(raw)?.url || httpUrl(raw)
  if (!url || platformOf(url)) return null
  const kind = mediaKindFromUrl(url)
  if (!kind) return null
  const hit = context.hit || platformOf(context.pageUrl)
  const info = context.info || null
  const platform = hit?.platform.id || info?.platform
  if (!platform) throw new ParseError('unsupported', '直链缺少可关联的平台页面')
  const pageUrl = hit?.pageUrl || info?.pageUrl || context.pageUrl
  if (!httpUrl(pageUrl)) throw new ParseError('unsupported', '直链缺少来源页面')
  const id = hit?.id || info?.id || platformOf(pageUrl)?.id || ''
  const platformName = hit?.platform.name || info?.platformName || platform
  const track: MediaTrack = {
    id: 'direct-' + kind,
    kind,
    url,
    quality: { label: kind === 'video' ? '播放地址' : kind === 'audio' ? '音频' : '图片' },
    headers: { Referer: new URL(pageUrl).origin + '/' },
    watermark: isWatermarked(url) ? 'maybe' : 'none',
    source: 'local',
  }
  return normalizeMediaInfo({
    platform,
    platformName,
    category: hit?.platform.category || info?.category,
    kind: kind === 'audio' ? 'video' : kind,
    id,
    title: context.title || info?.title || (id ? platformName + ' ' + id : platformName),
    author: info?.author || '',
    avatar: info?.avatar || '',
    cover: info?.cover || '',
    desc: info?.desc || '',
    duration: info?.duration || 0,
    publishedAt: info?.publishedAt || 0,
    pageUrl,
    canonicalUrl: hit?.canonical || info?.canonicalUrl || pageUrl,
    pageKind: hit?.pageKind || info?.pageKind,
    user: info?.user || (hit?.userId ? {
      id: hit.userId, name: info?.author || hit.userId, bio: '', url: hit.userUrl || pageUrl,
    } : undefined),
    collection: info?.collection || (hit?.collectionId ? {
      id: hit.collectionId, name: info?.title || hit.collectionId, url: hit.collectionUrl || pageUrl,
    } : undefined),
    works: info?.works,
    playerUrl: info?.playerUrl || context.playerUrl,
    tracks: [track],
    fetchedBy: 'local',
  }, {
    platform,
    platformName,
    category: hit?.platform.category || info?.category,
    id,
    pageUrl,
    canonicalUrl: hit?.canonical || info?.canonicalUrl || pageUrl,
    fetchedBy: 'local',
  })
}
