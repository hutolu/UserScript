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
const REFERER = 'https://www.izuiyou.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function parsePost(target: AdapterTarget, payload: unknown): MediaInfo {
  const root = objectOf(payload)
  const data = objectOf(root.data || payload)
  let post = objectOf(data.post || data.post_info || data.detail || root.post)
  if (!Object.keys(post).length) {
    post = findObject(
      payload,
      (item) =>
        (!!stringOf(item.post_id, item.pid, item.id) || !!stringOf(item.content, item.title)) &&
        (!!firstUrl(item.video, item.play_url, item.video_url) || !!arrayOf(item.images).length),
    )
  }
  if (!Object.keys(post).length) throw new Error('未找到最右作品数据')
  const video = objectOf(post.video)
  const author = objectOf(post.author || post.user)
  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  const direct = firstUrl(video.play_url, video.playUrl, video.url, post.play_url, post.video_url)
  if (direct) {
    const group = makeGroup('video', 1, 1)
    groups.push(group)
    tracks.push(
      makeTrack({
        id: 'zuiyou-video',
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
  const images = arrayOf(post.images).length ? arrayOf(post.images) : arrayOf(post.image_list)
  const urls = images.map((image) => urlFromList(image)).filter(Boolean)
  addImageGroups(tracks, groups, urls, 'zuiyou-image', HEADERS)
  if (!tracks.length) throw new Error('最右作品没有媒体地址')
  const stats = objectOf(post.stats)
  return makeMediaInfo('zuiyou', target, {
    id: stringOf(post.post_id, post.pid, post.id, target.id),
    kind: tracks.some((track) => track.kind === 'video') && tracks.some((track) => track.kind === 'image') ? 'mixed' : undefined,
    title: stringOf(post.title, post.content),
    desc: stringOf(post.content, post.description),
    author: stringOf(author.nickname, author.name),
    avatar: firstMediaUrl(author.avatar, author.head_url),
    cover: firstMediaUrl(video.cover, video.poster, post.cover) || urls[0] || '',
    duration: durationFrom(video.duration, post.duration),
    publishedAt: timestampFrom(post.createTime, post.timestamp),
    groups,
    tracks,
    stats: {
      play: numberFrom(stats.play_count, post.play_count),
      like: numberFrom(stats.like_count, post.like_count),
      comment: numberFrom(stats.comment_count, post.comment_count),
      share: numberFrom(stats.share_count, post.share_count),
    },
    notice: '最右 detail_h5 为 POST 且参数可能变化；未实现签名。',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const payload = await fetchJson<unknown>(
    ctx.http,
    'https://share.xiaochuankeji.cn/planck/share/post/detail_h5',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: REFERER, 'User-Agent': UA },
      body: JSON.stringify({ post_id: target.id }),
      signal: ctx.signal,
    },
  )
  return parsePost(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=', 'window._ROUTER_DATA ='])
  if (state) {
    try {
      return parsePost(target, state)
    } catch {
      /* 页面结构可能只暴露 video */
    }
  }
  const meta = metaFields(html)
  const tag = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || ''
  if (!mediaUrl(direct)) throw new Error('最右页面未包含媒体')
  return makeMediaInfo('zuiyou', target, {
    title: meta.title,
    desc: meta.desc,
    cover: meta.cover,
    tracks: [makeTrack({ id: 'zuiyou-html', kind: 'video', url: direct, headers: HEADERS, watermark: 'maybe' })],
  })
}

export const zuiyouAdapter: PlatformAdapter = {
  id: 'zuiyou',
  parse(target, ctx) {
    return parseWithFallback('zuiyou', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
