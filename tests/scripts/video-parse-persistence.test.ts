import { beforeAll, beforeEach, describe, expect, mock, test } from 'bun:test'
import type { MediaTrack } from '../../scripts/VideoParseExt/src/core/types'
import type { HttpTransport } from '../../scripts/VideoParseExt/src/core/http'

const store = new Map<string, unknown>()
const copied: string[] = []
let transport: (options: Record<string, unknown>, handle: { abort?: () => void }) => Promise<Record<string, unknown>>

mock.module('@hutolu/core', () => ({
  readValue<T>(key: string, fallback: T): T {
    return (store.has(key) ? store.get(key) : fallback) as T
  },
  writeValue(key: string, value: unknown): void {
    store.set(key, value)
  },
  async copyText(value: string): Promise<void> {
    copied.push(value)
  },
  gmRequest: mock(() => {
    throw new Error('unexpected gmRequest')
  }),
}))

mock.module('virtual:htl-package', () => ({
  default: {
    settings: {
      enabled: {},
      quality: 'origin',
      preferNoWatermark: true,
      expandShort: true,
      timeout: 12000,
      retry: 1,
      remoteEnabled: false,
      remoteSources: [],
      downloadMode: 'blob',
      fileName: '{author}-{title}',
      channel: '',
      theme: 'auto',
    },
  },
}))

let prefs: typeof import('../../scripts/VideoParseExt/src/core/prefs')
let http: typeof import('../../scripts/VideoParseExt/src/core/http')
let download: typeof import('../../scripts/VideoParseExt/src/core/download')

function result(status = 200, text = '', extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { status, responseText: text, finalUrl: '', responseHeaders: '', ...extra }
}

function requestTransport(): HttpTransport {
  return (options, onHandle) => {
    const handle: { abort?: () => void } = {}
    const pending = new Promise<Record<string, unknown>>((resolve, reject) => {
      transport({
        ...options,
        onabort: () => reject(new Error('aborted')),
      }, handle).then(resolve, reject)
    })
    onHandle?.(handle)
    return pending
  }
}

function track(id: string, url = `https://cdn.example.com/${id}.mp4`): MediaTrack {
  return {
    id,
    kind: 'video',
    url,
    quality: { label: '原画' },
    watermark: 'none',
    source: 'local',
  }
}

beforeAll(async () => {
  prefs = await import('../../scripts/VideoParseExt/src/core/prefs')
  http = await import('../../scripts/VideoParseExt/src/core/http')
  download = await import('../../scripts/VideoParseExt/src/core/download')
})

beforeEach(() => {
  store.clear()
  copied.length = 0
  transport = async () => result()
})

describe('prefs', () => {
  test('默认值覆盖 15 个平台，保存与读取会清洗并同步主题', () => {
    const defaults = prefs.defaultPrefs()
    expect(Object.keys(defaults.enabled)).toHaveLength(15)
    expect(defaults.remoteSources).toEqual([])
    const dirty = {
      ...defaults,
      timeout: 999999,
      retry: -4,
      quality: 'invalid',
      theme: 'dark',
    }
    prefs.savePrefs(dirty as prefs.Prefs)
    const loaded = prefs.loadPrefs()
    expect(loaded.timeout).toBe(30000)
    expect(loaded.retry).toBe(0)
    expect(loaded.quality).toBe('origin')
    expect(loaded.theme).toBe('dark')
    expect(store.get(prefs.PREFS_KEY)).toEqual(loaded)
    expect(store.get(prefs.THEME_KEY)).toBe('dark')
  })

  test('旧版单接口字段迁移成一条解析源，且只迁移一次', () => {
    const migrated = prefs.sanitizePrefs({
      remoteTemplate: 'https://api.example.com/p?url={urlEnc}',
      remoteHeaders: '{"X":"y"}',
      remoteTimeout: 999999,
    })
    expect(migrated.remoteSources).toHaveLength(1)
    expect(migrated.remoteSources[0]).toMatchObject({
      name: '默认解析源',
      template: 'https://api.example.com/p?url={urlEnc}',
      headers: '{"X":"y"}',
      timeout: 30000,
      enabled: true,
      platforms: null,
    })
    const empty = prefs.sanitizePrefs({ remoteSources: [], remoteTemplate: 'https://legacy.example.com/' })
    expect(empty.remoteSources).toEqual([])
  })

  test('解析源清洗未知平台、重复 id 与空代号', () => {
    const list = prefs.sanitizeRemoteSources([
      {
        id: 'dup',
        name: 'A',
        template: 'https://a.example.com/',
        platforms: ['bilibili', 'nope'],
        codes: { bilibili: ' bili ', douyin: '  ', nope: 'x' },
        timeout: 1,
      },
      { id: 'dup', name: '', template: 'https://b.example.com/' },
      null,
    ])
    expect(list).toHaveLength(2)
    expect(list[0].platforms).toEqual(['bilibili'])
    expect(list[0].codes).toEqual({ bilibili: 'bili' })
    expect(list[0].timeout).toBe(3000)
    expect(list[1].id).not.toBe('dup')
    expect(list[1].name).toBe('解析源 2')
  })

  test('配置导入拒绝非对象并限制字符串长度', () => {
    expect(() => prefs.importPrefs('[]')).toThrow('配置文件格式不正确')
    expect(() => prefs.importPrefs('{')).toThrow('配置文件格式不正确')
    const imported = prefs.importPrefs(JSON.stringify({ channel: 'x'.repeat(100), fileName: 'y'.repeat(300) }))
    expect(imported.channel).toHaveLength(64)
    expect(imported.fileName).toHaveLength(200)
  })
})

describe('http', () => {
  test('传递匿名、Referer、超时与响应类型并解析响应头', async () => {
    let seen: Record<string, unknown> = {}
    transport = async (options) => {
      seen = options
      return result(200, 'ok', {
        finalUrl: 'https://cdn.example.com/final',
        responseHeaders: 'Content-Type: text/plain\r\nX-Test: yes',
      })
    }
    const client = http.createHttp({ timeout: 9000, retry: 0, ua: 'test-agent' }, requestTransport())
    const value = await client.request({
      url: 'https://api.example.com/data',
      referer: 'https://www.bilibili.com/',
      anonymous: true,
      responseType: 'text',
    })
    expect(value.url).toBe('https://cdn.example.com/final')
    expect(value.headers).toEqual({ 'content-type': 'text/plain', 'x-test': 'yes' })
    expect(seen.anonymous).toBe(true)
    expect(seen.timeout).toBe(9000)
    expect(seen.responseType).toBe('text')
    expect((seen.headers as Record<string, string>).Referer).toBe('https://www.bilibili.com/')
    expect((seen.headers as Record<string, string>)['User-Agent']).toBe('test-agent')
  })

  test('5xx 按次数重试，GET 文本在 TTL 内复用缓存', async () => {
    let calls = 0
    transport = async () => result(++calls < 3 ? 503 : 200, 'ready')
    const client = http.createHttp({ retry: 2 }, requestTransport())
    expect(await client.text('https://api.example.com/retry')).toBe('ready')
    expect(calls).toBe(3)

    calls = 0
    transport = async () => result(200, `cached-${++calls}`)
    const cached = http.createHttp({ retry: 0 }, requestTransport())
    expect(await cached.text('https://api.example.com/cache', { cacheTtl: 1000 })).toBe('cached-1')
    expect(await cached.text('https://api.example.com/cache', { cacheTtl: 1000 })).toBe('cached-1')
    expect(calls).toBe(1)
  })

  test('取消会中止句柄且不重试', async () => {
    let calls = 0
    transport = (_options, handle) => new Promise((_resolve, reject) => {
      calls += 1
      handle.abort = () => reject(new Error('aborted'))
    })
    const controller = new AbortController()
    const pending = http.createHttp({ retry: 3 }, requestTransport()).request({
      url: 'https://api.example.com/slow',
      signal: controller.signal,
    })
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'canceled' })
    expect(calls).toBe(1)
  })
})

describe('download', () => {
  test('HLS 与 DASH 播放列表不能直接下载', async () => {
    expect(download.isStreamPlaylist('https://cdn.example.com/live.m3u8')).toBe(true)
    expect(download.isStreamPlaylist('https://cdn.example.com/manifest.mpd')).toBe(true)
    expect(download.isStreamPlaylist('https://cdn.example.com/video?format=dash')).toBe(true)
    expect(download.isStreamPlaylist('https://cdn.example.com/video.mp4')).toBe(false)
    let calls = 0
    transport = async () => { calls += 1; return result() }
    await expect(download.fetchTrack(track('stream', 'https://cdn.example.com/live.mpd'))).rejects.toMatchObject({ code: 'unsupported' })
    expect(calls).toBe(0)
  })

  test('二进制下载保留类型、进度与自定义请求头', async () => {
    let seen: Record<string, unknown> = {}
    transport = async (options) => {
      seen = options
      options.onprogress?.({ loaded: 4, total: 4 })
      return result(200, '', {
        response: new Uint8Array([1, 2, 3, 4]).buffer,
        responseHeaders: 'Content-Type: video/mp4',
      })
    }
    const progress: Array<[number, number]> = []
    const blob = await download.fetchTrack({ ...track('binary'), headers: { Referer: 'https://example.com/' } }, {
      onProgress: (loaded, total) => progress.push([loaded, total]),
      transport: requestTransport(),
    })
    expect(blob.size).toBe(4)
    expect(blob.type).toBe('video/mp4')
    expect(progress[progress.length - 1]).toEqual([4, 4])
    expect((seen.headers as Record<string, string>).Referer).toBe('https://example.com/')
  })

  test('声明大小或进度超过 512MB 都会中止', async () => {
    transport = async () => result(200, '', {
      response: new ArrayBuffer(0),
      responseHeaders: `Content-Length: ${download.MAX_DOWNLOAD_BYTES + 1}`,
    })
    await expect(download.fetchTrack(track('large'), { transport: requestTransport() })).rejects.toThrow('512MB')

    transport = async (options) => {
      options.onprogress?.({ loaded: download.MAX_DOWNLOAD_BYTES + 1, total: download.MAX_DOWNLOAD_BYTES + 1 })
      await Promise.resolve()
      options.onabort?.()
      return result(200, '', { response: new ArrayBuffer(0) })
    }
    await expect(download.fetchTrack(track('overflow'), { transport: requestTransport() })).rejects.toThrow('512MB')
  })

  test('过期直链在请求前被拒绝，复制仍可使用', async () => {
    let calls = 0
    transport = async () => { calls += 1; return result() }
    await expect(download.downloadTrack({ ...track('expired'), expiresAt: Date.now() - 1 })).rejects.toMatchObject({ code: 'expired' })
    expect(calls).toBe(0)
    await download.copyLink(track('copy'))
    expect(copied).toEqual(['https://cdn.example.com/copy.mp4'])
  })
})
