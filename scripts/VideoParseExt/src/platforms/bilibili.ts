import {
  DESKTOP_UA,
  type AdapterTarget,
  type JsonObject,
  arrayOf,
  durationFrom,
  expiresFromUrl,
  fetchJson,
  fetchText,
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
  videoQualityLabel,
} from './common'
import { errorOf } from '../core/types'
import type { PlatformAdapter, ParseContext, MediaInfo, MediaTrack } from '../core/types'

const UA = DESKTOP_UA
const REFERER = 'https://www.bilibili.com/'
const HEADERS = { Referer: REFERER, 'User-Agent': UA }

function contentId(view: JsonObject, target: AdapterTarget): string {
  if (/^(?:BV[0-9A-Za-z]{10}|AV\d+|cv\d+)$/i.test(target.id)) return target.id
  const bvid = stringOf(view.bvid)
  if (bvid) return bvid
  const avid = stringOf(view.aid)
  return avid ? (/^\d+$/.test(avid) ? 'AV' + avid : avid) : target.id
}

function pageFrom(target: AdapterTarget): number {
  try {
    const page = Number(new URL(target.url).searchParams.get('p') || 1)
    return Number.isInteger(page) && page > 0 ? page : 1
  } catch {
    return 1
  }
}

function selectedPage(view: JsonObject, target: AdapterTarget): JsonObject {
  const pages = arrayOf(view.pages).map(objectOf)
  return pages[pageFrom(target) - 1] || pages[0] || {}
}

function viewQuery(target: AdapterTarget, view: JsonObject): string {
  const bvid = stringOf(view.bvid)
  if (bvid) return 'bvid=' + encodeURIComponent(bvid)
  const avid = stringOf(view.aid).replace(/^av/i, '')
  return 'avid=' + encodeURIComponent(avid || target.id.replace(/^(?:BV|av)/i, ''))
}

/** fnval=16 只返回 DASH；另取旧版 durl 作为带音轨的合并流备用。 */
async function withMergedStream(
  ctx: ParseContext,
  target: AdapterTarget,
  view: JsonObject,
  play: JsonObject,
): Promise<JsonObject> {
  const data = objectOf(play.data || play)
  if (!Object.keys(objectOf(data.dash)).length || arrayOf(data.durl).length) return play
  const cid = stringOf(selectedPage(view, target).cid, view.cid)
  if (!cid) return play
  try {
    const merged = await fetchJson<JsonObject>(
      ctx.http,
      'https://api.bilibili.com/x/player/playurl?' + viewQuery(target, view) + '&cid=' + cid + '&qn=32&fnval=1',
      { ua: UA, referer: REFERER, signal: ctx.signal },
    )
    const mergedData = objectOf(merged.data)
    if (merged.code === 0 && arrayOf(mergedData.durl).length) data.durl = mergedData.durl
  } catch (error) {
    if (errorOf(error).code === 'canceled') throw error
    // 合并流是兼容备用；失败时仍保留已取得的 DASH 音视频。
  }
  return play
}

function parseBilibili(target: AdapterTarget, view: JsonObject, play: JsonObject): MediaInfo {
  const data = objectOf(play.data || play)
  if (data.code === -404 || data.code === 87007) throw new Error('视频不存在')
  if (data.code === -101 || data.code === -403) throw new Error('需要登录 Cookie')
  const page = selectedPage(view, target)
  const cid = stringOf(page.cid, view.cid)
  if (!cid) throw new Error('缺少 cid')

  const tracks: MediaTrack[] = []
  const videoGroup = makeGroup('video', 1, 1)
  const dash = objectOf(data.dash)
  const videos = arrayOf(dash.video).map(objectOf)
  const audio = arrayOf(dash.audio)
    .map(objectOf)
    .sort((a, b) => numberFrom(b.bandwidth, b.bitrate) - numberFrom(a.bandwidth, a.bitrate))
  const audioGroup = makeGroup('audio', 1, 1)

  videos.forEach((item, index) => {
    const url = urlFromList(item)
    if (!url) return
    const bitrate = numberFrom(item.bandwidth)
    tracks.push(
      makeTrack({
        id: 'bili-video-' + index,
        kind: 'video',
        url,
        group: videoGroup,
        quality: {
          label: videoQualityLabel(item.height, bitrate),
          width: numberFrom(item.width) || undefined,
          height: numberFrom(item.height) || undefined,
          bitrate: bitrate || undefined,
          codec: stringOf(item.codecs) || undefined,
        },
        headers: HEADERS,
        expiresAt: expiresFromUrl(url),
      }),
    )
  })

  audio.forEach((item, index) => {
    const url = urlFromList(item)
    if (!url) return
    const bitrate = numberFrom(item.bandwidth)
    tracks.push(
      makeTrack({
        id: 'bili-audio-' + index,
        kind: 'audio',
        url,
        group: audioGroup,
        quality: {
          label: bitrate ? Math.round(bitrate / 1000) + ' kbps' : '音频',
          bitrate: bitrate || undefined,
          codec: stringOf(item.codecs) || undefined,
        },
        headers: HEADERS,
        expiresAt: expiresFromUrl(url),
      }),
    )
  })

  const durl = arrayOf(data.durl).map(objectOf)
  durl.forEach((item, index) => {
    const url = urlFromList(item)
    if (!url) return
    tracks.push(
      makeTrack({
        id: 'bili-durl-' + index,
        kind: 'video',
        url,
        group: videoGroup,
        quality: {
          label: '合并流' + (index ? ' ' + (index + 1) : '（标清）'),
          width: numberFrom(item.width) || undefined,
          height: numberFrom(item.height) || undefined,
          bitrate: numberFrom(item.bandwidth) || undefined,
        },
        headers: HEADERS,
        expiresAt: expiresFromUrl(url),
      }),
    )
  })

  if (!tracks.length && data.durl) throw new Error('playurl 未返回媒体')
  const owner = objectOf(view.owner)
  const stat = objectOf(view.stat)
  const groups = [videoGroup]
  if (audio.length) groups.push(audioGroup)
  return makeMediaInfo('bilibili', target, {
    kind: 'video',
    id: contentId(view, target),
    title: stringOf(view.title, page.part),
    desc: stringOf(view.desc),
    author: stringOf(owner.name, owner.uname),
    avatar: mediaUrl(owner.face),
    cover: mediaUrl(view.pic),
    duration: durationFrom(view.duration),
    publishedAt: timestampFrom(view.pubdate),
    groups,
    tracks,
    stats: {
      play: numberFrom(stat.view),
      like: numberFrom(stat.like),
      comment: numberFrom(stat.reply),
      share: numberFrom(stat.share),
    },
    notice: audio.length ? 'DASH 音视频需分别下载；合并流仅作兼容备用。' : '',
  })
}

async function fromApi(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const id = target.id
  const query = /^BV/i.test(id) ? 'bvid=' + encodeURIComponent(id) : 'avid=' + encodeURIComponent(id.replace(/^av/i, ''))
  const viewPayload = await fetchJson<JsonObject>(ctx.http, 'https://api.bilibili.com/x/web-interface/view?' + query, {
    ua: UA,
    referer: REFERER,
    signal: ctx.signal,
  })
  const view = objectOf(viewPayload.data)
  if (viewPayload.code !== 0 || !Object.keys(view).length) throw new Error(stringOf(viewPayload.message) || 'B站信息接口失败')
  const page = selectedPage(view, target)
  const cid = stringOf(page.cid, view.cid)
  const playPayload = await fetchJson<JsonObject>(
    ctx.http,
    'https://api.bilibili.com/x/player/playurl?' + query + '&cid=' + cid + '&qn=80&fnval=16&fourk=1',
    { ua: UA, referer: REFERER, signal: ctx.signal },
  )
  return parseBilibili(target, view, await withMergedStream(ctx, target, view, playPayload))
}

async function fromHtml(target: AdapterTarget, ctx: ParseContext): Promise<MediaInfo> {
  const url = new URL(target.canonical)
  if (/^av\d+$/i.test(target.id)) url.pathname = '/video/' + target.id
  url.searchParams.set('p', String(pageFrom(target)))
  const html = await fetchText(ctx.http, url.href, { ua: UA, referer: REFERER, signal: ctx.signal })
  const initial = objectOf(inlineState(html, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=']))
  const view = objectOf(initial.videoData || initial.video || initial)
  const play = objectOf(inlineState(html, ['window.__playinfo__=', '__playinfo__=']))
  if (Object.keys(play).length) return parseBilibili(target, view, await withMergedStream(ctx, target, view, play))

  const video = /<video\b[^>]*>/i.exec(html)?.[0] || ''
  const direct = /(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(video)?.[1] || ''
  const meta = metaFields(html)
  if (!mediaUrl(direct)) throw new Error('HTML 未包含播放地址')
  return makeMediaInfo('bilibili', target, {
    kind: 'video',
    id: contentId(view, target),
    title: stringOf(view.title, meta.title),
    desc: stringOf(view.desc, meta.desc),
    author: stringOf(objectOf(view.owner).name),
    cover: mediaUrl(view.pic) || meta.cover,
    duration: durationFrom(view.duration),
    publishedAt: timestampFrom(view.pubdate),
    tracks: [makeTrack({ id: 'bili-html', kind: 'video', url: direct, headers: HEADERS })],
    notice: '页面直链可能为标清；高清晰度请允许登录 Cookie 后重试。',
  })
}

export const bilibiliAdapter: PlatformAdapter = {
  id: 'bilibili',
  parse(target, ctx) {
    return parseWithFallback('bilibili', /^cv\d+$/i.test(target.id)
      ? [() => fromHtml(target, ctx)]
      : [() => fromApi(target, ctx), () => fromHtml(target, ctx)])
  },
}
