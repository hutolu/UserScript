import { describe, expect, test } from 'bun:test'
import { extractMedia, type ParseStage } from '../../scripts/VideoParseExt/src/core/extract'
import { resolveShortLink } from '../../scripts/VideoParseExt/src/core/shortlink'
import { ParseError, type MediaInfo, type PlatformAdapter, type PlatformId } from '../../scripts/VideoParseExt/src/core/types'
import type { HttpClient, HttpOptions, HttpResult } from '../../scripts/VideoParseExt/src/core/http'
import { bilibiliAdapter } from '../../scripts/VideoParseExt/src/platforms/bilibili'
import { douyinAdapter } from '../../scripts/VideoParseExt/src/platforms/douyin'
import { haokanAdapter } from '../../scripts/VideoParseExt/src/platforms/haokan'
import { kuaishouAdapter } from '../../scripts/VideoParseExt/src/platforms/kuaishou'
import { mgtvAdapter } from '../../scripts/VideoParseExt/src/platforms/mgtv'
import { pipixiaAdapter } from '../../scripts/VideoParseExt/src/platforms/pipixia'
import { telegramAdapter } from '../../scripts/VideoParseExt/src/platforms/telegram'
import { syndicationToken, twitterAdapter } from '../../scripts/VideoParseExt/src/platforms/twitter'
import { weiboAdapter } from '../../scripts/VideoParseExt/src/platforms/weibo'
import { weishiAdapter } from '../../scripts/VideoParseExt/src/platforms/weishi'
import { xiaohongshuAdapter } from '../../scripts/VideoParseExt/src/platforms/xiaohongshu'
import { zuiyouAdapter } from '../../scripts/VideoParseExt/src/platforms/zuiyou'

const BILIBILI = 'https://www.bilibili.com/video/BV1GJ411x7h7'
const TWITTER = 'https://x.com/example/status/1234567890'
const TENCENT = 'https://v.qq.com/x/cover/abcdefghijk.html'

function response(text: string, status = 200, url = 'https://api.example.com/parse'): HttpResult {
  return { status, url, headers: {}, text, data: null }
}

function fakeHttp(handler: (options: HttpOptions) => HttpResult | Promise<HttpResult>): HttpClient {
  const request = async (options: HttpOptions) => handler(options)
  const text = async (url: string, options: Omit<HttpOptions, 'url'> = {}) => (await request({ ...options, url })).text
  return {
    defaults: { timeout: 12000, retry: 0, ua: 'fake' },
    request,
    text,
    async json<T>(url: string, options: Omit<HttpOptions, 'url'> = {}): Promise<T> {
      return JSON.parse(await text(url, options)) as T
    },
    async binary(url, options = {}) {
      return request({ ...options, url, responseType: 'arraybuffer' })
    },
  }
}

function mediaInfo(platform: PlatformAdapter['id'] = 'bilibili', expiresAt?: number): MediaInfo {
  return {
    platform,
    platformName: platform === 'bilibili' ? '哔哩哔哩' : '推特 X',
    category: platform === 'bilibili' ? 'long' : 'social',
    kind: 'video',
    id: platform === 'bilibili' ? 'BV1GJ411x7h7' : '1234567890',
    title: '本地视频',
    author: '作者',
    avatar: '',
    cover: '',
    desc: '',
    duration: 10,
    publishedAt: 0,
    pageUrl: platform === 'bilibili' ? BILIBILI : TWITTER,
    canonicalUrl: platform === 'bilibili' ? BILIBILI : TWITTER,
    groups: [{ id: 'video-1', label: '视频', kind: 'video', index: 1 }],
    tracks: [{
      id: 'local-1',
      kind: 'video',
      url: 'https://cdn.example.com/local.mp4',
      quality: { label: '原画' },
      ...(expiresAt ? { expiresAt } : {}),
      watermark: 'none',
      source: 'local',
    }],
    stats: { play: 0, like: 0, comment: 0, share: 0 },
    notice: '',
    fetchedBy: 'local',
    fetchedAt: Date.now(),
  }
}

function adapter(parse: PlatformAdapter['parse'], id: PlatformAdapter['id'] = 'bilibili'): PlatformAdapter {
  return { id, parse }
}

const remote = {
  enabled: true,
  sources: [{ id: 'r1', name: '测试源', template: 'https://api.example.com/parse?url={urlEnc}' }],
}

function inlineHtml(marker: string, state: unknown): string {
  return `<script>window.${marker} = ${JSON.stringify(state)}</script>`
}

type DirectAdapterFixture = {
  platform: PlatformId
  label: string
  adapter: PlatformAdapter
  target: Parameters<PlatformAdapter['parse']>[0]
  apiUrls: string[]
  apiPayload: unknown | ((options: HttpOptions) => unknown)
  htmlUrl: string
  html: string
  apiMediaUrl: string
  htmlMediaUrl: string
  apiTitle: string
  htmlTitle: string
  expectedRequest?: Pick<HttpOptions, 'method' | 'body'>
}

const twitterId = '1234567890'
const directAdapterFixtures: DirectAdapterFixture[] = [
  {
    platform: 'bilibili',
    label: 'B站普通视频',
    adapter: bilibiliAdapter,
    target: { id: 'BV1GJ411x7h7', url: BILIBILI, canonical: BILIBILI },
    apiUrls: [
      'https://api.bilibili.com/x/web-interface/view?bvid=BV1GJ411x7h7',
      'https://api.bilibili.com/x/player/playurl?bvid=BV1GJ411x7h7&cid=1&qn=80&fnval=16&fourk=1',
    ],
    apiPayload: (options) => options.url.includes('/x/web-interface/view?')
      ? { code: 0, data: { bvid: 'BV1GJ411x7h7', aid: 170001, cid: 1, title: 'B站 API' } }
      : { code: 0, data: { durl: [{ url: 'https://cdn.example.com/bili-api.mp4' }] } },
    htmlUrl: BILIBILI + '?p=1',
    html: inlineHtml('__INITIAL_STATE__', {
      videoData: { bvid: 'BV1GJ411x7h7', aid: 170001, cid: 1, title: 'B站 HTML' },
    }) + inlineHtml('__playinfo__', { data: { durl: [{ url: 'https://cdn.example.com/bili-html.mp4' }] } }),
    apiMediaUrl: 'https://cdn.example.com/bili-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/bili-html.mp4',
    apiTitle: 'B站 API',
    htmlTitle: 'B站 HTML',
  },
  {
    platform: 'mgtv',
    label: '芒果TV',
    adapter: mgtvAdapter,
    target: { id: '123456', url: 'https://www.mgtv.com/b/123/123456.html', canonical: 'https://www.mgtv.com/b/123/123456.html' },
    apiUrls: ['https://pcweb.api.mgtv.com/player/video?video_id=123456'],
    apiPayload: { data: { info: { video_id: '123456', title: '芒果 API' }, stream: [{ url: 'https://cdn.example.com/mgtv-api.m3u8', definition: '高清' }] } },
    htmlUrl: 'https://www.mgtv.com/b/123/123456.html',
    html: inlineHtml('__INITIAL_STATE__', { data: { info: { video_id: '123456', title: '芒果 HTML' }, stream: [{ url: 'https://cdn.example.com/mgtv-html.m3u8', definition: '标清' }] } }),
    apiMediaUrl: 'https://cdn.example.com/mgtv-api.m3u8',
    htmlMediaUrl: 'https://cdn.example.com/mgtv-html.m3u8',
    apiTitle: '芒果 API',
    htmlTitle: '芒果 HTML',
  },
  {
    platform: 'douyin',
    label: '抖音',
    adapter: douyinAdapter,
    target: { id: '1234567890', url: 'https://www.douyin.com/video/1234567890', canonical: 'https://www.douyin.com/video/1234567890' },
    apiUrls: ['https://www.iesdouyin.com/web/api/v2/aweme/slidesinfo/?aweme_id=1234567890'],
    apiPayload: { aweme_list: [{ aweme_id: '1234567890', desc: '抖音 API', video: { play_addr: { url_list: ['https://cdn.example.com/douyin-api.mp4'] } } }] },
    htmlUrl: 'https://www.douyin.com/video/1234567890',
    html: inlineHtml('_ROUTER_DATA', { aweme_list: [{ aweme_id: '1234567890', desc: '抖音 HTML', video: { play_addr: { url_list: ['https://cdn.example.com/douyin-html.mp4'] } } }] }),
    apiMediaUrl: 'https://cdn.example.com/douyin-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/douyin-html.mp4',
    apiTitle: '抖音 API',
    htmlTitle: '抖音 HTML',
  },
  {
    platform: 'kuaishou',
    label: '快手',
    adapter: kuaishouAdapter,
    target: { id: '1234567890123', url: 'https://www.kuaishou.com/short-video/1234567890123', canonical: 'https://www.kuaishou.com/short-video/1234567890123' },
    apiUrls: ['https://api.kuaishou.com/rest/n/newfeed/item/detail?itemId=1234567890123'],
    apiPayload: { data: { photo: { photoId: '1234567890123', caption: '快手 API', playUrl: 'https://cdn.example.com/kuaishou-api.mp4' } } },
    htmlUrl: 'https://www.kuaishou.com/short-video/1234567890123',
    html: inlineHtml('INIT_STATE', { data: { photo: { photoId: '1234567890123', caption: '快手 HTML', playUrl: 'https://cdn.example.com/kuaishou-html.mp4' } } }),
    apiMediaUrl: 'https://cdn.example.com/kuaishou-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/kuaishou-html.mp4',
    apiTitle: '快手 API',
    htmlTitle: '快手 HTML',
  },
  {
    platform: 'weishi',
    label: '微视',
    adapter: weishiAdapter,
    target: { id: 'wanted', url: 'https://h5.weishi.qq.com/weishi/feed/wanted', canonical: 'https://h5.weishi.qq.com/weishi/feed/wanted' },
    apiUrls: ['https://h5.weishi.qq.com/web/app/pc-ws/WSH5GetPlayPage?feedid=wanted'],
    apiPayload: { data: { feed: { feedid: 'wanted', desc: '微视 API', video: { playUrl: 'https://cdn.example.com/weishi-api.mp4' } } } },
    htmlUrl: 'https://h5.weishi.qq.com/weishi/feed/wanted',
    html: inlineHtml('__INITIAL_STATE__', { data: { feed: { feedid: 'wanted', desc: '微视 HTML', video: { playUrl: 'https://cdn.example.com/weishi-html.mp4' } } } }),
    apiMediaUrl: 'https://cdn.example.com/weishi-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/weishi-html.mp4',
    apiTitle: '微视 API',
    htmlTitle: '微视 HTML',
  },
  {
    platform: 'haokan',
    label: '好看视频',
    adapter: haokanAdapter,
    target: { id: 'wanted', url: 'https://haokan.baidu.com/v?vid=wanted', canonical: 'https://haokan.baidu.com/v?vid=wanted' },
    apiUrls: ['https://haokan.baidu.com/v?_format=json&vid=wanted'],
    apiPayload: { data: { videoInfo: { vid: 'wanted', title: '好看 API', playUrl: 'https://cdn.example.com/haokan-api.mp4' } } },
    htmlUrl: 'https://haokan.baidu.com/v?vid=wanted',
    html: inlineHtml('__INITIAL_STATE__', { data: { videoInfo: { vid: 'wanted', title: '好看 HTML', playUrl: 'https://cdn.example.com/haokan-html.mp4' } } }),
    apiMediaUrl: 'https://cdn.example.com/haokan-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/haokan-html.mp4',
    apiTitle: '好看 API',
    htmlTitle: '好看 HTML',
  },
  {
    platform: 'xiaohongshu',
    label: '小红书',
    adapter: xiaohongshuAdapter,
    target: { id: '64f123456789abcd', url: 'https://www.xiaohongshu.com/explore/64f123456789abcd', canonical: 'https://www.xiaohongshu.com/explore/64f123456789abcd' },
    apiUrls: ['https://www.xiaohongshu.com/api/sns/web/v1/feed?note_id=64f123456789abcd'],
    apiPayload: { data: { note: { noteId: '64f123456789abcd', title: '小红书 API', video: { media: { stream: [{ videoUrl: 'https://cdn.example.com/xhs-api.mp4', codec: 'h265' }] } } } } },
    htmlUrl: 'https://www.xiaohongshu.com/explore/64f123456789abcd',
    html: inlineHtml('__INITIAL_STATE__', { data: { note: { noteId: '64f123456789abcd', title: '小红书 HTML', video: { media: { stream: [{ videoUrl: 'https://cdn.example.com/xhs-html.mp4', codec: 'h265' }] } } } } }),
    apiMediaUrl: 'https://cdn.example.com/xhs-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/xhs-html.mp4',
    apiTitle: '小红书 API',
    htmlTitle: '小红书 HTML',
  },
  {
    platform: 'weibo',
    label: '微博',
    adapter: weiboAdapter,
    target: { id: '1234567890', url: 'https://m.weibo.cn/detail/1234567890', canonical: 'https://m.weibo.cn/detail/1234567890' },
    apiUrls: ['https://m.weibo.cn/statuses/show?id=1234567890'],
    apiPayload: { data: { status: { idstr: '1234567890', text: '微博 API', page_info: { media_info: { mp4_hd_url: 'https://cdn.example.com/weibo-api.mp4' } } } } },
    htmlUrl: 'https://m.weibo.cn/detail/1234567890',
    html: inlineHtml('$render_data', { data: { status: { idstr: '1234567890', text: '微博 HTML', page_info: { media_info: { mp4_hd_url: 'https://cdn.example.com/weibo-html.mp4' } } } } }),
    apiMediaUrl: 'https://cdn.example.com/weibo-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/weibo-html.mp4',
    apiTitle: '微博 API',
    htmlTitle: '微博 HTML',
  },
  {
    platform: 'pipixia',
    label: '皮皮虾',
    adapter: pipixiaAdapter,
    target: { id: '1234567890', url: 'https://h5.pipix.com/ppx/item/1234567890', canonical: 'https://h5.pipix.com/ppx/item/1234567890' },
    apiUrls: ['https://api.pipix.com/bds/cell/cell_comment?cell_id=1234567890&count=20'],
    apiPayload: { data: { cell_comments: [{ comment_info: { cell_info: { cell_id: '1234567890', content: '皮皮虾 API', video: { play_url: 'https://cdn.example.com/pipixia-api.mp4' } } } }] } },
    htmlUrl: 'https://h5.pipix.com/ppx/item/1234567890',
    html: inlineHtml('__INITIAL_STATE__', { data: { cell_comments: [{ comment_info: { cell_info: { cell_id: '1234567890', content: '皮皮虾 HTML', video: { play_url: 'https://cdn.example.com/pipixia-html.mp4' } } } }] } }),
    apiMediaUrl: 'https://cdn.example.com/pipixia-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/pipixia-html.mp4',
    apiTitle: '皮皮虾 API',
    htmlTitle: '皮皮虾 HTML',
  },
  {
    platform: 'zuiyou',
    label: '最右',
    adapter: zuiyouAdapter,
    target: { id: '1234567890', url: 'https://www.izuiyou.com/detail/1234567890', canonical: 'https://www.izuiyou.com/detail/1234567890' },
    apiUrls: ['https://share.xiaochuankeji.cn/planck/share/post/detail_h5'],
    apiPayload: { data: { post: { post_id: '1234567890', content: '最右 API', video: { play_url: 'https://cdn.example.com/zuiyou-api.mp4' } } } },
    expectedRequest: { method: 'POST', body: JSON.stringify({ post_id: '1234567890' }) },
    htmlUrl: 'https://www.izuiyou.com/detail/1234567890',
    html: inlineHtml('__INITIAL_STATE__', { data: { post: { post_id: '1234567890', content: '最右 HTML', video: { play_url: 'https://cdn.example.com/zuiyou-html.mp4' } } } }),
    apiMediaUrl: 'https://cdn.example.com/zuiyou-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/zuiyou-html.mp4',
    apiTitle: '最右 API',
    htmlTitle: '最右 HTML',
  },
  {
    platform: 'twitter',
    label: '推特 X',
    adapter: twitterAdapter,
    target: { id: twitterId, url: 'https://x.com/i/status/' + twitterId, canonical: 'https://x.com/i/status/' + twitterId },
    apiUrls: ['https://cdn.syndication.twimg.com/tweet-result?id=' + twitterId + '&lang=en&token=' + syndicationToken(twitterId)],
    apiPayload: { tweet: { id_str: twitterId, full_text: '推特 API', mediaDetails: [{ type: 'video', video_info: { variants: [{ content_type: 'video/mp4', bitrate: 1000, url: 'https://cdn.example.com/twitter-api.mp4' }] } }] } },
    htmlUrl: 'https://x.com/i/status/' + twitterId,
    html: '<meta property="og:title" content="推特 HTML"><meta property="og:video" content="https://cdn.example.com/twitter-html.mp4">',
    apiMediaUrl: 'https://cdn.example.com/twitter-api.mp4',
    htmlMediaUrl: 'https://cdn.example.com/twitter-html.mp4',
    apiTitle: '推特 API',
    htmlTitle: '推特 HTML',
  },
]

function payloadOf(fixture: DirectAdapterFixture, options: HttpOptions): unknown {
  return typeof fixture.apiPayload === 'function'
    ? (fixture.apiPayload as (options: HttpOptions) => unknown)(options)
    : fixture.apiPayload
}

function telegramEmbedHtml(url: string): string {
  return `<div class="tgme_widget_message_wrap" data-post="durov/1234"><div class="tgme_widget_message_video_wrap"><video src="${url}"></video></div></div>`
}

describe('direct adapter API and HTML paths', () => {
  for (const fixture of directAdapterFixtures) {
    test(fixture.label + ' API 成功时直接返回媒体', async () => {
      const calls: HttpOptions[] = []
      const http = fakeHttp((options) => {
        calls.push(options)
        if (!fixture.apiUrls.includes(options.url)) throw new Error('API 成功后不应请求 HTML: ' + options.url)
        return response(JSON.stringify(payloadOf(fixture, options)), 200, options.url)
      })
      const info = await fixture.adapter.parse(fixture.target, { http })
      expect(info.platform).toBe(fixture.platform)
      expect(info.id).toBe(fixture.target.id)
      expect(info.title).toBe(fixture.apiTitle)
      expect(info.tracks.map((track) => track.url)).toContain(fixture.apiMediaUrl)
      expect(calls.map((call) => call.url)).toEqual(fixture.apiUrls)
      if (fixture.expectedRequest) {
        expect(calls[0].method).toBe(fixture.expectedRequest.method)
        expect(calls[0].body).toBe(fixture.expectedRequest.body)
      }
    })

    test(fixture.label + ' API 失败后 HTML 成功', async () => {
      const calls: HttpOptions[] = []
      const http = fakeHttp((options) => {
        calls.push(options)
        if (options.url === fixture.apiUrls[0]) return response('unavailable', 503, options.url)
        if (options.url === fixture.htmlUrl) return response(fixture.html, 200, options.url)
        throw new Error('未预期的请求: ' + options.url)
      })
      const info = await fixture.adapter.parse(fixture.target, { http })
      expect(info.platform).toBe(fixture.platform)
      expect(info.id).toBe(fixture.target.id)
      expect(info.title).toBe(fixture.htmlTitle)
      expect(info.tracks.map((track) => track.url)).toContain(fixture.htmlMediaUrl)
      expect(calls.map((call) => call.url)).toEqual([fixture.apiUrls[0], fixture.htmlUrl])
    })
  }

  test('Telegram 按计划使用 embed HTML，不调用 API', async () => {
    const calls: string[] = []
    const target = { id: 'durov/1234', url: 'https://t.me/durov/1234', canonical: 'https://t.me/durov/1234' }
    const http = fakeHttp((options) => {
      calls.push(options.url)
      if (options.url !== 'https://t.me/durov/1234?embed=1&mode=tme') throw new Error('Telegram 不应请求 API: ' + options.url)
      return response(telegramEmbedHtml('https://cdn.example.com/telegram-embed.mp4'), 200, options.url)
    })
    const info = await telegramAdapter.parse(target, { http })
    expect(calls).toEqual(['https://t.me/durov/1234?embed=1&mode=tme'])
    expect(info.tracks[0].url).toBe('https://cdn.example.com/telegram-embed.mp4')
    expect(info.tracks[0].headers?.Referer).toBe('https://t.me/')
  })

  test('Telegram embed 失败后按计划回退 /s/ HTML', async () => {
    const calls: string[] = []
    const target = { id: 'durov/1234', url: 'https://t.me/durov/1234', canonical: 'https://t.me/durov/1234' }
    const http = fakeHttp((options) => {
      calls.push(options.url)
      if (options.url === 'https://t.me/durov/1234?embed=1&mode=tme') return response('', 404, options.url)
      if (options.url === 'https://t.me/s/durov') return response(telegramEmbedHtml('https://cdn.example.com/telegram-stream.mp4'), 200, options.url)
      throw new Error('未预期的 Telegram 请求: ' + options.url)
    })
    const info = await telegramAdapter.parse(target, { http })
    expect(calls).toEqual(['https://t.me/durov/1234?embed=1&mode=tme', 'https://t.me/s/durov'])
    expect(info.tracks[0].url).toBe('https://cdn.example.com/telegram-stream.mp4')
    expect(info.tracks[0].headers?.Referer).toBe('https://t.me/')
  })
})

describe('extractMedia', () => {
  test('本地优先，成功时不请求备用接口', async () => {
    const stages: ParseStage[] = []
    let remoteCalls = 0
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => mediaInfo())],
      remote,
      http: fakeHttp((options) => {
        if (options.url.startsWith('https://api.example.com')) remoteCalls += 1
        return response('https://cdn.example.com/remote.mp4')
      }),
      onStage: (stage) => stages.push(stage),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.fetchedBy).toBe('local')
    expect(result.info?.tracks[0].url).toBe('https://cdn.example.com/local.mp4')
    expect(result.localError).toBeNull()
    expect(remoteCalls).toBe(0)
    expect(stages).toEqual(['link', 'resolve', 'fetch', 'parse', 'media', 'done'])
  })

  test('本地作品结果补充发布者、页面播放地址与合集信息', async () => {
    const pageHtml = `<script>window.__INITIAL_STATE__=${JSON.stringify({
      videoData: {
        bvid: 'BV1GJ411x7h7', title: '页面标题',
        author: { mid: 123456, name: '发布者', url: 'https://space.bilibili.com/123456' },
        play_url: 'https://cdn.example.com/page.m3u8',
        collection: {
          id: 'ml654321', name: '页面合集',
          url: 'https://space.bilibili.com/123456/lists/ml654321',
        },
      },
    })}</script>`
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => mediaInfo())],
      http: fakeHttp((options) => options.url === BILIBILI ? response(pageHtml) : response('')),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.user).toMatchObject({
      id: '123456', name: '发布者', url: 'https://space.bilibili.com/123456',
    })
    expect(result.info?.playerUrl).toBe('https://cdn.example.com/page.m3u8')
    expect(result.info?.collection).toMatchObject({
      id: 'ml654321', name: '页面合集',
      url: 'https://space.bilibili.com/123456/lists/ml654321',
    })
    expect(result.info?.tracks[0].url).toBe('https://cdn.example.com/local.mp4')
  })

  test('本地结果统一去水印、去重、过滤非法协议并按清晰度排序', async () => {
    const info = mediaInfo()
    const base = { kind: 'video' as const, watermark: 'maybe' as const, source: 'local' as const }
    info.tracks = [
      { ...base, id: 'wm', url: 'https://cdn.example.com/playwm/1080.mp4', quality: { label: '1080P' } },
      { ...base, id: 'clean', url: 'https://cdn.example.com/play/1080.mp4', quality: { label: '1080P' } },
      { ...base, id: 'origin', url: 'https://cdn.example.com/origin.mp4', quality: { label: '原画' } },
      { ...base, id: 'invalid', url: 'file:///tmp/video.mp4', quality: { label: '原画' } },
    ]
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => info)],
      http: fakeHttp(() => response('')),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.tracks.map((track) => track.id)).toEqual(['origin', 'wm'])
    expect(result.info?.tracks[1].url).toBe('https://cdn.example.com/play/1080.mp4')
    expect(result.info?.tracks[1].watermark).toBe('none')
    expect(result.info?.groups).toHaveLength(1)
  })

  test('页面补充失败不覆盖已获取的媒体结果', async () => {
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => mediaInfo())],
      http: fakeHttp(() => response('', 503, BILIBILI)),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.tracks[0].url).toBe('https://cdn.example.com/local.mp4')
    expect(result.localError).toBeNull()
  })

  test('本地失败才降级，远程成功保留本地错误', async () => {
    const stages: ParseStage[] = []
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { throw new ParseError('parse', '页面结构变化') })],
      remote,
      http: fakeHttp(() => response(JSON.stringify({ video_url: 'https://cdn.example.com/remote.mp4' }))),
      onStage: (stage) => stages.push(stage),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.fetchedBy).toBe('remote')
    expect(result.localError?.code).toBe('parse')
    expect(result.remoteError).toBeNull()
    expect(stages).toEqual(['link', 'resolve', 'fetch', 'parse', 'remote', 'media', 'done'])
  })

  test('双失败保留本地错误并追加备用接口失败提示', async () => {
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { throw new ParseError('parse', '页面结构变化', { hint: '原始提示' }) })],
      remote,
      http: fakeHttp(() => response('unavailable', 503)),
    })
    expect(result.ok).toBe(false)
    expect(result.error?.code).toBe('parse')
    expect(result.error?.message).toBe('页面结构变化')
    expect(result.error?.hint).toContain('原始提示')
    expect(result.error?.hint).toContain('解析源也失败')
    expect(result.localError?.code).toBe('parse')
    expect(result.remoteError?.status).toBe(503)
  })

  test('按顺序降级到下一个解析源，并记录每次尝试', async () => {
    const calls: string[] = []
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { throw new ParseError('parse', '页面结构变化') })],
      remote: {
        enabled: true,
        sources: [
          { id: 'a', name: 'A', template: 'https://api.example.com/a?url={urlEnc}' },
          { id: 'b', name: 'B', template: 'https://api.example.com/b?url={urlEnc}' },
        ],
      },
      http: fakeHttp((options) => {
        calls.push(options.url)
        if (options.url.includes('/a?')) return response('unavailable', 502)
        return response(JSON.stringify({ video_url: 'https://cdn.example.com/b.mp4' }))
      }),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.tracks[0].url).toBe('https://cdn.example.com/b.mp4')
    expect(calls.filter((url) => url.includes('/a?'))).toHaveLength(1)
    expect(calls.filter((url) => url.includes('/b?'))).toHaveLength(1)
    expect(result.remoteAttempts?.map((item) => [item.id, item.ok])).toEqual([['a', false], ['b', true]])
  })

  test('平台范围不匹配的解析源不参与降级', async () => {
    let calls = 0
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { throw new ParseError('parse', '页面结构变化') })],
      remote: {
        enabled: true,
        sources: [
          { id: 'a', name: '仅抖音', template: 'https://api.example.com/a?url={urlEnc}', platforms: ['douyin'] },
        ],
      },
      http: fakeHttp(() => {
        calls += 1
        return response('https://cdn.example.com/x.mp4')
      }),
    })
    expect(result.ok).toBe(false)
    expect(result.remoteError).toBeNull()
    expect(calls).toBe(0)
  })

  test('平台代号、内容 ID 与代号进入模板', async () => {
    const urls: string[] = []
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { throw new ParseError('parse', '页面结构变化') })],
      remote: {
        enabled: true,
        sources: [{
          id: 'a',
          name: 'A',
          template: 'https://api.example.com/p?code={platform.code}&id={video.id}&bvid={video.code}',
          codes: { bilibili: 'bili' },
        }],
      },
      http: fakeHttp((options) => {
        urls.push(options.url)
        return response('https://cdn.example.com/x.mp4')
      }),
    })
    expect(result.ok).toBe(true)
    expect(urls[0]).toContain('code=bili')
    expect(urls[0]).toContain('id=av80433022')
    expect(urls[0]).toContain('bvid=BV1GJ411x7h7')
  })

  test('canceled 不降级', async () => {
    let calls = 0
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { throw new ParseError('canceled', '已取消') })],
      remote,
      http: fakeHttp(() => {
        calls += 1
        return response('https://cdn.example.com/remote.mp4')
      }),
    })
    expect(result.ok).toBe(false)
    expect(result.error?.code).toBe('canceled')
    expect(result.retryable).toBe(false)
    expect(calls).toBe(0)
  })

  test('drm 不降级', async () => {
    let calls = 0
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { throw new ParseError('drm', '受版权保护') })],
      remote,
      http: fakeHttp(() => {
        calls += 1
        return response('https://cdn.example.com/remote.mp4')
      }),
    })
    expect(result.error?.code).toBe('drm')
    expect(calls).toBe(0)
  })

  test('预先取消时连适配器也不调用', async () => {
    let calls = 0
    const controller = new AbortController()
    controller.abort()
    const result = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => { calls += 1; return mediaInfo() })],
      signal: controller.signal,
    })
    expect(result.error?.code).toBe('canceled')
    expect(calls).toBe(0)
  })

  test('info-only 只读 og 信息，不调用适配器和远程接口', async () => {
    let adapterCalls = 0
    let remoteCalls = 0
    const stages: ParseStage[] = []
    const result = await extractMedia(TENCENT, {
      adapters: [adapter(async () => { adapterCalls += 1; return mediaInfo('tencent') }, 'tencent')],
      remote,
      http: fakeHttp((options) => {
        if (options.url.startsWith('https://api.example.com')) remoteCalls += 1
        return response('<meta property="og:title" content="腾讯视频"><meta property="og:image" content="https://img.example.com/cover.jpg">', 200, options.url)
      }),
      onStage: (stage) => stages.push(stage),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.title).toBe('腾讯视频')
    expect(result.info?.cover).toBe('https://img.example.com/cover.jpg')
    expect(result.info?.tracks).toEqual([])
    expect(result.info?.notice).toContain('版权')
    expect(adapterCalls).toBe(0)
    expect(remoteCalls).toBe(0)
    expect(stages).toEqual(['link', 'resolve', 'fetch', 'parse', 'media', 'done'])
  })

  for (const fixture of [
    { platform: 'iqiyi' as const, label: '爱奇艺', url: 'https://www.iqiyi.com/v_19rr123456.html', id: 'v_19rr123456' },
    { platform: 'youku' as const, label: '优酷', url: 'https://v.youku.com/v_show/id_XNjA123456789.html', id: 'XNjA123456789' },
  ]) {
    test(fixture.label + ' info-only 流水线只读页面信息', async () => {
      let adapterCalls = 0
      let remoteCalls = 0
      const calls: string[] = []
      const stages: ParseStage[] = []
      const result = await extractMedia(fixture.url, {
        adapters: [adapter(async () => {
          adapterCalls += 1
          throw new Error('info-only 不应调用作品适配器')
        }, fixture.platform)],
        remote,
        http: fakeHttp((options) => {
          calls.push(options.url)
          if (options.url.startsWith('https://api.example.com')) remoteCalls += 1
          return response(`<meta property="og:title" content="${fixture.label}作品"><meta property="og:description" content="作品简介"><meta property="og:image" content="https://img.example.com/${fixture.platform}.jpg"><video src="https://cdn.example.com/ignored.mp4"></video>`, 200, options.url)
        }),
        onStage: (stage) => stages.push(stage),
      })
      expect(result.ok).toBe(true)
      expect(result.info?.platform).toBe(fixture.platform)
      expect(result.info?.id).toBe(fixture.id)
      expect(result.info?.pageKind).toBe('work')
      expect(result.info?.title).toBe(fixture.label + '作品')
      expect(result.info?.desc).toBe('作品简介')
      expect(result.info?.cover).toBe('https://img.example.com/' + fixture.platform + '.jpg')
      expect(result.info?.tracks).toEqual([])
      expect(result.info?.notice).toContain('版权')
      expect(result.info?.fetchedBy).toBe('local')
      expect(result.localError).toBeNull()
      expect(result.remoteError).toBeNull()
      expect(adapterCalls).toBe(0)
      expect(remoteCalls).toBe(0)
      expect(calls).toEqual([fixture.url])
      expect(stages).toEqual(['link', 'resolve', 'fetch', 'parse', 'media', 'done'])
    })
  }

  test('用户主页只解析页面信息，不调用作品适配器或备用接口', async () => {
    let adapterCalls = 0
    let remoteCalls = 0
    const result = await extractMedia('https://space.bilibili.com/123456', {
      adapters: [adapter(async () => { adapterCalls += 1; return mediaInfo() })],
      remote,
      http: fakeHttp((options) => {
        if (options.url.startsWith('https://api.example.com')) remoteCalls += 1
        return response(`<script>window.__INITIAL_STATE__=${JSON.stringify({ userInfo: {
          uid: 123456, nickname: '测试作者', signature: '作者简介',
        } })}</script>`, 200, options.url)
      }),
    })
    expect(result.ok).toBe(true)
    expect(result.info?.pageKind).toBe('user')
    expect(result.info?.tracks).toEqual([])
    expect(result.info?.user?.id).toBe('123456')
    expect(adapterCalls).toBe(0)
    expect(remoteCalls).toBe(0)
  })

  test('合集页返回已加载作品，失败时不降级到单作品接口', async () => {
    const collectionHtml = `<script>window.__INITIAL_STATE__=${JSON.stringify({
      collection: { ml_id: 'ml123456', title: '测试合集', works: [{ bvid: 'BV1GJ411x7h7', title: '第一集' }] },
    })}</script>`
    const success = await extractMedia('https://space.bilibili.com/123456/lists/ml123456', {
      adapters: [],
      remote,
      http: fakeHttp(() => response(collectionHtml)),
    })
    expect(success.ok).toBe(true)
    expect(success.info?.collection?.id).toBe('ml123456')
    expect(success.info?.works).toHaveLength(1)

    let remoteCalls = 0
    const failure = await extractMedia('https://space.bilibili.com/123456/lists/ml123456', {
      adapters: [],
      remote,
      http: fakeHttp((options) => {
        if (options.url.startsWith('https://api.example.com')) remoteCalls += 1
        return response('', 503, options.url)
      }),
    })
    expect(failure.ok).toBe(false)
    expect(failure.error?.status).toBe(503)
    expect(remoteCalls).toBe(0)
  })

  test('海外平台网络失败映射 offline', async () => {
    const result = await extractMedia(TWITTER, {
      adapters: [adapter(async () => { throw new ParseError('network', '请求超时') }, 'twitter')],
      http: fakeHttp(() => response('')),
    })
    expect(result.ok).toBe(false)
    expect(result.error?.code).toBe('offline')
    expect(result.localError?.code).toBe('offline')
    expect(result.retryable).toBe(false)
  })

  test('过期结果标记 retryable，但不内部重试', async () => {
    let calls = 0
    const expired = adapter(async () => {
      calls += 1
      return mediaInfo('bilibili', Date.now() - 1000)
    })
    const first = await extractMedia(BILIBILI, {
      adapters: [expired],
      http: fakeHttp(() => response('')),
    })
    expect(first.ok).toBe(false)
    expect(first.error?.code).toBe('expired')
    expect(first.retryable).toBe(true)
    expect(calls).toBe(1)

    const second = await extractMedia(BILIBILI, {
      adapters: [adapter(async () => mediaInfo())],
      http: fakeHttp(() => response('')),
    })
    expect(second.ok).toBe(true)
  })
})

describe('resolveShortLink', () => {
  test('最多跟随 3 跳', async () => {
    const calls: string[] = []
    const http = fakeHttp((options) => {
      calls.push(options.url)
      const code = options.url.endsWith('/a') ? 'b' : options.url.endsWith('/b') ? 'c' : options.url.endsWith('/c') ? 'd' : 'e'
      return response('', 200, 'https://b23.tv/' + code)
    })
    const result = await resolveShortLink('https://b23.tv/a', { http })
    expect(result.hops).toBe(3)
    expect(result.url).toBe('https://b23.tv/d')
    expect(calls).toHaveLength(3)
  })

  test('以 finalUrl 判停，不读取 Location 头', async () => {
    let calls = 0
    const http = fakeHttp(() => {
      calls += 1
      return {
        status: 200,
        url: '',
        finalUrl: BILIBILI,
        headers: { location: 'https://b23.tv/ignored' },
        text: '',
        data: null,
      } as HttpResult & { finalUrl: string }
    })
    const result = await resolveShortLink('https://b23.tv/a', { http })
    expect(result.hops).toBe(1)
    expect(result.url).toBe(BILIBILI)
    expect(result.platform).toBe('bilibili')
    expect(calls).toBe(1)
  })
})

describe('platform adapter identity', () => {
  test('Bilibili preserves AV and BV input identities', async () => {
    for (const id of ['AV170001', 'BV1GJ411x7h7']) {
      const target = { id, url: `https://www.bilibili.com/video/${id}`, canonical: `https://www.bilibili.com/video/${id}` }
      const http = fakeHttp((options) => {
        if (options.url.includes('/x/web-interface/view')) {
          return response(JSON.stringify({ code: 0, data: { bvid: 'BV17x411w7KC', aid: 170001, cid: 1, title: '身份测试' } }))
        }
        return response(JSON.stringify({ code: 0, data: { durl: [{ url: 'https://cdn.example.com/bili.mp4' }] } }))
      })
      const info = await bilibiliAdapter.parse(target, { http })
      expect(info.id).toBe(id)
    }
  })

  test('B站 cv 文章保持 HTML-only，不请求普通视频 API', async () => {
    const target = { id: 'cv123456', url: 'https://www.bilibili.com/read/cv123456', canonical: 'https://www.bilibili.com/read/cv123456' }
    const calls: string[] = []
    const http = fakeHttp((options) => {
      calls.push(options.url)
      return response(`<script>window.__INITIAL_STATE__=${JSON.stringify({
        videoData: { bvid: 'BV1GJ411x7h7', aid: 170001, cid: 1, title: '专栏视频' },
      })}</script><script>window.__playinfo__=${JSON.stringify({
        data: { durl: [{ url: 'https://cdn.example.com/article.mp4' }] },
      })}</script>`, 200, options.url)
    })
    const info = await bilibiliAdapter.parse(target, { http })
    expect(info.id).toBe('cv123456')
    expect(info.tracks[0].url).toBe('https://cdn.example.com/article.mp4')
    expect(calls).toEqual(['https://www.bilibili.com/read/cv123456?p=1'])
  })

  test('Douyin rejects an unrelated aweme instead of taking the first item', async () => {
    const target = { id: '1234567890', url: 'https://www.douyin.com/video/1234567890', canonical: 'https://www.douyin.com/video/1234567890' }
    const http = fakeHttp((options) => options.url.includes('iesdouyin')
      ? response(JSON.stringify({ aweme_list: [{ aweme_id: '999', desc: 'wrong', video: { play_addr: { url_list: ['https://cdn.example.com/wrong.mp4'] } } }] }))
      : response('<html><body>no media</body></html>'))
    await expect(douyinAdapter.parse(target, { http })).rejects.toBeInstanceOf(ParseError)
  })

  test('Haokan rejects a different vid', async () => {
    const target = { id: 'wanted', url: 'https://haokan.baidu.com/v?vid=wanted', canonical: 'https://haokan.baidu.com/v?vid=wanted' }
    const http = fakeHttp((options) => options.url.includes('_format=json')
      ? response(JSON.stringify({ data: { videoInfo: { vid: 'other', title: 'wrong', playUrl: 'https://cdn.example.com/wrong.mp4' } } }))
      : response('<html><body>no media</body></html>'))
    await expect(haokanAdapter.parse(target, { http })).rejects.toBeInstanceOf(ParseError)
  })

  test('Weishi rejects a different feed', async () => {
    const target = { id: 'wanted', url: 'https://weishi.qq.com/f/w/feedid=wanted', canonical: 'https://weishi.qq.com/f/w/feedid=wanted' }
    const http = fakeHttp((options) => options.url.includes('WSH5GetPlayPage')
      ? response(JSON.stringify({ data: { feeds: [{ feedid: 'other', desc: 'wrong', video: { playUrl: 'https://cdn.example.com/wrong.mp4' } }] } }))
      : response('<html><body>no media</body></html>'))
    await expect(weishiAdapter.parse(target, { http })).rejects.toBeInstanceOf(ParseError)
  })

  test('Pipixia rejects a different comment cell', async () => {
    const target = { id: '1234567890', url: 'https://h5.pipix.com/item/1234567890', canonical: 'https://h5.pipix.com/item/1234567890' }
    const http = fakeHttp((options) => options.url.includes('cell_comment')
      ? response(JSON.stringify({ data: { cell_comments: [{ comment_info: { cell_info: { cell_id: '999', content: 'wrong', video: { play_url: 'https://cdn.example.com/wrong.mp4' } } } }] } }))
      : response('<html><body>no media</body></html>'))
    await expect(pipixiaAdapter.parse(target, { http })).rejects.toBeInstanceOf(ParseError)
  })
})
