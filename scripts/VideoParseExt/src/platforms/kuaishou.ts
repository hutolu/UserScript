import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext, TrackGroup } from '../core/types'
import {
  ANDROID_UA,
  type AdapterTarget,
  addImageGroups,
  arrayOf,
  durationFrom,
  fetchJson,
  fetchText,
  findObject,
  firstMediaUrl,
  firstUrl,
  inlineState,
  makeGroup,
  makeMediaInfo,
  makeTrack,
  mediaUrl,
  metaFields,
  numberFrom,
  objectOf,
  parseWithFallback,
  stringOf,
  timestampFrom,
  urlFromList,
} from './common'

const UA = ANDROID_UA
const REFERER = 'https://www.kuaishou.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function parsePhoto(target: AdapterTarget, payload: unknown): MediaInfo {
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  let photo = objectOf(data.photo || data.item || root.photo)
  if (!Object.keys(photo).length) {
    photo = findObject(
      payload,
      (item) =>
        (!!stringOf(item.photoId, item.itemId) || !!stringOf(item.caption)) &&
        (!!firstUrl(item.playUrl, item.photoUrl) || !!arrayOf(item.imageUrls).length || !!arrayOf(item.images).length),
    )
  }
  if (!Object.keys(photo).length) throw new Error('未找到快手作品数据')

  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  const playUrl = firstUrl(photo.playUrl, photo.playUrlH265, photo.photoUrl)
  if (playUrl) {
    const group = makeGroup('video', 1, 1)
    groups.push(group)
    tracks.push(
      makeTrack({
        id: 'kuaishou-video',
        kind: 'video',
        url: playUrl,
        group,
        quality: {
          label: numberFrom(photo.height) ? numberFrom(photo.height) + 'P' : '原画',
          width: numberFrom(photo.width) || undefined,
          height: numberFrom(photo.height) || undefined,
          codec: stringOf(photo.codec) || undefined,
        },
        headers: HEADERS,
      }),
    )
  }
  const images = arrayOf(photo.imageUrls).length ? arrayOf(photo.imageUrls) : arrayOf(photo.images)
  const urls = images.map((image) => urlFromList(image)).filter(Boolean)
  addImageGroups(tracks, groups, urls, 'kuaishou-image', HEADERS)
  if (!tracks.length) throw new Error('快手作品没有媒体地址')

  return makeMediaInfo('kuaishou', target, {
    id: stringOf(photo.photoId, photo.itemId, target.id),
    kind: tracks.some((track) => track.kind === 'video') && tracks.some((track) => track.kind === 'image') ? 'mixed' : undefined,
    title: stringOf(photo.caption, photo.title),
    desc: stringOf(photo.caption),
    author: stringOf(photo.userName, photo.user_name, objectOf(photo.user).name),
    avatar: firstMediaUrl(photo.headUrl, photo.avatar),
    cover: firstMediaUrl(photo.coverUrl, photo.cover) || urls[0] || '',
    duration: durationFrom(photo.duration),
    publishedAt: timestampFrom(photo.timestamp, photo.createTime),
    groups,
    tracks,
    stats: {
      play: numberFrom(photo.playCount, photo.viewCount),
      like: numberFrom(photo.likeCount),
      comment: numberFrom(photo.commentCount),
      share: numberFrom(photo.shareCount),
    },
    notice: '快手接口未实现签名，优先使用分享页内嵌数据。',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://api.kuaishou.com/rest/n/newfeed/item/detail?itemId=' + encodeURIComponent(target.id),
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parsePhoto(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  for (const marker of ['window.INIT_STATE=', 'INIT_STATE=', 'window.__APOLLO_STATE__=', '__APOLLO_STATE__=']) {
    const state = inlineState(html, [marker])
    if (!state) continue
    try {
      return parsePhoto(target, state)
    } catch {
      /* Apollo 与 INIT_STATE 结构不同，继续尝试 */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('快手页面未包含媒体')
  return makeMediaInfo('kuaishou', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'kuaishou-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const kuaishouAdapter: PlatformAdapter = {
  id: 'kuaishou',
  parse(target, ctx) {
    return parseWithFallback('kuaishou', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
