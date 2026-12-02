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
  timestampFrom,
  urlFromList,
} from './common'

const UA = MOBILE_UA
const REFERER = 'https://www.douyin.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function parseAweme(target: AdapterTarget, payload: unknown): MediaInfo {
  const root = objectOf(payload)
  const list = arrayOf(root.aweme_list).length ? arrayOf(root.aweme_list) : arrayOf(objectOf(root.data).aweme_list)
  const direct = objectOf(root.aweme_detail || root.aweme || objectOf(root.data).aweme)
  const directId = stringOf(direct.aweme_id)
  const selected: JsonObject = directId
    ? (directId === target.id ? direct : {})
    : list.map(objectOf).find((item) => stringOf(item.aweme_id) === target.id) || {}
  const aweme = Object.keys(selected).length
    ? selected
    : findObject(
        payload,
        (item) => stringOf(item.aweme_id) === target.id &&
          (!!objectOf(item.video).play_addr || !!arrayOf(item.images).length),
      ) || {}
  if (!Object.keys(aweme).length) throw new Error('未找到抖音作品数据')

  const author = objectOf(aweme.author)
  const video = objectOf(aweme.video)
  const stats = objectOf(aweme.statistics)
  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  const bitrates = arrayOf(video.bit_rate).map(objectOf)
  const playAddr = objectOf(video.play_addr || objectOf(bitrates[0]).play_addr)
  const variants = bitrates.length ? bitrates : arrayOf(video.play_addr)
  if (variants.length || urlFromList(playAddr)) {
    const group = makeGroup('video', 1, 1)
    groups.push(group)
    addVideoVariants(tracks, variants, 'douyin-video', HEADERS, group)
    if (!tracks.length) {
      const url = urlFromList(playAddr)
      if (url) {
        tracks.push(
          makeTrack({
            id: 'douyin-video-0',
            kind: 'video',
            url,
            group,
            quality: { label: '原画' },
            headers: HEADERS,
          }),
        )
      }
    }
  }

  const images = arrayOf(aweme.images).length
    ? arrayOf(aweme.images)
    : arrayOf(objectOf(aweme.image_post_info).images)
  const imageUrls = images
    .map((value) => {
      const image = objectOf(value)
      return firstUrl(image.url_list, image.url, image.display_image)
    })
    .filter(Boolean)
  addImageGroups(tracks, groups, imageUrls, 'douyin-image', HEADERS)
  if (!tracks.length) throw new Error('抖音作品没有可提取媒体')

  const cover = firstUrl(video.cover, video.origin_cover, video.dynamic_cover) || imageUrls[0] || ''
  return makeMediaInfo('douyin', target, {
    id: stringOf(aweme.aweme_id, target.id),
    kind: tracks.some((track) => track.kind === 'video') && tracks.some((track) => track.kind === 'image') ? 'mixed' : undefined,
    title: stringOf(aweme.desc, aweme.title),
    desc: stringOf(aweme.desc),
    author: stringOf(author.nickname, author.unique_id),
    avatar: firstMediaUrl(author.avatar_medium, author.avatar_larger),
    cover: mediaUrl(cover),
    duration: durationFrom(video.duration),
    publishedAt: timestampFrom(aweme.create_time),
    groups,
    tracks,
    stats: {
      play: numberFrom(stats.play_count),
      like: numberFrom(stats.digg_count),
      comment: numberFrom(stats.comment_count),
      share: numberFrom(stats.share_count),
    },
    notice: '未实现签名；接口受限时依赖分享页内嵌数据。',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://www.iesdouyin.com/web/api/v2/aweme/slidesinfo/?aweme_id=' + encodeURIComponent(target.id),
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parseAweme(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window._ROUTER_DATA =', '_ROUTER_DATA =', 'window.__INITIAL_STATE__='])
  if (state) {
    try {
      return parseAweme(target, state)
    } catch {
      /* 继续读取页面 video / og */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('抖音页面未包含媒体')
  return makeMediaInfo('douyin', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'douyin-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const douyinAdapter: PlatformAdapter = {
  id: 'douyin',
  parse(target, ctx) {
    return parseWithFallback('douyin', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
