import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext } from '../core/types'
import {
  DESKTOP_UA,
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

const UA = DESKTOP_UA
const REFERER = 'https://haokan.baidu.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function parseHaokan(target: AdapterTarget, payload: unknown): MediaInfo {
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  let video = objectOf(data.videoInfo || data.video || root.videoInfo)
  const identified = stringOf(video.vid, video.id) === target.id
  if (!identified) {
    const list = arrayOf(data.list).length ? arrayOf(data.list) : arrayOf(data.videos)
    video = list.map(objectOf).find((item) => stringOf(item.vid, item.id) === target.id) || {}
  }
  if (!Object.keys(video).length) {
    video = findObject(
      payload,
      (item) => stringOf(item.vid, item.id) === target.id &&
        (!!firstUrl(item.playUrl, item.play_url, item.mp4, item.url) || !!arrayOf(item.playList).length),
    )
  }
  if (!Object.keys(video).length) throw new Error('未找到好看视频数据')
  const tracks: MediaTrack[] = []
  const variants = arrayOf(video.playList).length ? arrayOf(video.playList) : arrayOf(video.variants)
  addVideoVariants(tracks, variants, 'haokan-video', HEADERS)
  const direct = firstUrl(video.playUrl, video.play_url, video.mp4, video.mp4_url, video.url)
  if (!tracks.length && direct) {
    tracks.push(
      makeTrack({
        id: 'haokan-video-0',
        kind: 'video',
        url: direct,
        quality: { label: numberFrom(video.height) ? numberFrom(video.height) + 'P' : '原画' },
        headers: HEADERS,
        watermark: 'maybe',
      }),
    )
  }
  if (!tracks.length) throw new Error('好看视频没有播放地址')
  return makeMediaInfo('haokan', target, {
    id: stringOf(video.vid, video.id, target.id),
    title: stringOf(video.title, video.video_title),
    desc: stringOf(video.desc, video.description, video.video_desc),
    author: stringOf(video.author, video.source_name, objectOf(video.author_info).name),
    avatar: firstMediaUrl(video.avatar, objectOf(video.author_info).avatar),
    cover: firstMediaUrl(video.cover, video.poster, video.thumbnail, video.image),
    duration: durationFrom(video.duration, video.video_duration),
    publishedAt: timestampFrom(video.publishTime, video.publish_time),
    tracks,
    stats: {
      play: numberFrom(video.playCount, video.view_count),
      like: numberFrom(video.likeCount, video.like_count),
      comment: numberFrom(video.commentCount, video.comment_count),
      share: numberFrom(video.shareCount),
    },
    notice: '百度可能风控 JSON 接口，失败时尝试页面内嵌数据。',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://haokan.baidu.com/v?_format=json&vid=' + encodeURIComponent(target.id),
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parseHaokan(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=', 'window._ROUTER_DATA ='])
  if (state) {
    try {
      return parseHaokan(target, state)
    } catch {
      /* 百度部分页面只提供 og */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('好看视频页面未包含播放地址')
  return makeMediaInfo('haokan', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'haokan-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const haokanAdapter: PlatformAdapter = {
  id: 'haokan',
  parse(target, ctx) {
    return parseWithFallback('haokan', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
