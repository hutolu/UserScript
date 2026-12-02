/** 平台分类：长视频 / 短视频 / 社交平台。 */
export type PlatformCategory = 'long' | 'short' | 'social'

export type PlatformId =
  | 'bilibili'
  | 'mgtv'
  | 'tencent'
  | 'iqiyi'
  | 'youku'
  | 'douyin'
  | 'kuaishou'
  | 'weishi'
  | 'haokan'
  | 'xiaohongshu'
  | 'weibo'
  | 'pipixia'
  | 'zuiyou'
  | 'twitter'
  | 'telegram'

/** direct：可解析直链；info-only：只识别信息 + 官方跳转（DRM / 版权受限）。 */
export type PlatformMode = 'direct' | 'info-only'

export type MediaKind = 'video' | 'audio' | 'image'
export type PageKind = 'work' | 'user' | 'collection'

export type PageUser = {
  id: string
  name: string
  bio: string
  url: string
  avatar?: string
}

export type PageCollection = {
  id: string
  name: string
  url: string
  desc?: string
}

export type PageWork = {
  id: string
  title: string
  url: string
  playerUrl?: string
  cover?: string
  author?: string
  duration?: number
}

/** 一条作品内可能有多个媒体（推文 4 个视频、微博多图、抖音图文），用 group 区分。 */
export type TrackGroup = { id: string; label: string; kind: MediaKind; index: number }

export type TrackQuality = {
  label: string
  width?: number
  height?: number
  bitrate?: number
  codec?: string
}

export type MediaTrack = {
  id: string
  kind: MediaKind
  url: string
  /** 缺省视为单媒体，渲染时不显示分组标题。 */
  group?: TrackGroup
  quality: TrackQuality
  /** 下载 / 播放所需请求头（Telegram 的 Referer、部分 CDN 的 UA）。 */
  headers?: Record<string, string>
  /** 直链失效时间（ms epoch），0 表示未知。 */
  expiresAt?: number
  watermark: 'none' | 'maybe'
  source: 'local' | 'remote'
}

export type MediaStats = { play: number; like: number; comment: number; share: number }

export type MediaInfo = {
  platform: PlatformId
  platformName: string
  category: PlatformCategory
  kind: 'video' | 'image' | 'mixed' | 'unknown'
  id: string
  title: string
  author: string
  avatar: string
  cover: string
  desc: string
  /** 秒，0 = 未知。 */
  duration: number
  /** ms epoch，0 = 未知。 */
  publishedAt: number
  pageUrl: string
  canonicalUrl: string
  pageKind?: PageKind
  user?: PageUser
  collection?: PageCollection
  works?: PageWork[]
  playerUrl?: string
  /** 顺序即展示顺序；单媒体时长度为 1。 */
  groups: TrackGroup[]
  tracks: MediaTrack[]
  stats: MediaStats
  /** 版权 / 降级 / 网络提示，UI 直接展示。 */
  notice: string
  fetchedBy: 'local' | 'remote'
  fetchedAt: number
}

export type ParseErrorCode =
  | 'unsupported'
  | 'notfound'
  | 'login'
  | 'drm'
  | 'network'
  | 'parse'
  | 'expired'
  | 'offline'
  | 'canceled'

export class ParseError extends Error {
  readonly code: ParseErrorCode
  readonly status: number
  readonly hint: string

  constructor(code: ParseErrorCode, message: string, options: { status?: number; hint?: string } = {}) {
    super(message)
    this.name = 'ParseError'
    this.code = code
    this.status = options.status || 0
    this.hint = options.hint || ''
  }
}

export const ERROR_TEXT: Record<ParseErrorCode, { title: string; action: string }> = {
  unsupported: { title: '暂不支持该链接', action: '查看支持平台' },
  notfound: { title: '没有找到可解析的内容', action: '打开原页面' },
  login: { title: '需要登录或触发了风控', action: '打开原页面登录' },
  drm: { title: '受版权保护，无法提供直链', action: '打开官方播放页' },
  network: { title: '网络请求失败', action: '重试' },
  offline: { title: '网络不可达，可能需要代理', action: '重试' },
  parse: { title: '页面结构变化，解析失败', action: '用解析源重试' },
  expired: { title: '直链已过期', action: '重新解析' },
  canceled: { title: '已取消', action: '重试' },
}

export function errorOf(error: unknown): ParseError {
  if (error instanceof ParseError) return error
  const message = error instanceof Error ? error.message : String(error || '')
  if (/abort|cancel/i.test(message)) return new ParseError('canceled', '已取消')
  return new ParseError('parse', message || '解析失败')
}

/** 解析上下文：适配器只依赖这里的注入能力，不直接 import 网络层。 */
export type ParseContext = {
  http: import('./http').HttpClient
  signal?: AbortSignal
  onStage?: (stage: import('./extract').ParseStage) => void
}

export type PlatformAdapter = {
  id: PlatformId
  /** 本地提取；info-only 平台由 extract 层统一走 og 识别，这里不会实现。 */
  parse(target: {
    url: string
    id: string
    canonical: string
    pageKind?: PageKind
    userId?: string
    userUrl?: string
    collectionId?: string
    collectionUrl?: string
  }, ctx: ParseContext): Promise<MediaInfo>
}
