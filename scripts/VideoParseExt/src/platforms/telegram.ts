import { backgroundUrl, pickAttr } from '../core/html'
import { ParseError } from '../core/types'
import type { MediaInfo, MediaTrack, PlatformAdapter, ParseContext, TrackGroup } from '../core/types'
import {
  DESKTOP_UA,
  type AdapterTarget,
  type HtmlTag,
  durationFrom,
  fetchText,
  makeGroup,
  makeMediaInfo,
  makeTrack,
  mediaUrl,
  metaFields,
  parseWithFallback,
  stringOf,
  stripHtml,
  tagsWithClass,
  timestampFrom,
} from './common'

const UA = DESKTOP_UA
const REFERER = 'https://t.me/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function privateTarget(target: AdapterTarget): boolean {
  if (/^c\//i.test(target.id)) return true
  try {
    return /^\/c\//i.test(new URL(target.url).pathname)
  } catch {
    return false
  }
}

function loginError(): ParseError {
  return new ParseError('login', 'Telegram 私有频道或群组需要登录', {
    hint: '打开原页，在 Telegram 内加入频道或群组后重试。',
  })
}

function originalPhoto(value: string): string {
  const url = new URL(value)
  const removedThumb = /_thumb(?=\.[a-z0-9]+$)/i.test(url.pathname)
  if (removedThumb) url.pathname = url.pathname.replace(/_thumb(?=\.[a-z0-9]+$)/i, '')
  if (!removedThumb || url.searchParams.has('size')) url.searchParams.set('size', 'orig')
  return url.href
}

function messageBlock(html: string, post: string): string {
  const wraps = tagsWithClass(html, 'tgme_widget_message_wrap')
  for (let index = 0; index < wraps.length; index += 1) {
    if (pickAttr(wraps[index].tag, 'data-post') !== post) continue
    return html.slice(wraps[index].index, wraps[index + 1]?.index ?? html.length)
  }
  const allTags = html.match(/<[a-z][^>]*>/gi) || []
  const matching = allTags.find((tag) => pickAttr(tag, 'data-post') === post)
  if (matching) {
    const start = html.indexOf(matching)
    const next = html.indexOf('data-post=', start + matching.length)
    return html.slice(start, next < 0 ? html.length : next)
  }
  if (allTags.some((tag) => pickAttr(tag, 'data-post'))) throw new Error('频道消息流中没有目标消息')
  return html
}

function innerText(html: string, className: string): string {
  const opening = tagsWithClass(html, className)[0]
  if (!opening) return ''
  const start = opening.index + opening.tag.length
  const end = html.indexOf('</div>', start)
  return stripHtml(html.slice(start, end < 0 ? html.length : end))
}

export function parseTelegramEmbed(target: AdapterTarget, html: string): MediaInfo {
  const post = target.id
  const block = messageBlock(html, post)
  const meta = metaFields(block || html)
  const events: Array<{ index: number; kind: 'video' | 'image'; url: string; cover?: string; duration?: number }> = []

  const videoWraps = tagsWithClass(block, 'tgme_widget_message_video_wrap')
  videoWraps.forEach((wrap: HtmlTag, index) => {
    const end = videoWraps[index + 1]?.index ?? block.length
    const chunk = block.slice(wrap.index, end)
    const videoTag = /<video\b[^>]*>/i.exec(chunk)?.[0] || /<source\b[^>]*>/i.exec(chunk)?.[0] || ''
    const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(videoTag)?.[1] || ''
    const url = mediaUrl(direct, REFERER)
    if (!url) return
    const thumb = tagsWithClass(chunk, 'tgme_widget_message_video_thumb')[0]
    const cover = thumb ? backgroundUrl(pickAttr(thumb.tag, 'style')) : ''
    const duration = /(?:data-duration|duration)\s*=\s*["']?(\d+(?:\.\d+)?)/i.exec(videoTag)?.[1]
    events.push({ index: wrap.index, kind: 'video', url, cover: mediaUrl(cover, REFERER), duration: Number(duration) || 0 })
  })

  tagsWithClass(block, 'tgme_widget_message_photo_wrap').forEach((wrap) => {
    const raw = backgroundUrl(pickAttr(wrap.tag, 'style'))
    const url = mediaUrl(raw, REFERER)
    if (!url) return
    events.push({ index: wrap.index, kind: 'image', url: originalPhoto(url) })
  })

  events.sort((a, b) => a.index - b.index)
  if (!events.length) {
    if (/private (?:channel|group)|join (?:channel|group)|subscribe to (?:this )?(?:channel|group)/i.test(block)) throw loginError()
    throw new Error('Telegram 消息没有视频或图片')
  }

  const tracks: MediaTrack[] = []
  const groups: TrackGroup[] = []
  events.forEach((event, index) => {
    const group = makeGroup(event.kind, index + 1, events.length)
    groups.push(group)
    tracks.push(
      makeTrack({
        id: 'telegram-' + event.kind + '-' + (index + 1),
        kind: event.kind,
        url: event.url,
        group,
        quality: event.kind === 'image' ? { label: '原图' } : { label: '视频' },
        headers: HEADERS,
      }),
    )
  })

  const firstVideo = events.find((event) => event.kind === 'video')
  const firstImage = events.find((event) => event.kind === 'image')
  const text = innerText(block, 'tgme_widget_message_text')
  const author = innerText(block, 'tgme_widget_message_owner')
  const time = /<time\b[^>]*datetime=["']([^"']+)["'][^>]*>/i.exec(block)?.[1] || ''
  const kinds = new Set(tracks.map((track) => track.kind))
  return makeMediaInfo('telegram', target, {
    id: post,
    kind: kinds.size > 1 ? 'mixed' : tracks[0].kind === 'image' ? 'image' : 'video',
    title: text || stringOf(meta.title) || 'Telegram 消息 ' + post,
    desc: text || stringOf(meta.desc),
    author,
    cover: firstVideo?.cover || firstImage?.url || meta.cover,
    duration: durationFrom(firstVideo?.duration),
    publishedAt: timestampFrom(time),
    groups,
    tracks,
    notice: 'Telegram 直链请求必须携带 Referer: https://t.me/。',
  })
}

function embedUrl(target: AdapterTarget): string {
  const url = new URL(target.canonical)
  url.hostname = 't.me'
  url.search = ''
  url.hash = ''
  url.searchParams.set('embed', '1')
  url.searchParams.set('mode', 'tme')
  return url.href
}

async function fromEmbed(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const html = await fetchText(ctx.http, embedUrl(target), { ua: UA, referer: REFERER, signal: ctx.signal })
  return parseTelegramEmbed(target, html)
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const channel = target.id.split('/')[0]
  const html = await fetchText(ctx.http, 'https://t.me/s/' + encodeURIComponent(channel), {
    ua: UA,
    referer: REFERER,
    signal: ctx.signal,
  })
  return parseTelegramEmbed(target, html)
}

export const telegramAdapter: PlatformAdapter = {
  id: 'telegram',
  parse(target, ctx) {
    if (privateTarget(target)) return Promise.reject(loginError())
    return parseWithFallback('telegram', [
      () => fromEmbed(target, ctx),
      () => fromHtml(target, ctx),
    ])
  },
}
