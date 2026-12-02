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
const REFERER = 'https://h5.pipix.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function parseCell(target: AdapterTarget, payload: unknown): MediaInfo {
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  let cell = objectOf(data.cell || data.cell_info || data.item || root.cell)
  if (!Object.keys(cell).length) {
    const comments = arrayOf(data.cell_comments).length ? arrayOf(data.cell_comments) : arrayOf(root.cell_comments)
    const comment = comments.map(objectOf).find((item) => {
      const info = objectOf(item.comment_info)
      return stringOf(objectOf(info.cell_info).cell_id, info.cell_id) === target.id
    })
    const info = objectOf(objectOf(comment).comment_info)
    cell = objectOf(info.cell_info || info.cell)
  }
  if (!Object.keys(cell).length) {
    cell = findObject(
      payload,
      (item) =>
        stringOf(item.cell_id, item.item_id) === target.id &&
        (!!firstUrl(item.video, item.play_url, item.video_url) || !!arrayOf(item.image_list).length),
    )
  }
  if (!Object.keys(cell).length) throw new Error('未找到皮皮虾作品数据')
  const video = objectOf(cell.video)
  const author = objectOf(cell.author || cell.user)
  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  const direct = firstUrl(video.play_url, video.playUrl, video.url, cell.play_url, cell.video_url)
  if (direct) {
    const group = makeGroup('video', 1, 1)
    groups.push(group)
    tracks.push(
      makeTrack({
        id: 'pipixia-video',
        kind: 'video',
        url: direct,
        group,
        quality: {
          label: numberFrom(video.height) ? numberFrom(video.height) + 'P' : '原画',
          width: numberFrom(video.width) || undefined,
          height: numberFrom(video.height) || undefined,
        },
        headers: HEADERS,
      }),
    )
  }
  const images = arrayOf(cell.image_list).length ? arrayOf(cell.image_list) : arrayOf(cell.images)
  const urls = images.map((image) => urlFromList(image)).filter(Boolean)
  addImageGroups(tracks, groups, urls, 'pipixia-image', HEADERS)
  if (!tracks.length) throw new Error('皮皮虾作品没有媒体地址')
  const stats = objectOf(cell.statistics)
  return makeMediaInfo('pipixia', target, {
    id: stringOf(cell.cell_id, cell.item_id, target.id),
    kind: tracks.some((track) => track.kind === 'video') && tracks.some((track) => track.kind === 'image') ? 'mixed' : undefined,
    title: stringOf(cell.title, cell.content),
    desc: stringOf(cell.content, cell.description),
    author: stringOf(author.nickname, author.name),
    avatar: firstMediaUrl(author.avatar, author.head_url),
    cover: firstMediaUrl(video.cover, video.poster, cell.cover) || urls[0] || '',
    duration: durationFrom(video.duration, cell.duration),
    publishedAt: timestampFrom(cell.createTime, cell.timestamp),
    groups,
    tracks,
    stats: {
      play: numberFrom(stats.play_count, cell.play_count),
      like: numberFrom(stats.like_count, cell.like_count),
      comment: numberFrom(stats.comment_count, cell.comment_count),
      share: numberFrom(stats.share_count, cell.share_count),
    },
    notice: '皮皮虾评论区接口参数可能变化；失败时依赖分享页。',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://api.pipix.com/bds/cell/cell_comment?cell_id=' + encodeURIComponent(target.id) + '&count=20',
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parseCell(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=', 'window._ROUTER_DATA ='])
  if (state) {
    try {
      return parseCell(target, state)
    } catch {
      /* 页面可能只提供 video */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('皮皮虾页面未包含媒体')
  return makeMediaInfo('pipixia', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'pipixia-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const pipixiaAdapter: PlatformAdapter = {
  id: 'pipixia',
  parse(target, ctx) {
    return parseWithFallback('pipixia', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
