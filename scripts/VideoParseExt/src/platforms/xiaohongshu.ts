import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext, TrackGroup } from '../core/types'
import {
  MOBILE_UA,
  type AdapterTarget,
  type JsonObject,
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
} from './common'

const UA = MOBILE_UA
const REFERER = 'https://www.xiaohongshu.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function noteFrom(target: AdapterTarget, payload: unknown): JsonObject {
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  const map = objectOf(data.noteDetailMap || data.note_detail_map || root.noteDetailMap)
  const mappedEntry = objectOf(map[target.id])
  const mapped = objectOf(mappedEntry.note || mappedEntry)
  if (Object.keys(mapped).length) return mapped
  const noteData = objectOf(objectOf(data.noteData).data).noteData
  if (Object.keys(objectOf(noteData)).length) return objectOf(noteData)
  const nestedMap = objectOf(objectOf(data.note).noteDetailMap)
  if (Object.keys(nestedMap).length) {
    const entry = objectOf(nestedMap[target.id])
    return objectOf(entry.note || entry)
  }
  const direct = objectOf(data.note || root.note)
  if (Object.keys(direct).length) return direct
  const found = findObject(
    payload,
    (item) =>
      (!!stringOf(item.noteId, item.note_id) || !!stringOf(item.title, item.desc)) &&
      (!!firstUrl(objectOf(item.video).media, item.video) || !!arrayOf(item.imageList).length || !!arrayOf(item.images).length),
  )
  if (Object.keys(found).length) return found
  throw new Error('未找到小红书笔记数据')
}

function parseNote(target: AdapterTarget, payload: unknown): MediaInfo {
  const note = noteFrom(target, payload)
  const user = objectOf(note.user || note.author)
  const video = objectOf(note.video)
  const media = objectOf(video.media)
  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  const streams = arrayOf(media.stream).length
    ? arrayOf(media.stream)
    : arrayOf(video.stream).length
      ? arrayOf(video.stream)
      : arrayOf(media.video)
  const normalized = streams
    .map(objectOf)
    .map((stream) => {
      const url = firstUrl(stream.videoUrl, stream.playUrl, stream.backupUrls, stream.url)
      const codec = stringOf(stream.codec, stream.videoCodec).toLowerCase()
      return { stream, url, codec }
    })
    .filter((item) => !!item.url)
    .sort((a, b) => Number(/h265|hevc/.test(b.codec)) - Number(/h265|hevc/.test(a.codec)))
  normalized.forEach(({ stream, url, codec }, index) => {
    const group = makeGroup('video', 1, 1)
    if (!groups.length) groups.push(group)
    tracks.push(
      makeTrack({
        id: 'xhs-video-' + index,
        kind: 'video',
        url,
        group,
        quality: {
          label: /h265|hevc/.test(codec) ? 'H265 无水印' : stringOf(stream.quality) || 'H264',
          width: numberFrom(stream.width) || undefined,
          height: numberFrom(stream.height) || undefined,
          bitrate: numberFrom(stream.bitrate, stream.videoBitrate) || undefined,
          codec: codec || undefined,
        },
        headers: HEADERS,
        watermark: /h265|hevc/.test(codec) ? 'none' : 'maybe',
      }),
    )
  })
  if (!normalized.length) {
    const url = firstUrl(media.videoUrl, video.playUrl, video.url)
    if (url) {
      const group = makeGroup('video', 1, 1)
      groups.push(group)
      tracks.push(
        makeTrack({
          id: 'xhs-video-0',
          kind: 'video',
          url,
          group,
          quality: { label: '视频' },
          headers: HEADERS,
          watermark: 'maybe',
        }),
      )
    }
  }

  const images = arrayOf(note.imageList).length ? arrayOf(note.imageList) : arrayOf(note.images)
  const urls = images
    .map((value) => {
      const image = objectOf(value)
      const info = arrayOf(image.infoList).map(objectOf).sort((a, b) => numberFrom(b.width) - numberFrom(a.width))[0] || {}
      return firstUrl(image.urlDefault, image.url, info.url, image.urlPre)
    })
    .filter(Boolean)
  addImageGroups(tracks, groups, urls, 'xhs-image', HEADERS)
  if (!tracks.length) throw new Error('小红书笔记没有媒体地址')

  const cover = firstUrl(video.cover, video.poster, objectOf(images[0]).urlDefault, objectOf(images[0]).url)
  const stats = objectOf(note.interactInfo)
  return makeMediaInfo('xiaohongshu', target, {
    id: stringOf(note.noteId, note.note_id, target.id),
    kind: tracks.some((track) => track.kind === 'video') && tracks.some((track) => track.kind === 'image') ? 'mixed' : undefined,
    title: stringOf(note.title, note.desc),
    desc: stringOf(note.desc),
    author: stringOf(user.nickname, user.name),
    avatar: firstMediaUrl(user.avatar, user.images),
    cover: mediaUrl(cover),
    duration: durationFrom(video.duration, media.duration),
    publishedAt: timestampFrom(note.time, note.createTime, note.publishTime),
    groups,
    tracks,
    stats: {
      play: numberFrom(stats.viewCount),
      like: numberFrom(stats.likedCount, stats.likeCount),
      comment: numberFrom(stats.commentCount),
      share: numberFrom(stats.shareCount),
    },
    notice: /h265|hevc/i.test(JSON.stringify(note.video)) ? '已优先 H265；H264 通常带水印。' : '',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://www.xiaohongshu.com/api/sns/web/v1/feed?note_id=' + encodeURIComponent(target.id),
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parseNote(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=', 'window._ROUTER_DATA ='])
  if (state) {
    try {
      return parseNote(target, state)
    } catch {
      /* 登录页没有 noteDetailMap */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('小红书页面未包含媒体')
  return makeMediaInfo('xiaohongshu', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'xhs-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const xiaohongshuAdapter: PlatformAdapter = {
  id: 'xiaohongshu',
  parse(target, ctx) {
    return parseWithFallback('xiaohongshu', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
