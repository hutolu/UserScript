import type { PageKind, PlatformCategory, PlatformId, PlatformMode } from './types'

export type PageMatch = {
  id: string
  canonical: string
  pageKind: PageKind
  userId?: string
  userUrl?: string
  collectionId?: string
  collectionUrl?: string
}

export type PlatformMetaShape = {
  id: PlatformId
  name: string
  category: PlatformCategory
  mode: PlatformMode
  hosts: string[]
  shortHosts: string[]
  overseas?: boolean
  rating: 'high' | 'medium' | 'low'
  risk: string
  match: (url: URL) => PageMatch | null
}

export type PlatformHit = {
  platform: PlatformMetaShape
  id: string
  /** 规范页地址（短链解析后由适配器更新）。 */
  canonical: string
  /** 用户实际给出的地址，可能是短链。 */
  pageUrl: string
  pageKind: PageKind
  userId?: string
  userUrl?: string
  collectionId?: string
  collectionUrl?: string
  short: boolean
}

export const CATEGORY_LABEL: Record<PlatformCategory, string> = {
  long: '长视频',
  short: '短视频',
  social: '社交平台',
}

export const CATEGORY_ORDER: PlatformCategory[] = ['long', 'short', 'social']

function bare(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '')
}

function firstOf(pattern: RegExp, path: string): string {
  return (pattern.exec(path) || [])[1] || ''
}

function pageMatch(
  id: string,
  canonical: string,
  pageKind: PageKind = 'work',
  related: Pick<PageMatch, 'userId' | 'userUrl' | 'collectionId' | 'collectionUrl'> = {},
): PageMatch {
  return { id, canonical, pageKind, ...related }
}

function videoIdPattern(url: URL, pattern: RegExp): PageMatch | null {
  const id = firstOf(pattern, url.pathname + url.search)
  if (!id) return null
  return pageMatch(id, url.href)
}

/**
 * 平台注册表：照 lib/core/repo.ts 的 PROVIDERS 模式，一条记录自带域名、分类、
 * 模式（direct / info-only）与 URL 解析规则。新增平台只改这里 + platforms/ 下加一个适配器。
 */
export const PLATFORMS: PlatformMetaShape[] = [
  {
    id: 'bilibili',
    name: '哔哩哔哩',
    category: 'long',
    mode: 'direct',
    hosts: ['bilibili.com'],
    shortHosts: ['b23.tv'],
    rating: 'high',
    risk: '需 Cookie 才出高码率；dash 音视频分离',
    match: (url) => {
      if (url.hostname.endsWith('b23.tv')) {
        const code = url.pathname.split('/').filter(Boolean)[0] || ''
        return code ? pageMatch(code, url.href) : null
      }
      const bv = firstOf(/\/video\/(BV[0-9A-Za-z]{10})/, url.pathname)
      if (bv) return pageMatch(bv, 'https://www.bilibili.com/video/' + bv)
      const av = firstOf(/\/video\/av(\d+)/i, url.pathname)
      if (av) return pageMatch('AV' + av, 'https://www.bilibili.com/video/av' + av)
      const article = firstOf(/\/read\/cv(\d+)/i, url.pathname)
      if (article) return pageMatch('cv' + article, 'https://www.bilibili.com/read/cv' + article)
      const spacePath = bare(url.hostname) === 'space.bilibili.com' ? '/space' + url.pathname : url.pathname
      const spaceList = /\/space\/(\d+)\/lists\/(?:ml)?(\d+)/i.exec(spacePath)
      if (spaceList) {
        const userUrl = 'https://space.bilibili.com/' + spaceList[1]
        return pageMatch('ml' + spaceList[2], url.href, 'collection', {
          userId: spaceList[1], userUrl, collectionId: 'ml' + spaceList[2], collectionUrl: url.href,
        })
      }
      const mediaList = firstOf(/\/medialist\/(?:detail|play)\/ml(\d+)/i, url.pathname)
      if (mediaList) return pageMatch('ml' + mediaList, url.href, 'collection', {
        collectionId: 'ml' + mediaList, collectionUrl: url.href,
      })
      const uid = firstOf(/\/space\/(\d+)/, spacePath)
      if (uid) {
        const userUrl = 'https://space.bilibili.com/' + uid
        return pageMatch(uid, userUrl, 'user', { userId: uid, userUrl })
      }
      return null
    },
  },
  {
    id: 'mgtv',
    name: '芒果TV',
    category: 'long',
    mode: 'direct',
    hosts: ['mgtv.com'],
    shortHosts: [],
    rating: 'medium',
    risk: '待实测：pcweb 接口可能需要 tk2 签名',
    match: (url) => {
      const video = /\/b\/([^/]+)\/(\d+)\.html/.exec(url.pathname)
      if (video) return pageMatch(video[2], 'https://www.mgtv.com/b/' + video[1] + '/' + video[2] + '.html')
      const album = firstOf(/\/h\/(\d+)(?:\/\d+)?\.html/i, url.pathname)
      if (album) return pageMatch(album, url.href, 'collection', { collectionId: album, collectionUrl: url.href })
      const user = firstOf(/\/u\/([0-9a-f]{32})(?:\/fav\.html)?/i, url.pathname)
      if (user) {
        const userUrl = 'https://m.mgtv.com/u/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      return null
    },
  },
  {
    id: 'tencent',
    name: '腾讯视频',
    category: 'long',
    mode: 'info-only',
    hosts: ['v.qq.com'],
    shortHosts: [],
    rating: 'low',
    risk: 'DRM 加密，仅做信息识别与官方跳转',
    match: (url) => {
      const cover = firstOf(/\/x\/cover\/([a-z0-9]{8,32})(?:\.html)?\/?$/i, url.pathname)
      if (cover) return pageMatch(cover, url.href, 'collection', { collectionId: cover, collectionUrl: url.href })
      const vid = firstOf(/\/([a-z0-9]{8,32})\.html/i, url.pathname)
      if (vid) return pageMatch(vid, url.href)
      if (/^\/biu\/creator\/home\/?$/i.test(url.pathname)) {
        const user = url.searchParams.get('vcuid') || ''
        if (user) return pageMatch(user, url.href, 'user', { userId: user, userUrl: url.href })
      }
      const user = firstOf(/\/u\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://v.qq.com/u/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      const query = url.searchParams.get('vid') || url.searchParams.get('cover_id') || ''
      return query ? pageMatch(query, url.href) : null
    },
  },
  {
    id: 'iqiyi',
    name: '爱奇艺',
    category: 'long',
    mode: 'info-only',
    hosts: ['iqiyi.com'],
    shortHosts: [],
    rating: 'low',
    risk: 'DRM 加密，仅做信息识别与官方跳转',
    match: (url) => {
      const album = firstOf(/\/a_([0-9a-z]+)\.html/i, url.pathname)
      if (album) return pageMatch(album, url.href, 'collection', { collectionId: album, collectionUrl: url.href })
      const video = videoIdPattern(url, /\/(v_[0-9a-z]+)\.html/i)
      if (video) return video
      const user = firstOf(/\/u\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://www.iqiyi.com/u/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      return null
    },
  },
  {
    id: 'youku',
    name: '优酷',
    category: 'long',
    mode: 'info-only',
    hosts: ['youku.com'],
    shortHosts: [],
    rating: 'low',
    risk: 'DRM 加密，仅做信息识别与官方跳转',
    match: (url) => {
      const album = firstOf(/\/(?:playlist_show|show)\/id_([0-9A-Za-z=]+)\.html/i, url.pathname)
      if (album) return pageMatch(album, url.href, 'collection', { collectionId: album, collectionUrl: url.href })
      const video = videoIdPattern(url, /\/v_show\/id_([0-9A-Za-z=]+)\.html/i)
      if (video) return video
      if (/^\/profile\/index\/?$/i.test(url.pathname)) {
        const user = url.searchParams.get('uid') || ''
        if (user) return pageMatch(user, url.href, 'user', { userId: user, userUrl: url.href })
      }
      const user = firstOf(/\/u\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://i.youku.com/u/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      return null
    },
  },
  {
    id: 'douyin',
    name: '抖音',
    category: 'short',
    mode: 'direct',
    hosts: ['douyin.com', 'iesdouyin.com'],
    shortHosts: ['v.douyin.com'],
    rating: 'high',
    risk: '依赖分享页内嵌数据；接口签名不实现',
    match: (url) => {
      const host = bare(url.hostname)
      const video = firstOf(/\/(?:video|note|share\/video)\/(\d+)/, url.pathname)
      if (video) return pageMatch(video, 'https://www.douyin.com/video/' + video)
      const modal = url.searchParams.get('modal_id') || url.searchParams.get('aweme_id') || ''
      if (modal) return pageMatch(modal, 'https://www.douyin.com/video/' + modal)
      const collection = firstOf(/\/collection\/([0-9A-Za-z_-]+)/, url.pathname)
      if (collection) return pageMatch(collection, url.href, 'collection', { collectionId: collection, collectionUrl: url.href })
      const user = firstOf(/\/user\/([0-9A-Za-z_-]+)/, url.pathname)
      if (user) {
        const userUrl = 'https://www.douyin.com/user/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      if (host === 'v.douyin.com') {
        const code = url.pathname.split('/').filter(Boolean)[0] || ''
        return code ? pageMatch(code, url.href) : null
      }
      return null
    },
  },
  {
    id: 'kuaishou',
    name: '快手',
    category: 'short',
    mode: 'direct',
    hosts: ['kuaishou.com'],
    shortHosts: ['v.kuaishou.com'],
    rating: 'high',
    risk: '依赖 302 后的 INIT_STATE；合集路径待实测',
    match: (url) => {
      const short = firstOf(/\/(?:short-video|fw\/photo|f)\/([0-9A-Za-z_-]+)/, url.pathname)
      if (short) {
        return pageMatch(short, /^\d+$/.test(short)
          ? 'https://www.kuaishou.com/short-video/' + short
          : url.href)
      }
      const collection = firstOf(/\/collection\/([0-9A-Za-z_-]+)/, url.pathname)
      if (collection) return pageMatch(collection, url.href, 'collection', { collectionId: collection, collectionUrl: url.href })
      const user = firstOf(/\/profile\/([0-9A-Za-z_-]+)/, url.pathname)
      if (user) {
        const userUrl = 'https://www.kuaishou.com/profile/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      if (bare(url.hostname) === 'v.kuaishou.com') {
        const code = url.pathname.split('/').filter(Boolean)[0] || ''
        return code ? pageMatch(code, url.href) : null
      }
      return null
    },
  },
  {
    id: 'weishi',
    name: '微视',
    category: 'short',
    mode: 'direct',
    hosts: ['weishi.qq.com'],
    shortHosts: [],
    rating: 'medium',
    risk: 'H5 页面规则有公开证据；合集路径与 WSH5GetPlayPage 参数待实测',
    match: (url) => {
      const h5Feed = firstOf(/^\/weishi\/feed\/([0-9A-Za-z_-]+)(?:\/wsfeed)?\/?$/i, url.pathname)
      if (h5Feed) return pageMatch(h5Feed, 'https://h5.weishi.qq.com/weishi/feed/' + h5Feed)
      const h5User = firstOf(/^\/weishi\/personal\/(\d+)\/?$/i, url.pathname)
      if (h5User) {
        const userUrl = 'https://h5.weishi.qq.com/weishi/personal/' + h5User
        return pageMatch(h5User, userUrl, 'user', { userId: h5User, userUrl })
      }
      const collection = firstOf(/\/collection\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (collection) return pageMatch(collection, url.href, 'collection', { collectionId: collection, collectionUrl: url.href })
      const user = firstOf(/\/(?:u|profile)\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://weishi.qq.com/u/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      const feed = url.searchParams.get('feedid') || url.searchParams.get('id') || firstOf(/\/feedid=([0-9A-Za-z_-]+)/i, url.pathname)
      if (feed) return pageMatch(feed, 'https://weishi.qq.com/f/w/feedid=' + feed)
      return videoIdPattern(url, /\/([0-9A-Za-z_-]{8,})\/?$/)
    },
  },
  {
    id: 'haokan',
    name: '好看视频',
    category: 'short',
    mode: 'direct',
    hosts: ['haokan.baidu.com'],
    shortHosts: [],
    rating: 'medium',
    risk: '百度风控可能拦截 _format=json；合集路径待实测',
    match: (url) => {
      const topic = firstOf(/\/topic\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (topic) return pageMatch(topic, url.href, 'collection', { collectionId: topic, collectionUrl: url.href })
      const author = firstOf(/\/author\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (author) {
        const userUrl = 'https://haokan.baidu.com/author/' + author
        return pageMatch(author, userUrl, 'user', { userId: author, userUrl })
      }
      const user = firstOf(/\/user\/([0-9A-Za-z_-]+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://haokan.baidu.com/user/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      const vid = url.searchParams.get('vid') || url.searchParams.get('id') || ''
      return vid ? pageMatch(vid, 'https://haokan.baidu.com/v?vid=' + vid) : null
    },
  },
  {
    id: 'xiaohongshu',
    name: '小红书',
    category: 'social',
    mode: 'direct',
    hosts: ['xiaohongshu.com'],
    shortHosts: ['xhslink.com'],
    rating: 'medium',
    risk: '必须移动 UA；h265 才无水印',
    match: (url) => {
      const note = firstOf(/\/(?:explore|discovery\/item|note)\/([0-9a-z]{16,})/i, url.pathname)
      if (note) return pageMatch(note, url.href)
      const board = firstOf(/\/board\/([0-9a-z]+)/i, url.pathname)
      if (board) return pageMatch(board, url.href, 'collection', { collectionId: board, collectionUrl: url.href })
      const user = firstOf(/\/user\/profile\/([0-9a-z]+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://www.xiaohongshu.com/user/profile/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      if (bare(url.hostname) === 'xhslink.com') {
        const code = url.pathname.split('/').filter(Boolean).pop() || ''
        return code ? pageMatch(code, url.href) : null
      }
      return null
    },
  },
  {
    id: 'weibo',
    name: '微博',
    category: 'social',
    mode: 'direct',
    hosts: ['weibo.com', 'weibo.cn'],
    shortHosts: ['t.cn'],
    rating: 'medium',
    risk: '部分视频为 m3u8；需 mid 或 fid',
    match: (url) => {
      if (bare(url.hostname) === 't.cn') {
        const code = url.pathname.split('/').filter(Boolean)[0] || ''
        return code ? pageMatch(code, url.href) : null
      }
      const fid = firstOf(/\/tv\/show\/([0-9a-zA-Z:]+)/, url.pathname)
      if (fid) return pageMatch(fid, 'https://weibo.com/tv/show/' + fid)
      const detail = firstOf(/\/detail\/(\d+)/, url.pathname)
      if (detail) return pageMatch(detail, 'https://m.weibo.cn/detail/' + detail)
      const tinyCollection = firstOf(/\/tiny-video-collection\/(\d+)/i, url.pathname)
      if (tinyCollection) return pageMatch(tinyCollection, url.href, 'collection', { collectionId: tinyCollection, collectionUrl: url.href })
      const album = firstOf(/\/tv\/album\/(\d+)/i, url.pathname)
      if (album) return pageMatch(album, url.href, 'collection', { collectionId: album, collectionUrl: url.href })
      const topic = firstOf(/\/p\/100808(\d+)/i, url.pathname)
      if (topic) return pageMatch('100808' + topic, url.href, 'collection', { collectionId: '100808' + topic, collectionUrl: url.href })
      const uid = firstOf(/\/u\/(\d+)/i, url.pathname) || firstOf(/\/p\/100505(\d+)/i, url.pathname)
      if (uid) {
        const userUrl = 'https://weibo.com/u/' + uid
        return pageMatch(uid, userUrl, 'user', { userId: uid, userUrl })
      }
      const permalink = /^\/(\d{6,})\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname)
      if (permalink) return pageMatch(permalink[1], url.href)
      const mid = firstOf(/\/(\d{6,})\/?$/, url.pathname) || firstOf(/\/status\/(\d+)/, url.pathname)
      if (mid) return pageMatch(mid, url.href)
      const query = url.searchParams.get('mid') || url.searchParams.get('id') || ''
      return query ? pageMatch(query, url.href) : null
    },
  },
  {
    id: 'pipixia',
    name: '皮皮虾',
    category: 'social',
    mode: 'direct',
    hosts: ['pipix.com'],
    shortHosts: [],
    rating: 'medium',
    risk: 'cell_comment 参数与签名待实测；用户和合集路径未确认',
    match: (url) => {
      const item = firstOf(/\/(?:ppx\/)?item\/(\d+)/, url.pathname)
      if (item) return pageMatch(item, 'https://h5.pipix.com/ppx/item/' + item)
      const short = firstOf(/\/s\/([0-9A-Za-z_-]+)/, url.pathname)
      if (short) return pageMatch(short, 'https://h5.pipix.com/s/' + short)
      const collection = firstOf(/\/collection\/(\d+)/i, url.pathname)
      if (collection) return pageMatch(collection, url.href, 'collection', { collectionId: collection, collectionUrl: url.href })
      const user = firstOf(/\/user\/(\d+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://h5.pipix.com/user/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      const query = url.searchParams.get('item_id') || url.searchParams.get('cell_id') || ''
      return query ? pageMatch(query, url.href) : null
    },
  },
  {
    id: 'zuiyou',
    name: '最右',
    category: 'social',
    mode: 'direct',
    hosts: ['izuiyou.com'],
    shortHosts: ['xiaochuankeji.cn'],
    rating: 'medium',
    risk: 'detail_h5 为 POST 且参数可能变化；用户和合集路径未确认',
    match: (url) => {
      const detail = firstOf(/\/detail\/(\d+)/, url.pathname)
      if (detail) return pageMatch(detail, 'https://www.izuiyou.com/detail/' + detail)
      const collection = firstOf(/\/collection\/(\d+)/i, url.pathname)
      if (collection) return pageMatch(collection, url.href, 'collection', { collectionId: collection, collectionUrl: url.href })
      const user = firstOf(/\/(?:u|user)\/(\d+)/i, url.pathname)
      if (user) {
        const userUrl = 'https://www.izuiyou.com/u/' + user
        return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
      }
      const query = url.searchParams.get('pid') || url.searchParams.get('id') || ''
      return query ? pageMatch(query, url.href) : null
    },
  },
  {
    id: 'twitter',
    name: '推特 X',
    category: 'social',
    mode: 'direct',
    hosts: ['x.com', 'twitter.com'],
    shortHosts: ['t.co'],
    overseas: true,
    rating: 'high',
    risk: 'syndication token 算法可能变更；需网络可达',
    match: (url) => {
      if (bare(url.hostname) === 't.co') {
        const code = url.pathname.split('/').filter(Boolean)[0] || ''
        return code ? pageMatch(code, url.href) : null
      }
      const status = firstOf(/\/status(?:es)?\/(\d+)/, url.pathname)
      if (status) {
        const handle = firstOf(/^\/([A-Za-z0-9_]+)\/status(?:es)?\//, url.pathname)
        const related = handle ? { userId: handle, userUrl: 'https://x.com/' + handle } : {}
        return pageMatch(status, 'https://x.com/i/status/' + status, 'work', related)
      }
      const list = firstOf(/\/i\/lists\/(\d+)/i, url.pathname)
      if (list) return pageMatch(list, url.href, 'collection', { collectionId: list, collectionUrl: url.href })
      if (/^\/i\/bookmarks\/?$/i.test(url.pathname)) return pageMatch('bookmarks', url.href, 'collection', {
        collectionId: 'bookmarks', collectionUrl: url.href,
      })
      const parts = url.pathname.split('/').filter(Boolean)
      const reserved = new Set(['i', 'home', 'explore', 'notifications', 'messages', 'search', 'settings', 'intent', 'share', 'hashtag', 'login', 'signup', 'tos', 'privacy', 'about', 'download'])
      if (parts.length === 1 || (parts.length === 2 && ['media', 'likes', 'with_replies', 'highlights'].includes(parts[1]))) {
        const user = parts[0]
        if (!reserved.has(user.toLowerCase())) {
          const userUrl = 'https://x.com/' + user
          return pageMatch(user, userUrl, 'user', { userId: user, userUrl })
        }
      }
      return null
    },
  },
  {
    id: 'telegram',
    name: 'Telegram',
    category: 'social',
    mode: 'direct',
    hosts: ['t.me', 'telegram.me'],
    shortHosts: [],
    overseas: true,
    rating: 'medium',
    risk: '私有频道需登录；telesco.pe 直链要带 Referer',
    match: (url) => {
      const parts = url.pathname.split('/').filter(Boolean)
      if (!parts.length) return null
      if (parts[0] === 'c') {
        const internal = parts[1] || ''
        const msg = parts[2] || ''
        return internal && /^\d+$/.test(msg)
          ? pageMatch('c/' + internal + '/' + msg, 'https://t.me/c/' + internal + '/' + msg)
          : null
      }
      if (parts[0] === 's') {
        const channel = parts[1] || ''
        if (!channel || parts.length > 3) return null
        const collectionUrl = 'https://t.me/s/' + channel
        const userUrl = 'https://t.me/' + channel
        return /^\d+$/.test(parts[2] || '')
          ? pageMatch(channel + '/' + parts[2], 'https://t.me/' + channel + '/' + parts[2], 'work', { userId: channel, userUrl })
          : pageMatch(channel, collectionUrl, 'collection', { collectionId: channel, collectionUrl })
      }
      const folder = firstOf(/^\/addlist\/([A-Za-z0-9_-]+)\/?$/i, url.pathname)
      if (folder) return pageMatch(folder, url.href, 'collection', { collectionId: folder, collectionUrl: url.href })
      const channel = parts[0]
      if (!channel || parts.length > 2) return null
      if (/^\d+$/.test(parts[1] || '')) {
        return pageMatch(channel + '/' + parts[1], 'https://t.me/' + channel + '/' + parts[1], 'work', {
          userId: channel,
          userUrl: 'https://t.me/' + channel,
        })
      }
      if (/^[A-Za-z0-9_]{5,32}$/.test(channel) && parts.length === 1 && !['share', 'addlist', 'addstickers', 'joinchat', 'proxy', 'socks', 'login', 'iv', 'apps'].includes(channel.toLowerCase())) {
        const userUrl = 'https://t.me/' + channel
        return pageMatch(channel, userUrl, 'user', { userId: channel, userUrl })
      }
      return null
    },
  },
]

const INDEX = new Map<PlatformId, PlatformMetaShape>(PLATFORMS.map((item) => [item.id, item]))

export function platformMeta(id: PlatformId): PlatformMetaShape {
  const found = INDEX.get(id)
  if (!found) throw new Error('未知平台 ' + id)
  return found
}

function hostIn(hostname: string, hosts: string[]): boolean {
  return hosts.some((host) => hostname === host || hostname.endsWith('.' + host))
}

/** 按域名找平台；返回 null 表示不在支持范围。 */
export function platformOf(raw: string): PlatformHit | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (!/^https?:$/.test(url.protocol)) return null
  const hostname = bare(url.hostname)
  for (const platform of PLATFORMS) {
    if (!hostIn(hostname, platform.hosts) && !hostIn(hostname, platform.shortHosts)) continue
    const hit = platform.match(url)
    if (!hit) continue
    return {
      platform,
      id: hit.id,
      canonical: hit.canonical,
      pageUrl: url.href,
      pageKind: hit.pageKind,
      ...(hit.userId ? { userId: hit.userId } : {}),
      ...(hit.userUrl ? { userUrl: hit.userUrl } : {}),
      ...(hit.collectionId ? { collectionId: hit.collectionId } : {}),
      ...(hit.collectionUrl ? { collectionUrl: hit.collectionUrl } : {}),
      short: hostIn(hostname, platform.shortHosts),
    }
  }
  return null
}

export function platformGroups(): Record<PlatformCategory, PlatformMetaShape[]> {
  return {
    long: PLATFORMS.filter((item) => item.category === 'long'),
    short: PLATFORMS.filter((item) => item.category === 'short'),
    social: PLATFORMS.filter((item) => item.category === 'social'),
  }
}

/** 供 data.js 的 @match 与注册表互校：任何一边漏域名都会在单测里报出来。 */
export function platformHosts(): string[] {
  const all = new Set<string>()
  PLATFORMS.forEach((item) => {
    item.hosts.forEach((host) => all.add(host))
    item.shortHosts.forEach((host) => all.add(host))
  })
  return [...all].sort()
}
