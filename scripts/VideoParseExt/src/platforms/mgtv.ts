import { ParseError } from '../core/types'
import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext } from '../core/types'
import {
  DESKTOP_UA,
  type AdapterTarget,
  type JsonObject,
  durationFrom,
  expiresFromUrl,
  fetchJson,
  fetchText,
  findObjects,
  firstMediaUrl,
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
  urlFromList,
  videoQualityLabel,
} from './common'

const UA = DESKTOP_UA
const REFERER = 'https://www.mgtv.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function hasDrm(value: unknown): boolean {
  return findObjects(value, (item) => item.drm === true || item.isDrm === true || item.encrypt === true).length > 0
}

function parseMgtv(target: AdapterTarget, payload: unknown): MediaInfo {
  if (hasDrm(payload)) throw new ParseError('drm', '芒果TV该视频受 DRM 保护')
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  const info = objectOf(data.info || data.video || data.detail || root.info || data)
  const candidates = findObjects(
    payload,
    (item) =>
      !!urlFromList(item.stream) ||
      !!urlFromList(item.playurl) ||
      !!urlFromList(item.playUrl) ||
      !!mediaUrl(item.url, REFERER) && /\.(?:m3u8|mp4)(?:\?|$)/i.test(mediaUrl(item.url, REFERER)),
  )
  const streams: JsonObject[] = []
  const seen = new Set<string>()
  for (const candidate of candidates) {
    const list = [candidate.stream, candidate.streams, candidate.playurl, candidate.playUrl].flatMap((value) => {
      if (Array.isArray(value)) return value
      return value && (typeof value === 'object' || mediaUrl(value, REFERER)) ? [value] : []
    })
    if (!list.length) list.push(candidate)
    for (const value of list) {
      const stream = objectOf(value)
      const url = urlFromList(value)
      if (!url || seen.has(url)) continue
      if (!/\.(?:m3u8|mp4)(?:\?|$)/i.test(url)) continue
      seen.add(url)
      streams.push(stream)
    }
  }
  const tracks: MediaTrack[] = streams.map((stream, index) => {
    const url = urlFromList(stream)
    return makeTrack({
      id: 'mgtv-' + index,
      kind: 'video',
      url,
      quality: {
        label: stringOf(stream.definition, stream.name, stream.quality) || videoQualityLabel(stream.height),
        width: numberFrom(stream.width) || undefined,
        height: numberFrom(stream.height) || undefined,
        bitrate: numberFrom(stream.bitrate, stream.bandwidth) || undefined,
        codec: stringOf(stream.codec) || undefined,
      },
      headers: HEADERS,
      expiresAt: expiresFromUrl(url),
      watermark: 'maybe',
    })
  })
  if (!tracks.length) throw new Error('芒果TV未返回播放流')
  return makeMediaInfo('mgtv', target, {
    id: stringOf(info.video_id, info.id, target.id),
    title: stringOf(info.title, info.name),
    desc: stringOf(info.desc, info.description),
    author: stringOf(info.author, objectOf(info.host).name),
    avatar: mediaUrl(info.avatar),
    cover: firstMediaUrl(info.pic, info.cover, info.image, objectOf(data).cover),
    duration: durationFrom(info.duration),
    publishedAt: timestampFrom(info.publish_time, info.pubdate),
    tracks,
    notice: '芒果TV部分视频仅提供 VIP 试看或受版权保护。',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://pcweb.api.mgtv.com/player/video?video_id=' + encodeURIComponent(target.id),
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parseMgtv(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=', 'window.__NUXT__='])
  if (state) {
    try {
      return parseMgtv(target, state)
    } catch (error) {
      if (error instanceof ParseError && error.code === 'drm') throw error
    }
  }
  const meta = metaFields(html)
  const videoTag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const sourceTag = /<source\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(videoTag + sourceTag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('芒果TV页面未包含播放流')
  return makeMediaInfo('mgtv', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [
      makeTrack({
        id: 'mgtv-html',
        kind: 'video',
        url: direct,
        quality: { label: '视频' },
        headers: HEADERS,
        watermark: 'maybe',
      }),
    ],
    notice: '页面直链可能为试看流。',
  })
}

export const mgtvAdapter: PlatformAdapter = {
  id: 'mgtv',
  parse(target, ctx) {
    return parseWithFallback('mgtv', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
