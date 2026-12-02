import { describe, expect, test } from 'bun:test'
import {
  buildRemoteUrl,
  parseRemoteHeaders,
  parseRemotePayload,
  remoteParse,
  resolveRemoteTemplate,
  testRemote,
} from '../../scripts/VideoParseExt/src/core/remote'
import { ParseError } from '../../scripts/VideoParseExt/src/core/types'
import type { HttpClient, HttpOptions, HttpResult } from '../../scripts/VideoParseExt/src/core/http'

function response(text: string, status = 200, url = 'https://api.example.com/parse'): HttpResult {
  return { status, url, headers: {}, text, data: null }
}

function fakeHttp(handler: (options: HttpOptions) => HttpResult | Promise<HttpResult>): HttpClient {
  const request = async (options: HttpOptions) => handler(options)
  const text = async (url: string, options: Omit<HttpOptions, 'url'> = {}) => (await request({ ...options, url })).text
  return {
    defaults: { timeout: 15000, retry: 0, ua: 'fake' },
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

const TARGET = 'https://www.douyin.com/video/1234567890'

describe('buildRemoteUrl', () => {
  test('替换四个占位符并编码 urlEnc', () => {
    const built = buildRemoteUrl(
      'https://api.example.com/parse?url={urlEnc}&raw={url}&id={id}&platform={platform}',
      { url: TARGET, id: '1234567890', platform: 'douyin' },
    )
    const url = new URL(built)
    expect(url.searchParams.get('url')).toBe(TARGET)
    expect(url.searchParams.get('raw')).toBe(TARGET)
    expect(url.searchParams.get('id')).toBe('1234567890')
    expect(url.searchParams.get('platform')).toBe('douyin')
  })

  test('空模板与非法协议会被拒绝', () => {
    expect(() => buildRemoteUrl('', TARGET)).toThrow(ParseError)
    expect(() => buildRemoteUrl('file:///tmp/parse?url={urlEnc}', TARGET)).toThrow(ParseError)
  })

  test('命名空间变量与平台代号同时可用', () => {
    const built = buildRemoteUrl(
      'https://api.example.com/parse?u={page.urlEnc}&id={video.id}&vcode={video.code}&pid={platform.id}&code={platform.code}',
      { url: TARGET, id: '1234567890', platform: 'douyin', platformCode: 'dy' },
    )
    const url = new URL(built)
    expect(url.searchParams.get('u')).toBe(TARGET)
    expect(url.searchParams.get('id')).toBe('1234567890')
    expect(url.searchParams.get('vcode')).toBe('1234567890')
    expect(url.searchParams.get('pid')).toBe('douyin')
    expect(url.searchParams.get('code')).toBe('dy')
  })

  test('已删除的变量按未知变量报错', () => {
    expect(() => buildRemoteUrl('https://api.example.com/?x={platform.name}', TARGET)).toThrow('未知变量')
    expect(() => buildRemoteUrl('https://api.example.com/?x={platform.category}', TARGET)).toThrow('未知变量')
    expect(() => buildRemoteUrl('https://api.example.com/?x={video.idEnc}', TARGET)).toThrow('未知变量')
    expect(() => buildRemoteUrl('https://api.example.com/?x={video.idBase64}', TARGET)).toThrow('未知变量')
  })

  test('B 站 ID 保留 av 前缀、code 给 BV', () => {
    const bv = buildRemoteUrl('https://api.example.com/?id={video.id}&code={video.code}', {
      url: 'https://www.bilibili.com/video/BV1GJ411x7h7',
      id: 'BV1GJ411x7h7',
      platform: 'bilibili',
    })
    const bvUrl = new URL(bv)
    expect(bvUrl.searchParams.get('id')).toBe('av80433022')
    expect(bvUrl.searchParams.get('code')).toBe('BV1GJ411x7h7')

    const av = buildRemoteUrl('https://api.example.com/?id={video.id}&code={video.code}', {
      url: 'https://www.bilibili.com/video/av170001',
      id: 'AV170001',
      platform: 'bilibili',
    })
    const avUrl = new URL(av)
    expect(avUrl.searchParams.get('id')).toBe('av170001')
    expect(avUrl.searchParams.get('code')).toBe('BV17x411w7KC')
  })

  test('Telegram 与微博保留整串 ID，code 取拆出部分', () => {
    const telegram = new URL(buildRemoteUrl('https://api.example.com/?id={video.id}&code={video.code}', {
      url: 'https://t.me/example/42',
      id: 'example/42',
      platform: 'telegram',
    }))
    expect(telegram.searchParams.get('id')).toBe('example/42')
    expect(telegram.searchParams.get('code')).toBe('example')

    const weibo = new URL(buildRemoteUrl('https://api.example.com/?id={video.id}&code={video.code}', {
      url: 'https://weibo.com/tv/show/1034:123456',
      id: '1034:123456',
      platform: 'weibo',
    }))
    expect(weibo.searchParams.get('id')).toBe('1034:123456')
    expect(weibo.searchParams.get('code')).toBe('123456')
  })

  test('用户与合集单形态回落，B 站合集 ml 前缀例外', () => {
    const biliUser = resolveRemoteTemplate('https://api.example.com/?id={user.id}&code={user.code}', {
      url: 'https://space.bilibili.com/123456',
      platform: 'bilibili',
      userId: '123456',
    })
    expect(new URL(biliUser.url).searchParams.get('id')).toBe('123456')
    expect(new URL(biliUser.url).searchParams.get('code')).toBe('123456')

    const twitterUser = resolveRemoteTemplate('https://api.example.com/?id={user.id}&code={user.code}', {
      url: 'https://x.com/example',
      platform: 'twitter',
      userId: 'example',
    })
    expect(new URL(twitterUser.url).searchParams.get('id')).toBe('example')
    expect(new URL(twitterUser.url).searchParams.get('code')).toBe('example')

    const biliCollection = resolveRemoteTemplate('https://api.example.com/?id={collection.id}&code={collection.code}', {
      url: 'https://space.bilibili.com/123456/lists/ml789',
      platform: 'bilibili',
      collectionId: 'ml789',
    })
    expect(new URL(biliCollection.url).searchParams.get('id')).toBe('789')
    expect(new URL(biliCollection.url).searchParams.get('code')).toBe('ml789')
  })

  test('{platform} 不会误伤 {platform.code}', () => {
    const built = buildRemoteUrl(
      'https://api.example.com/?a={platform}&b={platform.code}',
      { url: TARGET, platform: 'douyin', platformCode: 'dy' },
    )
    const url = new URL(built)
    expect(url.searchParams.get('a')).toBe('douyin')
    expect(url.searchParams.get('b')).toBe('dy')
  })

  test('未知变量报错，已知但缺值替换为空串', () => {
    expect(() => buildRemoteUrl('https://api.example.com/?x={nope}', TARGET)).toThrow('未知变量')
    const resolved = resolveRemoteTemplate('https://api.example.com/?u={url}&x={user.id}', TARGET)
    expect(resolved.url).toBe('https://api.example.com/?u=' + TARGET + '&x=')
    expect(resolved.missing).toEqual(['user.id'])
    expect(resolved.unknown).toEqual([])
  })

  test('Base64 变量按 UTF-8 编码中文', () => {
    const resolved = resolveRemoteTemplate('https://api.example.com/?b={page.urlBase64}', {
      url: 'https://example.com/视频',
    })
    const raw = new URL(resolved.url).searchParams.get('b') || ''
    const bytes = Uint8Array.from(atob(raw), (char) => char.charCodeAt(0))
    expect(new TextDecoder().decode(bytes)).toBe('https://example.com/视频')
  })
})

describe('parseRemotePayload', () => {
  test('纯文本直链', () => {
    const parsed = parseRemotePayload('https://cdn.example.com/video.mp4')
    expect(parsed.tracks).toHaveLength(1)
    expect(parsed.tracks[0].url).toBe('https://cdn.example.com/video.mp4')
    expect(parsed.tracks[0].source).toBe('remote')
  })

  test('code/data 弱字段', () => {
    const parsed = parseRemotePayload({ code: 0, data: { url: 'https://cdn.example.com/a.mp4' } }, TARGET)
    expect(parsed.tracks[0].url).toBe('https://cdn.example.com/a.mp4')
  })

  test('result 强字段与元信息', () => {
    const parsed = parseRemotePayload({
      result: {
        video_url: 'https://cdn.example.com/b.mp4',
        title: '示例视频',
        desc: '描述',
        cover: '//cdn.example.com/cover.jpg',
        author: { nickname: '作者' },
      },
    })
    expect(parsed.tracks[0].url).toBe('https://cdn.example.com/b.mp4')
    expect(parsed.title).toBe('示例视频')
    expect(parsed.desc).toBe('描述')
    expect(parsed.cover).toBe('https://cdn.example.com/cover.jpg')
    expect(parsed.author).toBe('作者')
  })

  test('协议相对地址', () => {
    const parsed = parseRemotePayload({ data: { src: '//cdn.example.com/c.mp4' } }, TARGET)
    expect(parsed.tracks[0].url).toBe('https://cdn.example.com/c.mp4')
  })

  test('数组与 urls 强字段', () => {
    const parsed = parseRemotePayload([
      { urls: ['https://cdn.example.com/1080.mp4', 'https://cdn.example.com/720.mp4'] },
      { mp4: 'https://cdn.example.com/extra.mp4' },
    ])
    expect(parsed.tracks.map((track) => track.url)).toEqual([
      'https://cdn.example.com/extra.mp4',
      'https://cdn.example.com/1080.mp4',
      'https://cdn.example.com/720.mp4',
    ])
  })

  test('弱字段排除平台页面，非平台 URL 仍可使用', () => {
    expect(() => parseRemotePayload({ url: TARGET }, TARGET)).toThrow(ParseError)
    const parsed = parseRemotePayload({ url: 'https://media.example.net/watch/123' }, TARGET)
    expect(parsed.tracks[0].url).toBe('https://media.example.net/watch/123')
  })

  test('BFS 最多 8 层', () => {
    const direct = 'https://cdn.example.com/deep.mp4'
    let accepted: unknown = direct
    for (let index = 0; index < 8; index += 1) accepted = { data: accepted }
    expect(parseRemotePayload(accepted).tracks[0].url).toBe(direct)

    let rejected: unknown = direct
    for (let index = 0; index < 9; index += 1) rejected = { data: rejected }
    expect(() => parseRemotePayload(rejected)).toThrow(ParseError)
  })
})

describe('remoteParse/testRemote', () => {
  test('2xx 且有直链才成功，并只发送配置的隐私头', async () => {
    const calls: HttpOptions[] = []
    const http = fakeHttp(async (options) => {
      calls.push(options)
      return response(JSON.stringify({ result: { video_url: 'https://cdn.example.com/private.mp4' } }))
    })
    const info = await remoteParse(TARGET, {
      template: 'https://api.example.com/parse?url={urlEnc}',
      headers: '{"Authorization":"Bearer token"}',
      timeout: 9000,
      http,
    })
    expect(info.fetchedBy).toBe('remote')
    expect(info.tracks[0].url).toBe('https://cdn.example.com/private.mp4')
    expect(calls).toHaveLength(1)
    expect(calls[0].headers).toEqual({ Authorization: 'Bearer token' })
    expect(calls[0].anonymous).toBe(true)
    expect(calls[0].retry).toBe(0)
    expect(calls[0].timeout).toBe(9000)
    expect(calls[0].referer).toBeUndefined()
  })

  test('最终结果统一去水印、读取过期时间并重建分组', async () => {
    const expires = Math.floor(Date.now() / 1000) + 3600
    const http = fakeHttp(() => response(JSON.stringify({
      result: {
        video_url: `https://cdn.example.com/playwm/video.mp4?expires=${expires}`,
        title: '备用视频',
      },
    })))
    const info = await remoteParse(TARGET, { template: 'https://api.example.com/{urlEnc}', http })
    expect(info.fetchedBy).toBe('remote')
    expect(info.title).toBe('备用视频')
    expect(info.tracks).toHaveLength(1)
    expect(info.tracks[0].url).toBe(`https://cdn.example.com/play/video.mp4?expires=${expires}`)
    expect(info.tracks[0].watermark).toBe('none')
    expect(info.tracks[0].expiresAt).toBe(expires * 1000)
    expect(info.groups.map((group) => group.id)).toEqual(['remote-group'])
  })

  test('非 2xx 即使带直链也失败', async () => {
    const http = fakeHttp(() => response('https://cdn.example.com/video.mp4', 502))
    await expect(remoteParse(TARGET, { template: 'https://api.example.com/{urlEnc}', http })).rejects.toMatchObject({
      code: 'network',
      status: 502,
    })
  })

  test('2xx 没有直链也失败', async () => {
    const http = fakeHttp(() => response(JSON.stringify({ code: 0, data: { url: TARGET } })))
    await expect(remoteParse(TARGET, { template: 'https://api.example.com/{urlEnc}', http })).rejects.toMatchObject({
      code: 'notfound',
    })
  })

  test('测试接口返回状态、耗时、host、kind 和前 300 字', async () => {
    const raw = JSON.stringify({ video_url: 'https://cdn.example.com/test.mp4', title: 'x'.repeat(400) })
    const result = await testRemote(TARGET, {
      template: 'https://api.example.com/{urlEnc}',
      http: fakeHttp(() => response(raw)),
    })
    expect(result.ok).toBe(true)
    expect(result.status).toBe(200)
    expect(result.duration).toBeGreaterThanOrEqual(0)
    expect(result.host).toBe('cdn.example.com')
    expect(result.kind).toBe('video')
    expect(result.preview).toHaveLength(300)
  })

  test('请求头 JSON 必须为字符串对象', () => {
    expect(parseRemoteHeaders('{"X-Test":"yes"}')).toEqual({ 'X-Test': 'yes' })
    expect(() => parseRemoteHeaders('[]')).toThrow(ParseError)
    expect(() => parseRemoteHeaders('{"X-Test":1}')).toThrow(ParseError)
  })
})
