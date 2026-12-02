import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext } from '../core/types'
import {
  ANDROID_UA,
  type AdapterTarget,
  addVideoVariants,
  arrayOf,
  durationFrom,
  fetchJson,
  fetchText,
  findObject,
  firstMediaUrl,
  firstUrl,
  inlineState,
  makeMediaInfo,
  makeTrack,
  mediaUrl,
  metaFields,
  numberFrom,
  objectOf,
  parseWithFallback,
  stringOf,
  timestampFrom,
} from './common'

const UA = ANDROID_UA
const REFERER = 'https://h5.weishi.qq.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function parseWeishi(target: AdapterTarget, payload: unknown): MediaInfo {
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  let feed = objectOf(data.feed || data.video || root.feed)
  const identified = stringOf(feed.feedid, feed.id) === target.id
  if (!identified) {
    const list = arrayOf(data.feeds).length ? arrayOf(data.feeds) : arrayOf(data.videoList)
    feed = list.map(objectOf).find((item) => stringOf(item.feedid, item.id) === target.id) || {}
  }
  if (!Object.keys(feed).length) {
    feed = findObject(
      payload,
      (item) => stringOf(item.feedid, item.id) === target.id &&
        (!!firstUrl(item.playUrl, item.videoUrl, item.url) || !!objectOf(item.video).playUrl),
    )
  }
  if (!Object.keys(feed).length) throw new Error('未找到微视作品数据')
  const video = objectOf(feed.video)
  const variants = arrayOf(video.variants).length ? arrayOf(video.variants) : arrayOf(feed.variants)
  const tracks: MediaTrack[] = []
  addVideoVariants(tracks, variants, 'weishi-video', HEADERS)
  const direct = firstUrl(video.playUrl, video.play_url, feed.playUrl, feed.videoUrl, feed.play_url)
  if (!tracks.length && direct) {
    tracks.push(
      makeTrack({
        id: 'weishi-video-0',
        kind: 'video',
        url: direct,
        quality: {
          label: numberFrom(video.height) ? numberFrom(video.height) + 'P' : '原画',
          width: numberFrom(video.width) || undefined,
          height: numberFrom(video.height) || undefined,
        },
        headers: HEADERS,
        watermark: 'maybe',
      }),
    )
  }
  if (!tracks.length) throw new Error('微视作品没有播放地址')
  return makeMediaInfo('weishi', target, {
    id: stringOf(feed.feedid, feed.id, target.id),
    title: stringOf(feed.title, feed.desc, video.title),
    desc: stringOf(feed.desc, feed.description),
    author: stringOf(feed.nickname, objectOf(feed.author).nickname, objectOf(feed.user).name),
    avatar: firstMediaUrl(feed.avatar, objectOf(feed.author).avatar),
    cover: firstMediaUrl(video.cover, video.poster, feed.cover, feed.poster),
    duration: durationFrom(video.duration, feed.duration),
    publishedAt: timestampFrom(feed.createTime, feed.timestamp),
    tracks,
    stats: {
      play: numberFrom(feed.playCount, feed.viewCount),
      like: numberFrom(feed.likeCount, feed.diggCount),
      comment: numberFrom(feed.commentCount),
      share: numberFrom(feed.shareCount),
    },
    notice: '微视为中评级平台，接口参数变化时需依赖分享页。',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://h5.weishi.qq.com/web/app/pc-ws/WSH5GetPlayPage?feedid=' + encodeURIComponent(target.id),
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parseWeishi(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=', 'window._ROUTER_DATA ='])
  if (state) {
    try {
      return parseWeishi(target, state)
    } catch {
      /* 部分分享页只暴露 video 标签 */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('微视页面未包含播放地址')
  return makeMediaInfo('weishi', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'weishi-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const weishiAdapter: PlatformAdapter = {
  id: 'weishi',
  parse(target, ctx) {
    return parseWithFallback('weishi', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
