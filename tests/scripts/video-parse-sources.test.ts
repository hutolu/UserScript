import { describe, expect, test } from 'bun:test'
import { platformOf } from '../../scripts/VideoParseExt/src/core/registry'
import { runRemoteSources, usableRemoteSources } from '../../scripts/VideoParseExt/src/core/remote'
import type { HttpClient, HttpOptions, HttpResult } from '../../scripts/VideoParseExt/src/core/http'

const PAGE = 'https://www.bilibili.com/video/BV1GJ411x7h7'
const hit = platformOf(PAGE)!

function response(text: string, status = 200): HttpResult {
  return { status, url: 'https://api.example.com/parse', headers: {}, text, data: null }
}

function fakeHttp(handler: (options: HttpOptions) => HttpResult): HttpClient {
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

describe('usableRemoteSources', () => {
  test('过滤停用、空模板与平台范围不匹配的源', () => {
    const list = usableRemoteSources(hit, [
      { id: 'ok', name: '可用', template: 'https://a.example.com/' },
      { id: 'off', name: '停用', template: 'https://b.example.com/', enabled: false },
      { id: 'empty', name: '空模板', template: '  ' },
      { id: 'other', name: '仅抖音', template: 'https://c.example.com/', platforms: ['douyin'] },
      { id: 'same', name: '同平台', template: 'https://d.example.com/', platforms: ['bilibili'] },
    ])
    expect(list.map((item) => item.id)).toEqual(['ok', 'same'])
  })
})

describe('runRemoteSources', () => {
  test('按顺序降级并记录每次尝试', async () => {
    const calls: string[] = []
    const result = await runRemoteSources(hit, {
      sources: [
        { id: 'a', name: 'A', template: 'https://api.example.com/a?u={page.urlEnc}' },
        { id: 'b', name: 'B', template: 'https://api.example.com/b?u={page.urlEnc}' },
      ],
      http: fakeHttp((options) => {
        calls.push(options.url)
        if (options.url.includes('/a?')) return response('unavailable', 502)
        return response(JSON.stringify({ video_url: 'https://cdn.example.com/b.mp4' }))
      }),
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.info.tracks[0].url).toBe('https://cdn.example.com/b.mp4')
    expect(result.attempts.map((item) => [item.id, item.ok])).toEqual([['a', false], ['b', true]])
    expect(calls).toHaveLength(2)
  })

  test('全失败返回聚合错误与全部尝试记录', async () => {
    const result = await runRemoteSources(hit, {
      sources: [
        { id: 'a', name: 'A', template: 'https://api.example.com/a?u={page.urlEnc}' },
        { id: 'b', name: 'B', template: 'https://api.example.com/b?u={page.urlEnc}' },
      ],
      http: fakeHttp(() => response('unavailable', 503)),
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.message).toContain('全部 2 个解析源失败')
      expect(result.error.hint).toContain('A：')
      expect(result.error.hint).toContain('B：')
    }
    expect(result.attempts).toHaveLength(2)
  })

  test('没有可用源时不发请求', async () => {
    let calls = 0
    const result = await runRemoteSources(hit, {
      sources: [{ id: 'off', name: '停用', template: 'https://a.example.com/', enabled: false }],
      http: fakeHttp(() => {
        calls += 1
        return response('https://cdn.example.com/x.mp4')
      }),
    })
    expect(result.ok).toBe(false)
    expect(calls).toBe(0)
  })
})
