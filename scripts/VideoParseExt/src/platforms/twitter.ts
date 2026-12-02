import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext, TrackGroup } from '../core/types'
import {
  DESKTOP_UA,
  type AdapterTarget,
  type JsonObject,
  arrayOf,
  fetchJson,
  fetchText,
  findObject,
  firstMediaUrl,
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

const UA = DESKTOP_UA
const REFERER = 'https://x.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

/** 计划 §4.1 锁定的官方 syndication token 算法。 */
export function syndicationToken(id: string): string {
  return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '')
}

type TwitterMedia = {
  type: string
  url: string
  variants: JsonObject[]
}

function normalizeMedia(details: unknown[]): TwitterMedia[] {
  return details.map(objectOf).flatMap((detail) => {
    const type = stringOf(detail.type).toLowerCase()
    const url = firstMediaUrl(detail.media_url_https, detail.media_url)
    const info = objectOf(detail.video_info)
    const variants = arrayOf(info.variants).map(objectOf)
    if (!url && (type === 'photo' || !variants.length)) return []
    return [{ type, url, variants }]
  })
}

export function parseSyndicationTweet(target: AdapterTarget, payload: unknown): MediaInfo {
  const root = objectOf(payload)
  const tweet = Object.keys(objectOf(root.tweet)).length ? objectOf(root.tweet) : root
  const user = objectOf(tweet.user)
  const details = arrayOf(tweet.mediaDetails).length ? arrayOf(tweet.mediaDetails) : arrayOf(tweet.media_details)
  const legacy = arrayOf(objectOf(tweet.extended_entities).media)
  const media = normalizeMedia(details.length ? details : legacy)
  if (!media.length) throw new Error('推文没有可提取媒体')

  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  const total = media.length
  let notice = ''
  media.forEach((item, mediaIndex) => {
    const position = mediaIndex + 1
    const isPhoto = item.type === 'photo'
    const isGif = item.type === 'animated_gif'
    const kind = isPhoto ? 'image' : 'video'
    const label = isPhoto ? '图片' : isGif ? '动图' : '视频'
    const group = makeGroup(kind, position, total, label + ' ' + position + '/' + total)
    groups.push(group)

    if (isPhoto) {
      const url = new URL(item.url)
      url.searchParams.set('name', 'orig')
      tracks.push(
        makeTrack({
          id: 'twitter-photo-' + position,
          kind: 'image',
          url: url.href,
          group,
          quality: { label: '原图' },
          headers: HEADERS,
        }),
      )
      return
    }

    const mp4 = item.variants
      .filter((variant) => {
        const contentType = stringOf(variant.content_type).toLowerCase()
        const url = mediaUrl(variant.url)
        return contentType === 'video/mp4' && !!url && !/\.m3u8(?:[?#]|$)/i.test(url)
      })
      .sort((a, b) => numberFrom(b.bitrate) - numberFrom(a.bitrate))[0]
    const direct = mediaUrl(mp4?.url)
    if (!direct) return
    const bitrate = numberFrom(mp4?.bitrate)
    tracks.push(
      makeTrack({
        id: 'twitter-' + (isGif ? 'gif-' : 'video-') + position,
        kind: 'video',
        url: direct,
        group,
        quality: {
          label: isGif ? '动图（无音轨）' : bitrate ? Math.round(bitrate / 1000) + ' kbps' : '视频',
          bitrate: bitrate || undefined,
          codec: stringOf(mp4?.codec) || undefined,
        },
        headers: HEADERS,
      }),
    )
    if (isGif) notice = '动图 MP4 无音轨。'
  })
  if (!tracks.length) throw new Error('推文未提供可下载的 MP4 或原图')

  const kinds = new Set(tracks.map((track) => track.kind))
  const text = stripHtml(stringOf(tweet.full_text, tweet.text))
  const screenName = stringOf(user.screen_name)
  const name = stringOf(user.name)
  const mediaFirst = media[0]
  return makeMediaInfo('twitter', target, {
    id: stringOf(tweet.id_str, tweet.id, target.id),
    kind: kinds.size > 1 ? 'mixed' : tracks[0].kind === 'image' ? 'image' : 'video',
    title: text || '推文 ' + stringOf(tweet.id_str, tweet.id, target.id),
    desc: text,
    author: name && screenName && name !== screenName ? name + ' (@' + screenName + ')' : screenName || name,
    avatar: firstMediaUrl(user.profile_image_url_https, user.profile_image_url),
    cover: mediaFirst?.url || '',
    publishedAt: timestampFrom(tweet.created_at),
    groups,
    tracks,
    stats: {
      play: numberFrom(tweet.view_count, objectOf(tweet.public_metrics).view_count),
      like: numberFrom(tweet.favorite_count, objectOf(tweet.public_metrics).like_count),
      comment: numberFrom(tweet.reply_count, objectOf(tweet.public_metrics).reply_count),
      share: numberFrom(tweet.retweet_count, objectOf(tweet.public_metrics).retweet_count),
    },
    notice,
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const url = new URL('https://cdn.syndication.twimg.com/tweet-result')
  url.searchParams.set('id', target.id)
  url.searchParams.set('lang', 'en')
  url.searchParams.set('token', syndicationToken(target.id))
  const payload = await fetchJson<unknown>(ctx.http, url.href, { ua: UA, referer: REFERER, signal: ctx.signal })
  return parseSyndicationTweet(target, payload)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, target.canonical, { ua: UA, referer: REFERER, signal: ctx.signal })
  const state = inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=', 'window._ROUTER_DATA ='])
  if (state) {
    const tweet = findObject(
      state,
      (item) => !!arrayOf(item.mediaDetails).length || !!arrayOf(item.media_details).length || !!arrayOf(objectOf(item.extended_entities).media).length,
    )
    if (Object.keys(tweet).length) return parseSyndicationTweet(target, tweet)
  }
  const meta = metaFields(html)
  const videoMeta = /<meta\b[^>]*(?:property|name)=["'](?:og:video|twitter:player:stream)["'][^>]*>/i.exec(html)?.[0] || ''
  const direct = firstMediaUrl(meta.video, /content\s*=\s*["']([^"']+)["']/i.exec(videoMeta)?.[1])
  const cover = meta.cover
  if (!mediaUrl(direct)) throw new Error('推特页面未包含媒体')
  return makeMediaInfo('twitter', target, {
    title: meta.title,
    desc: meta.desc,
    cover,
    tracks: [
      makeTrack({
        id: 'twitter-html',
        kind: 'video',
        url: direct,
        quality: { label: '视频' },
        headers: HEADERS,
      }),
    ],
  })
}

export const twitterAdapter: PlatformAdapter = {
  id: 'twitter',
  parse(target, ctx) {
    return parseWithFallback('twitter', [
      () => fromApi(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
