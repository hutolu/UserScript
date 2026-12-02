import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext, TrackGroup } from '../core/types'
import {
  MOBILE_UA,
  type AdapterTarget,
  type JsonObject,
  addImageGroups,
  addVideoVariants,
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
  stripHtml,
  timestampFrom,
} from './common'

const UA = MOBILE_UA
const REFERER = 'https://m.weibo.cn/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function statusFrom(_target: AdapterTarget, payload: unknown): JsonObject {
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  const direct = objectOf(data.status || data.mblog || root.status)
  if (Object.keys(direct).length) return direct
  const found = findObject(
    payload,
    (item) =>
      !!stringOf(item.id, item.mid, item.idstr) &&
      (!!objectOf(item.page_info).media_info || !!arrayOf(item.pics).length || !!Object.keys(objectOf(item.retweeted_status)).length),
  )
  if (Object.keys(found).length) return found
  throw new Error('未找到微博正文数据')
}

function parseWeibo(target: AdapterTarget, payload: unknown): MediaInfo {
  const status = statusFrom(target, payload)
  const page = objectOf(status.page_info || status.pageInfo)
  const media = objectOf(page.media_info || page.mediaInfo || status.media_info)
  const user = objectOf(status.user)
  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  const rawVariants = arrayOf(media.playback_list).length ? arrayOf(media.playback_list) : arrayOf(media.variants)
  const variants = rawVariants.map((value) => {
    const item = objectOf(value)
    const playback = objectOf(item.play_info || item.playInfo)
    return Object.keys(playback).length ? { ...item, ...playback } : item
  })
  if (variants.length) {
    const group = makeGroup('video', 1, 1)
    groups.push(group)
    addVideoVariants(tracks, variants, 'weibo-video', HEADERS, group)
  }
  const direct = firstUrl(media.mp4_hd_url, media.mp4_sd_url, media.play_url, media.stream_url, status.video_url)
  if (!tracks.length && direct) {
    const group = makeGroup('video', 1, 1)
    groups.push(group)
    tracks.push(
      makeTrack({
        id: 'weibo-video-0',
        kind: 'video',
        url: direct,
        group,
        quality: {
          label: media.mp4_hd_url && direct === mediaUrl(media.mp4_hd_url) ? '高清' : '标清',
          width: numberFrom(media.width) || undefined,
          height: numberFrom(media.height) || undefined,
          bitrate: numberFrom(media.bitrate) || undefined,
        },
        headers: HEADERS,
        watermark: 'maybe',
      }),
    )
  }

  const picMap = objectOf(status.pic_infos || status.picInfos)
  const picIds = arrayOf(status.pic_ids || status.picIds).map(stringOf).filter(Boolean)
  let pictures = picIds.map((id) => objectOf(picMap[id]))
  if (!pictures.length) pictures = arrayOf(status.pics).map(objectOf)
  const urls = pictures
    .map((picture) => firstUrl(picture.large, picture.original, picture.url, picture.thumbnail_pic))
    .filter(Boolean)
  addImageGroups(tracks, groups, urls, 'weibo-image', HEADERS)
  if (!tracks.length) throw new Error('微博正文没有可提取媒体')

  const text = stripHtml(stringOf(status.text, status.desc))
  const retweeted = objectOf(status.retweeted_status)
  const title = stringOf(status.title, retweeted.title) || text || '微博'
  return makeMediaInfo('weibo', target, {
    id: stringOf(status.idstr, status.id, status.mid, target.id),
    kind: tracks.some((track) => track.kind === 'video') && tracks.some((track) => track.kind === 'image') ? 'mixed' : undefined,
    title: title.length > 120 ? title.slice(0, 120) : title,
    desc: text,
    author: stringOf(user.screen_name, user.name),
    avatar: firstMediaUrl(user.profile_image_url, user.avatar_hd),
    cover: firstMediaUrl(page.page_pic, media.cover_pic, media.poster) || urls[0] || '',
    duration: durationFrom(media.duration, page.duration),
    publishedAt: timestampFrom(status.created_at),
    groups,
    tracks,
    stats: {
      play: numberFrom(media.play_count, status.play_count),
      like: numberFrom(status.attitudes_count),
      comment: numberFrom(status.comments_count),
      share: numberFrom(status.reposts_count),
    },
    notice: /m3u8/i.test(tracks.map((track) => track.url).join(' ')) ? '包含 m3u8，仅可复制或打开播放。' : '',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const url = target.id.includes(':')
    ? 'https://h5.video.weibo.com/api/component?fid=' + encodeURIComponent(target.id)
    : 'https://m.weibo.cn/statuses/show?id=' + encodeURIComponent(target.id)
  const payload = await fetchJson<unknown>(ctx.http, url, { ua: UA, referer: REFERER, signal: ctx.signal })
  return parseWeibo(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.$render_data =', '$render_data =', 'window.__INITIAL_STATE__='])
  if (state) {
    try {
      return parseWeibo(target, state)
    } catch {
      /* 桌面页可能是空壳，继续读取 video / og */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('微博页面未包含媒体')
  return makeMediaInfo('weibo', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'weibo-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const weiboAdapter: PlatformAdapter = {
  id: 'weibo',
  parse(target, ctx) {
    return parseWithFallback('weibo', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
