import { decodeEntities, pickAttr } from '../core/html'
import { normalizeMediaInfo } from '../core/media'
import { platformOf, type PlatformHit } from '../core/registry'
import type { MediaInfo, PageCollection, PageUser, PageWork, PlatformId } from '../core/types'
import type { ParseContext } from '../core/types'
import {
  DESKTOP_UA,
  MOBILE_UA,
  type JsonObject,
  fetchText,
  inlineState,
  mediaUrl,
  metaFields,
  numberFrom,
  objectOf,
  stringOf,
} from './common'

const STATE_MARKERS = [
  'window.__INITIAL_STATE__=',
  '__INITIAL_STATE__=',
  'window._ROUTER_DATA =',
  '_ROUTER_DATA =',
  'window.__APOLLO_STATE__=',
  '__APOLLO_STATE__=',
  'window.SIGI_STATE=',
  'SIGI_STATE=',
  'window.__NEXT_DATA__=',
  '__NEXT_DATA__=',
  'window.__playinfo__=',
]

const MOBILE_PLATFORMS = new Set<PlatformId>(['douyin', 'kuaishou', 'weishi', 'xiaohongshu', 'pipixia'])
const USER_NAME_KEYS = ['nickname', 'name', 'display_name', 'screen_name', 'user_name', 'username']
const USER_ID_KEYS = ['uid', 'user_id', 'userid', 'mid', 'sec_uid', 'sec_user_id', 'euid', 'screen_name', 'username', 'id']
const USER_BIO_KEYS = ['bio', 'biography', 'signature', 'description', 'desc']
const COLLECTION_NAME_KEYS = ['collection_name', 'collectionName', 'album_name', 'albumName', 'season_name', 'seasonName', 'list_name', 'listName', 'board_name', 'boardName', 'topic_name', 'topicName', 'name', 'title']
const WORK_URL_KEYS = ['page_url', 'pageUrl', 'canonical', 'canonical_url', 'canonicalUrl', 'share_url', 'shareUrl', 'web_url', 'webUrl', 'url']
const PLAYER_URL_KEYS = ['play_url', 'playUrl', 'play_addr', 'playAddr', 'video_url', 'videoUrl', 'mp4', 'stream_url', 'streamUrl']
const USER_ID_PARENTS = ['author', 'user', 'owner', 'creator', 'publisher', 'uploader']
const COLLECTION_ID_PARENTS = ['collection', 'album', 'season', 'series', 'list', 'board', 'topic']
const COLLECTION_ID_KEYS = [
  'collection_id', 'collectionId',
  'album_id', 'albumId',
  'season_id', 'seasonId',
  'list_id', 'listId',
  'board_id', 'boardId',
  'topic_id', 'topicId',
  'ml_id',
]
const COLLECTION_URL_KEYS = ['page_url', 'pageUrl', 'canonical', 'canonical_url', 'canonicalUrl', 'share_url', 'shareUrl', 'web_url', 'webUrl', 'url', 'href']

function walk(value: unknown, visit: (item: JsonObject) => void, depth = 0): void {
  if (depth > 10 || !value || typeof value !== 'object') return
  if (Array.isArray(value)) {
    value.forEach((item) => walk(item, visit, depth + 1))
    return
  }
  const item = objectOf(value)
  visit(item)
  Object.values(item).forEach((child) => walk(child, visit, depth + 1))
}

function normalizedId(value: unknown): string {
  return stringOf(value).replace(/^(?:ml|list|album|season|board|topic)[-_]?/i, '').toLowerCase()
}

function sameId(left: unknown, right: string): boolean {
  const a = normalizedId(left)
  const b = normalizedId(right)
  return !!a && !!b && a === b
}

function httpUrl(value: unknown): string {
  const raw = stringOf(value)
  try {
    const url = new URL(raw)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
}

function userOf(item: JsonObject, fallbackUrl: string): PageUser | null {
  const id = stringOf(...USER_ID_KEYS.map((key) => item[key]))
  const name = stringOf(...USER_NAME_KEYS.map((key) => item[key]))
  if (!id && !name) return null
  return {
    id,
    name: name || id,
    bio: stringOf(...USER_BIO_KEYS.map((key) => item[key])),
    url: httpUrl(item.url) || fallbackUrl,
    avatar: mediaUrl(item.avatar || item.avatar_url || item.avatarUrl || item.profile_image_url_https),
  }
}

function canonicalUserUrl(platform: PlatformId, id: string): string {
  if (!id) return ''
  if (platform === 'bilibili') return 'https://space.bilibili.com/' + encodeURIComponent(id)
  if (platform === 'mgtv') return 'https://m.mgtv.com/u/' + encodeURIComponent(id)
  if (platform === 'tencent') return 'https://v.qq.com/biu/creator/home?vcuid=' + encodeURIComponent(id)
  if (platform === 'iqiyi') return 'https://www.iqiyi.com/u/' + encodeURIComponent(id)
  if (platform === 'youku') return 'https://www.youku.com/profile/index/?uid=' + encodeURIComponent(id)
  if (platform === 'douyin') return 'https://www.douyin.com/user/' + encodeURIComponent(id)
  if (platform === 'kuaishou') return 'https://www.kuaishou.com/profile/' + encodeURIComponent(id)
  if (platform === 'weishi') return 'https://h5.weishi.qq.com/weishi/personal/' + encodeURIComponent(id)
  if (platform === 'haokan') return 'https://haokan.baidu.com/author/' + encodeURIComponent(id)
  if (platform === 'xiaohongshu') return 'https://www.xiaohongshu.com/user/profile/' + encodeURIComponent(id)
  if (platform === 'weibo') return 'https://weibo.com/u/' + encodeURIComponent(id)
  if (platform === 'pipixia') return 'https://h5.pipix.com/user/' + encodeURIComponent(id)
  if (platform === 'zuiyou') return 'https://www.izuiyou.com/u/' + encodeURIComponent(id)
  if (platform === 'twitter') return 'https://x.com/' + encodeURIComponent(id)
  return 'https://t.me/' + encodeURIComponent(id)
}

function workIdOf(platform: PlatformId, item: JsonObject): string {
  if (platform === 'bilibili') {
    const bvid = stringOf(item.bvid)
    if (bvid) return bvid
    const avid = stringOf(item.aid)
    return avid ? (/^\d+$/.test(avid) ? 'AV' + avid : avid) : ''
  }
  if (platform === 'mgtv') return stringOf(item.video_id, item.videoId, item.id)
  if (platform === 'tencent') return stringOf(item.vid, item.video_id, item.videoId)
  if (platform === 'iqiyi') return stringOf(item.vid, item.video_id, item.videoId)
  if (platform === 'youku') return stringOf(item.id, item.vid)
  if (platform === 'douyin') return stringOf(item.aweme_id, item.awemeId)
  if (platform === 'kuaishou') return stringOf(item.photoId, item.photo_id, item.videoId, item.video_id)
  if (platform === 'weishi') return stringOf(item.feedid, item.feedId, item.feed_id)
  if (platform === 'haokan') return stringOf(item.vid, item.video_id, item.videoId)
  if (platform === 'xiaohongshu') return stringOf(item.note_id, item.noteId)
  if (platform === 'weibo') return stringOf(item.mid, item.fid, item.id)
  if (platform === 'pipixia') return stringOf(item.cell_id, item.cellId, item.item_id, item.itemId)
  if (platform === 'zuiyou') return stringOf(item.pid, item.post_id, item.postId)
  if (platform === 'twitter') return stringOf(item.id_str, item.rest_id, item.id)
  return stringOf(item.data_post, item.dataPost, item.post_id, item.postId)
}

function canonicalWorkUrl(platform: PlatformId, id: string): string {
  const value = encodeURIComponent(id)
  if (platform === 'bilibili') return /^AV/i.test(id)
    ? 'https://www.bilibili.com/video/' + value
    : 'https://www.bilibili.com/video/' + value
  if (platform === 'mgtv') return ''
  if (platform === 'tencent') return 'https://v.qq.com/x/page/' + value + '.html'
  if (platform === 'iqiyi') return 'https://www.iqiyi.com/' + value + '.html'
  if (platform === 'youku') return 'https://v.youku.com/v_show/id_' + value + '.html'
  if (platform === 'douyin') return 'https://www.douyin.com/video/' + value
  if (platform === 'kuaishou') return /^\d+$/.test(id)
    ? 'https://www.kuaishou.com/short-video/' + value
    : 'https://www.kuaishou.com/f/' + value
  if (platform === 'weishi') return 'https://h5.weishi.qq.com/weishi/feed/' + value
  if (platform === 'haokan') return 'https://haokan.baidu.com/v?vid=' + value
  if (platform === 'xiaohongshu') return 'https://www.xiaohongshu.com/explore/' + value
  if (platform === 'weibo') return /^[a-z0-9:]+$/i.test(id) && id.includes(':')
    ? 'https://weibo.com/tv/show/' + value
    : 'https://m.weibo.cn/detail/' + value
  if (platform === 'pipixia') return 'https://h5.pipix.com/ppx/item/' + value
  if (platform === 'zuiyou') return 'https://www.izuiyou.com/detail/' + value
  if (platform === 'twitter') return 'https://x.com/i/status/' + value
  return 'https://t.me/' + id
}

function playerUrlOf(item: JsonObject): string {
  for (const key of PLAYER_URL_KEYS) {
    const url = httpUrl(item[key])
    if (url) return url
  }
  const video = objectOf(item.video)
  for (const key of PLAYER_URL_KEYS) {
    const url = httpUrl(video[key])
    if (url) return url
  }
  return ''
}

function findWorkNode(state: unknown, hit: PlatformHit): JsonObject {
  let found: JsonObject = {}
  walk(state, (item) => {
    if (Object.keys(found).length) return
    const id = workIdOf(hit.platform.id, item)
    if (id && sameId(id, hit.id) && (playerUrlOf(item) || item.title || item.desc || item.text || item.video || item.images)) found = item
  })
  return found
}

function findPlayerUrl(state: unknown, work: JsonObject, hit: PlatformHit): string {
  const direct = playerUrlOf(work)
  if (direct) return direct
  let found = ''
  walk(state, (item) => {
    if (found) return
    const id = workIdOf(hit.platform.id, item)
    if (id && sameId(id, hit.id)) found = playerUrlOf(item)
  })
  if (found) return found
  const sameWork = Object.values(work).some((value) => {
    const id = workIdOf(hit.platform.id, objectOf(value))
    return !!id && sameId(id, hit.id)
  })
  return sameWork ? playerUrlOf(work) : ''
}

function userFromWork(work: JsonObject, hit: PlatformHit): PageUser | null {
  for (const key of USER_ID_PARENTS) {
    const source = objectOf(work[key])
    const candidate = userOf(source, '')
    if (!candidate) continue
    const sourceUrl = httpUrl(source.url || source.profile_url || source.homepage)
    const matched = sourceUrl ? platformOf(sourceUrl) : null
    if (matched && matched.platform.id === hit.platform.id && matched.pageKind === 'user') {
      candidate.url = matched.canonical
    } else {
      candidate.url = ''
    }
    candidate.url ||= canonicalUserUrl(hit.platform.id, candidate.id)
    return candidate
  }
  return null
}

function findUser(state: unknown, hit: PlatformHit, work: JsonObject): PageUser | null {
  const directUser = userFromWork(work, hit)
  if (directUser || hit.pageKind !== 'user') return directUser
  let best: PageUser | null = null
  walk(state, (item) => {
    if (best) return
    const candidate = userOf(item, '')
    if (!candidate || !sameId(candidate.id, hit.userId || hit.id)) return
    const matched = platformOf(candidate.url)
    candidate.url = matched?.platform.id === hit.platform.id && matched.pageKind === 'user'
      ? matched.canonical
      : ''
    candidate.url ||= hit.userUrl || canonicalUserUrl(hit.platform.id, candidate.id)
    best = candidate
  })
  return best
}

function collectionOf(
  item: JsonObject,
  hit: PlatformHit,
  fallbackUrl: string,
  idKey = '',
  allowGenericId = false,
): PageCollection | null {
  const id = idKey
    ? stringOf(item[idKey])
    : allowGenericId
      ? stringOf(item.id, ...COLLECTION_ID_KEYS.map((key) => item[key]))
      : stringOf(...COLLECTION_ID_KEYS.map((key) => item[key]))
  const name = stringOf(...COLLECTION_NAME_KEYS.map((key) => item[key]))
  if (!id || !name) return null
  let url = ''
  for (const key of COLLECTION_URL_KEYS) {
    url = httpUrl(item[key])
    if (url) break
  }
  const matched = url ? platformOf(url) : null
  if (url && (matched?.platform.id !== hit.platform.id || matched.pageKind !== 'collection')) url = ''
  return {
    id,
    name,
    url: url || fallbackUrl,
    desc: stringOf(item.description, item.desc, item.summary),
  }
}

function findCollection(state: unknown, hit: PlatformHit, work: JsonObject): { info: PageCollection; node: JsonObject } | null {
  let found: { info: PageCollection; node: JsonObject } | null = null
  const search = (value: unknown, exact: boolean) => {
    walk(value, (item) => {
      if (found) return
      const collection = collectionOf(
        item,
        hit,
        hit.pageKind === 'collection' ? hit.canonical : '',
        '',
        exact,
      )
      if (!collection) return
      if (!exact || sameId(collection.id, hit.id)) found = { info: collection, node: item }
    })
    walk(value, (item) => {
      if (found) return
      for (const key of COLLECTION_ID_PARENTS) {
        const nested = objectOf(item[key])
        const collection = collectionOf(nested, hit, hit.pageKind === 'collection' ? hit.canonical : '', 'id')
        if (!collection) continue
        if (!exact || sameId(collection.id, hit.id)) {
          found = { info: collection, node: nested }
          break
        }
      }
    })
  }
  if (hit.pageKind === 'collection') search(state, true)
  else search(work, false)
  return found
}

function workFromItem(item: JsonObject, platform: PlatformId): PageWork | null {
  let url = ''
  for (const key of WORK_URL_KEYS) {
    const candidate = platformOf(httpUrl(item[key]))
    if (candidate?.platform.id === platform && candidate.pageKind === 'work') {
      url = candidate.canonical
      break
    }
  }
  const id = workIdOf(platform, item)
  if (!url && id) url = canonicalWorkUrl(platform, id)
  const matched = platformOf(url)
  if (!matched || matched.platform.id !== platform || matched.pageKind !== 'work') return null
  const title = stringOf(item.title, item.name, item.desc, item.description, item.content, item.text)
  const hasMedia = !!(playerUrlOf(item) || item.video || item.images || item.image_list || item.playList)
  if (!title && !hasMedia) return null
  return {
    id: matched.id,
    title: title || matched.id,
    url: matched.canonical,
    playerUrl: playerUrlOf(item),
    cover: mediaUrl(item.cover || item.poster || item.thumbnail || objectOf(item.video).cover),
    author: stringOf(item.author, objectOf(item.author).name, objectOf(item.user).name),
    duration: numberFrom(item.duration, objectOf(item.video).duration),
  }
}

function worksFromHtml(html: string, platform: PlatformId, baseUrl: string): PageWork[] {
  const works: PageWork[] = []
  const anchors = html.match(/<a\b[^>]*>/gi) || []
  for (const tag of anchors) {
    const href = decodeEntities(pickAttr(tag, 'href'))
    if (!href) continue
    let url = ''
    try { url = new URL(href, baseUrl).href } catch { continue }
    const hit = platformOf(url)
    if (!hit || hit.platform.id !== platform || hit.pageKind !== 'work') continue
    works.push({ id: hit.id, title: hit.id, url: hit.canonical })
  }
  return works
}

function workIdFromItem(item: JsonObject, platform: PlatformId): string {
  const id = workIdOf(platform, item)
  if (id) return id
  for (const key of WORK_URL_KEYS) {
    const matched = platformOf(httpUrl(item[key]))
    if (matched?.platform.id === platform && matched.pageKind === 'work') return matched.id
  }
  return ''
}

function collectWorks(
  state: unknown,
  html: string,
  hit: PlatformHit,
  collection: { info: PageCollection; node: JsonObject } | null,
): PageWork[] {
  const works: PageWork[] = []
  const seen = new Set<string>()
  const add = (work: PageWork | null) => {
    if (!work || seen.has(work.id) || works.length >= 200) return
    seen.add(work.id)
    works.push(work)
  }
  let collectionWorkIds: Set<string> | null = null
  if (collection) {
    collectionWorkIds = new Set<string>()
    Object.values(collection.node).forEach((value) => walk(value, (item) => {
      const work = workFromItem(item, hit.platform.id)
      const id = work?.id || workIdFromItem(item, hit.platform.id)
      if (id) collectionWorkIds!.add(id)
      add(work)
    }))
    walk(state, (item) => {
      const work = workFromItem(item, hit.platform.id)
      if (work && collectionWorkIds!.has(work.id)) add(work)
    })
  } else {
    walk(state, (item) => add(workFromItem(item, hit.platform.id)))
  }
  worksFromHtml(html, hit.platform.id, hit.canonical).forEach((work) => {
    if (!collectionWorkIds || collectionWorkIds.has(work.id)) add(work)
  })
  return works
}

function pageTitle(meta: Record<string, string>, hit: PlatformHit, work: JsonObject, user: PageUser | null, collection: PageCollection | null): string {
  if (hit.pageKind === 'user') return user?.name || meta.title || hit.platform.name + ' 用户 ' + hit.id
  if (hit.pageKind === 'collection') return collection?.name || meta.title || hit.platform.name + ' 合集 ' + hit.id
  return stringOf(work.title, work.desc, work.description, work.text) || meta.title || hit.platform.name + ' ' + hit.id
}

export function parsePageHtml(hit: PlatformHit, html: string): MediaInfo {
  const state = inlineState(html, STATE_MARKERS)
  const meta = metaFields(html)
  const work = hit.pageKind === 'work' ? findWorkNode(state, hit) : {}
  const user = findUser(state, hit, work)
  const collectionMatch = hit.pageKind === 'user' ? null : findCollection(state, hit, work)
  const collection = collectionMatch?.info || null
  const works = hit.pageKind === 'collection' ? collectWorks(state, html, hit, collectionMatch) : undefined
  const kind = hit.pageKind === 'work' ? 'video' : 'unknown'
  return normalizeMediaInfo({
    platform: hit.platform.id,
    platformName: hit.platform.name,
    category: hit.platform.category,
    kind,
    id: hit.id,
    title: pageTitle(meta, hit, work, user, collection),
    author: user?.name || stringOf(work.author, objectOf(work.author).name) || meta.author || '',
    avatar: user?.avatar || '',
    cover: mediaUrl(work.cover || work.pic || work.poster || objectOf(work.video).cover) || meta.cover || works?.[0]?.cover || '',
    desc: hit.pageKind === 'user'
      ? user?.bio || meta.desc
      : hit.pageKind === 'collection' ? collection?.desc || meta.desc : stringOf(work.desc, work.description) || meta.desc,
    pageUrl: hit.pageUrl,
    canonicalUrl: hit.canonical,
    pageKind: hit.pageKind,
    user: user ? {
      ...user,
      id: user.id || hit.userId || hit.id,
      url: user.url || hit.userUrl || hit.canonical,
    } : undefined,
    collection: collection || (hit.pageKind === 'collection' ? {
      id: hit.collectionId || hit.id,
      name: meta.title || hit.platform.name + ' 合集',
      url: hit.collectionUrl || hit.canonical,
    } : undefined),
    works,
    playerUrl: hit.pageKind === 'work' ? findPlayerUrl(state, work, hit) : '',
    tracks: [],
    notice: hit.platform.mode === 'info-only'
      ? '受版权保护，仅展示官方页面信息，不提供媒体直链。'
      : hit.pageKind === 'collection' ? '仅展示当前页面已加载的作品。' : '',
    fetchedBy: 'local',
  }, {
    platform: hit.platform.id,
    platformName: hit.platform.name,
    category: hit.platform.category,
    id: hit.id,
    pageUrl: hit.pageUrl,
    canonicalUrl: hit.canonical,
    fetchedBy: 'local',
  })
}

function mediaUrlFromHtml(html: string): string {
  const mediaTag = /<(?:video|source)\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(mediaTag)?.[1] || ''
  return httpUrl(direct)
}

export function enrichWorkPage(info: MediaInfo, hit: PlatformHit, html: string): MediaInfo {
  const page = parsePageHtml(hit, html)
  const pageUserUrl = page.user && platformOf(page.user.url)
  const pageUser = page.user && (pageUserUrl?.pageKind === 'user' || !page.user.id || !page.user.url)
    ? { ...page.user, url: pageUserUrl?.pageKind === 'user' ? pageUserUrl.canonical : page.user.url }
    : undefined
  const user = info.user || pageUser
  const pageCollectionUrl = page.collection && platformOf(page.collection.url)
  const pageCollection = page.collection && (pageCollectionUrl?.pageKind === 'collection' || !page.collection.url)
    ? { ...page.collection, url: pageCollectionUrl?.pageKind === 'collection' ? pageCollectionUrl.canonical : page.collection.url }
    : page.collection
  const collection = info.collection || pageCollection
  const author = info.author || page.author
  const playerUrl = info.playerUrl || page.playerUrl || mediaUrlFromHtml(html)
  return normalizeMediaInfo({
    ...info,
    title: info.title || page.title,
    desc: info.desc || page.desc,
    cover: info.cover || page.cover,
    author,
    avatar: info.avatar || page.avatar,
    user: user || (author ? {
      id: hit.userId || '',
      name: author,
      bio: '',
      url: hit.userUrl || '',
    } : undefined),
    collection: collection || undefined,
    ...(playerUrl ? { playerUrl } : {}),
    fetchedBy: info.fetchedBy,
  }, {
    platform: hit.platform.id,
    platformName: hit.platform.name,
    category: hit.platform.category,
    id: hit.id,
    pageUrl: hit.pageUrl,
    canonicalUrl: hit.canonical,
    fetchedBy: info.fetchedBy,
  })
}

export async function parsePlatformPage(hit: PlatformHit, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, hit.canonical || hit.pageUrl, {
    ua: MOBILE_PLATFORMS.has(hit.platform.id) ? MOBILE_UA : DESKTOP_UA,
    referer: hit.pageUrl,
    signal: ctx.signal,
  })
  return parsePageHtml(hit, html)
}
