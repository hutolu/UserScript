import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'
import { ERROR_TEXT, ParseError } from '../../scripts/VideoParseExt/src/core/types'
import type { DownloadTrackOptions } from '../../scripts/VideoParseExt/src/core/download'
import type { ExtractInput, ExtractOptions, ExtractResult } from '../../scripts/VideoParseExt/src/core/extract'
import type { HttpClient } from '../../scripts/VideoParseExt/src/core/http'
import type { LinkHit } from '../../scripts/VideoParseExt/src/core/link'
import type { Prefs } from '../../scripts/VideoParseExt/src/core/prefs'
import type { PlatformHit } from '../../scripts/VideoParseExt/src/core/registry'
import type { ParseVariables } from '../../scripts/VideoParseExt/src/core/target'
import type { MediaInfo, MediaTrack, PlatformId, TrackGroup } from '../../scripts/VideoParseExt/src/core/types'

const PAGE_URL = 'https://www.bilibili.com/video/BV1GJ411x7h7'
const OLD_URL = 'https://www.bilibili.com/video/BV1GJ411x7h8'
const NEW_URL = 'https://www.bilibili.com/video/BV1GJ411x7h9'
const GROUP: TrackGroup = { id: 'video', label: '视频', kind: 'video', index: 1 }
const PLATFORM_IDS: PlatformId[] = [
  'bilibili', 'mgtv', 'tencent', 'iqiyi', 'youku', 'douyin', 'kuaishou', 'weishi',
  'haokan', 'xiaohongshu', 'weibo', 'pipixia', 'zuiyou', 'twitter', 'telegram',
]

type StateModule = typeof import('../../scripts/VideoParseExt/src/state')

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function track(id: string, url: string, expiresAt?: number): MediaTrack {
  return {
    id,
    kind: 'video',
    url,
    group: GROUP,
    quality: { label: '原画' },
    ...(expiresAt ? { expiresAt } : {}),
    watermark: 'none',
    source: 'local',
  }
}

function mediaInfo(id: string, pageUrl = PAGE_URL, tracks = [track(id, `https://cdn.example.com/${id}.mp4`)]): MediaInfo {
  return {
    platform: 'bilibili',
    platformName: '哔哩哔哩',
    category: 'long',
    kind: 'video',
    id,
    title: `视频 ${id}`,
    author: '作者',
    avatar: '',
    cover: '',
    desc: '',
    duration: 10,
    publishedAt: 0,
    pageUrl,
    canonicalUrl: pageUrl,
    pageKind: 'work',
    groups: [GROUP],
    tracks,
    stats: { play: 0, like: 0, comment: 0, share: 0 },
    notice: '',
    fetchedBy: 'local',
    fetchedAt: 1,
  }
}

function prefsFixture(): Prefs {
  return {
    enabled: Object.fromEntries(PLATFORM_IDS.map((id) => [id, true])) as Prefs['enabled'],
    quality: 'origin',
    preferNoWatermark: true,
    expandShort: true,
    timeout: 12000,
    retry: 0,
    remoteEnabled: false,
    remoteSources: [],
    downloadMode: 'blob',
    fileName: '{author}-{title}',
    channel: '',
    theme: 'auto',
  }
}

function extractResult(info: MediaInfo | null, error: ParseError | null = null, retryable = false): ExtractResult {
  return {
    ok: !!info,
    info,
    error,
    localError: error,
    remoteError: null,
    stage: info ? 'done' : 'error',
    retryable,
  }
}

function streamPlaylist(value: MediaTrack | string): boolean {
  const raw = typeof value === 'string' ? value : value.url
  try {
    const url = new URL(raw)
    return /\.(?:m3u8|mpd)$/i.test(url.pathname)
      || /^(?:m3u8|applempegurl|mpd|dash)$/i.test(url.searchParams.get('format') || '')
  } catch {
    return /\.(?:m3u8|mpd)(?:[?#]|$)/i.test(raw)
  }
}

const beginProgress = mock((_options: unknown) => {})
const endProgress = mock(() => {})
const updateProgress = mock((_value: number) => {})
const showToast = mock((_message: string, _kind?: string) => {})
const copyText = mock(async (_value: string) => {})
const gmRequest = mock(async (_options: unknown) => ({ responseText: '' }))
const compareVersion = mock(() => 0)

const extractMedia = mock(async (_input: ExtractInput, _options: ExtractOptions): Promise<ExtractResult> => (
  extractResult(mediaInfo('default'))
))
const httpClient = {} as HttpClient
const createHttp = mock((_options: unknown) => httpClient)
const downloadTrack = mock(async (_track: MediaTrack, _options: DownloadTrackOptions) => {})
const copyLink = mock(async (_track: MediaTrack | string) => {})
const isStreamPlaylist = mock(streamPlaylist)
const openExternal = mock((_url: string) => {})

const loadPrefs = mock(() => prefsFixture())
const savePrefs = mock((_prefs: Prefs) => {})
const defaultPrefs = mock(() => prefsFixture())
const exportPrefs = mock(() => '{}')
const importPrefs = mock((_json: string) => prefsFixture())

const platformOf = mock((raw: string): PlatformHit | null => {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return {
      platform: {
        id: 'bilibili', name: '哔哩哔哩', category: 'long', mode: 'direct', hosts: [], shortHosts: [],
        rating: 'high', risk: '', match: () => null,
      },
      id: url.pathname.split('/').filter(Boolean).pop() || 'fixture',
      canonical: url.href,
      pageUrl: url.href,
      pageKind: 'work',
      short: false,
    }
  } catch {
    return null
  }
})
const firstLink = mock((raw: string): LinkHit | null => {
  const text = String(raw || '').trim()
  if (!text) return null
  const url = /https?:\/\/[^\s]+/i.exec(text)?.[0] || text
  return { raw: url, url, supported: true, platform: 'bilibili' }
})
const selectCurrentPageInfo = mock((current: MediaInfo | null) => current)
const pickBest = mock((tracks: MediaTrack[]) => tracks[0] || null)
const createParseVariables = mock(() => ({}) as ParseVariables)
const directMediaInfo = mock((_raw: string, _context: unknown) => null)
const expandParseTemplate = mock((raw: string) => raw)
const readPlaybackUrl = mock(() => '')

// Bun module mocks are process-global and mock restore does not undo them. Load a
// fresh in-memory copy of state.ts whose imports point at unique virtual boundaries;
// other test files therefore keep their own module graph and mocks.
const stateFile = new URL('../../scripts/VideoParseExt/src/state.ts', import.meta.url)
const packageFile = new URL('./package.ts', stateFile)
const transpiler = new Bun.Transpiler({ loader: 'ts', target: 'bun' })
const virtualPackageBoundary = 'video-parse-state:virtual-package'

function rewriteImports(code: string, resolve: (specifier: string) => string): string {
  return code.replace(
    /(\bfrom\s*|\bimport\s*)(["'])([^"']+)\2/g,
    (_match, prefix: string, quote: string, specifier: string) => (
      `${prefix}${quote}${resolve(specifier)}${quote}`
    ),
  )
}

const packageCode = rewriteImports(
  transpiler.transformSync(await Bun.file(packageFile).text()),
  (specifier) => (specifier === 'virtual:htl-package' ? virtualPackageBoundary : specifier),
)
const packageModule = URL.createObjectURL(new Blob([packageCode], { type: 'text/javascript' }))
const stateDependencies: Record<string, string> = {
  '@hutolu/core': 'video-parse-state:common',
  './platforms': 'video-parse-state:platforms',
  './package': packageModule,
  './core/extract': 'video-parse-state:extract',
  './core/http': 'video-parse-state:http',
  './core/download': 'video-parse-state:download',
  './core/prefs': 'video-parse-state:prefs',
  './core/registry': 'video-parse-state:registry',
  './core/link': 'video-parse-state:link',
  './core/media': 'video-parse-state:media',
  './core/target': 'video-parse-state:target',
  './core/types': import.meta.resolve('../../scripts/VideoParseExt/src/core/types.ts'),
  vue: import.meta.resolve('vue'),
}
const stateCode = rewriteImports(
  transpiler.transformSync(await Bun.file(stateFile).text()),
  (specifier) => stateDependencies[specifier] || (
    specifier.startsWith('.') ? new URL(specifier, stateFile).href : import.meta.resolve(specifier)
  ),
)

mock.module(virtualPackageBoundary, () => ({ default: { settings: {} } }))
mock.module(stateDependencies['@hutolu/core'], () => ({
  META: { version: '0.0.0', updateUrl: '', channels: {} },
  beginProgress,
  compareVersion,
  copyText,
  endProgress,
  gmRequest,
  showToast,
  updateProgress,
}))
mock.module(stateDependencies['./platforms'], () => ({ ADAPTERS: [] }))
mock.module(stateDependencies['./core/extract'], () => ({ extractMedia }))
mock.module(stateDependencies['./core/http'], () => ({ createHttp }))
mock.module(stateDependencies['./core/download'], () => ({
  downloadTrack,
  copyLink,
  isStreamPlaylist,
  openExternal,
}))
mock.module(stateDependencies['./core/prefs'], () => ({
  defaultPrefs,
  exportPrefs,
  importPrefs,
  loadPrefs,
  savePrefs,
}))
mock.module(stateDependencies['./core/registry'], () => ({ platformOf }))
mock.module(stateDependencies['./core/link'], () => ({ firstLink, selectCurrentPageInfo }))
mock.module(stateDependencies['./core/media'], () => ({ pickBest }))
mock.module(stateDependencies['./core/target'], () => ({
  createParseVariables,
  directMediaInfo,
  expandParseTemplate,
  readPlaybackUrl,
}))

// Vue must load before the minimal document stub exists; runtime-dom probes createElement at import time.
await import('vue')

const locationDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'location')
const documentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document')
const fakeLocation = { href: PAGE_URL }
Object.defineProperty(globalThis, 'location', { configurable: true, value: fakeLocation })
Object.defineProperty(globalThis, 'document', { configurable: true, value: { title: '测试页面' } })

let state: StateModule

async function freshState(): Promise<StateModule> {
  const url = URL.createObjectURL(new Blob([stateCode], { type: 'text/javascript' }))
  try {
    return await import(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

beforeEach(async () => {
  fakeLocation.href = PAGE_URL
  for (const fn of [
    beginProgress, endProgress, updateProgress, showToast, copyText, gmRequest, compareVersion,
    extractMedia, createHttp, downloadTrack, copyLink, isStreamPlaylist, openExternal,
    loadPrefs, savePrefs, defaultPrefs, exportPrefs, importPrefs,
  ]) fn.mockReset()

  extractMedia.mockImplementation(async () => extractResult(mediaInfo('default')))
  createHttp.mockImplementation(() => httpClient)
  downloadTrack.mockImplementation(async () => {})
  copyLink.mockImplementation(async () => {})
  isStreamPlaylist.mockImplementation(streamPlaylist)
  loadPrefs.mockImplementation(() => prefsFixture())
  defaultPrefs.mockImplementation(() => prefsFixture())
  importPrefs.mockImplementation(() => prefsFixture())
  state = await freshState()
})

afterAll(() => {
  if (locationDescriptor) Object.defineProperty(globalThis, 'location', locationDescriptor)
  else Reflect.deleteProperty(globalThis, 'location')
  if (documentDescriptor) Object.defineProperty(globalThis, 'document', documentDescriptor)
  else Reflect.deleteProperty(globalThis, 'document')
})

describe('VideoParseExt state', () => {
  test('runParse 推进阶段，成功后保存结果', async () => {
    const pending = deferred<ExtractResult>()
    let options: ExtractOptions | undefined
    extractMedia.mockImplementation((_input: ExtractInput, context: ExtractOptions) => {
      options = context
      return pending.promise
    })
    const info = mediaInfo('success')

    const running = state.runParse(PAGE_URL)
    expect(state.phase.value).toBe('running')
    expect(state.stage.value).toBe('link')
    expect(state.result.value).toBeNull()
    expect(beginProgress).toHaveBeenCalledTimes(1)

    for (const next of ['resolve', 'fetch', 'parse', 'media', 'done'] as const) {
      options?.onStage?.(next)
      expect(state.stage.value).toBe(next)
      expect(state.phase.value).toBe('running')
    }

    pending.resolve(extractResult(info))
    await running

    expect(state.phase.value).toBe('done')
    expect(state.stage.value).toBe('done')
    expect(state.result.value).toEqual(info)
    expect(extractMedia).toHaveBeenCalledTimes(1)
    expect(updateProgress).toHaveBeenLastCalledWith(5)
    expect(endProgress).toHaveBeenCalledTimes(1)
  })

  test('取消回到 idle，迟到的结果不落状态', async () => {
    const pending = deferred<ExtractResult>()
    let options: ExtractOptions | undefined
    extractMedia.mockImplementation((_input: ExtractInput, context: ExtractOptions) => {
      options = context
      return pending.promise
    })

    const running = state.runParse(PAGE_URL)
    expect(state.phase.value).toBe('running')
    state.cancelParse()

    expect(state.phase.value).toBe('idle')
    expect(state.stage.value).toBe('idle')
    expect(state.failure.value).toBeNull()
    expect(state.result.value).toBeNull()
    expect(state.parseDuration.value).toBe(0)
    expect(options?.signal?.aborted).toBe(true)
    expect(endProgress).toHaveBeenCalledTimes(1)

    options?.onStage?.('parse')
    pending.resolve(extractResult(mediaInfo('late')))
    await running

    expect(state.phase.value).toBe('idle')
    expect(state.stage.value).toBe('idle')
    expect(state.result.value).toBeNull()
    expect(endProgress).toHaveBeenCalledTimes(1)
  })

  for (const completion of ['success', 'failure'] as const) {
    test(`旧请求的${completion === 'success' ? '成功' : '失败'}不能覆盖新请求`, async () => {
      const oldPending = deferred<ExtractResult>()
      const newPending = deferred<ExtractResult>()
      extractMedia
        .mockImplementationOnce(() => oldPending.promise)
        .mockImplementationOnce(() => newPending.promise)
      const oldInfo = mediaInfo('old', OLD_URL)
      const newInfo = mediaInfo('new', NEW_URL)

      const oldRun = state.runParse(OLD_URL)
      const newRun = state.runParse(NEW_URL)
      const oldOptions = extractMedia.mock.calls[0][1]
      expect(oldOptions.signal?.aborted).toBe(true)

      newPending.resolve(extractResult(newInfo))
      await newRun
      expect(state.result.value).toEqual(newInfo)

      oldOptions.onStage?.('parse')
      if (completion === 'success') oldPending.resolve(extractResult(oldInfo))
      else oldPending.reject(new ParseError('login', '旧请求失败'))
      await oldRun

      expect(state.phase.value).toBe('done')
      expect(state.stage.value).toBe('done')
      expect(state.result.value).toEqual(newInfo)
      expect(state.failure.value).toBeNull()
    })
  }

  test('retryable 失败自动重解析一次并接受新结果', async () => {
    const fresh = mediaInfo('fresh')
    extractMedia
      .mockImplementationOnce(async (_input: ExtractInput, options: ExtractOptions) => {
        options.onStage?.('media')
        return extractResult(null, new ParseError('expired', '直链已过期'), true)
      })
      .mockImplementationOnce(async (_input: ExtractInput, options: ExtractOptions) => {
        options.onStage?.('done')
        return extractResult(fresh)
      })

    await state.runParse(PAGE_URL)

    expect(extractMedia).toHaveBeenCalledTimes(2)
    expect(createHttp).toHaveBeenCalledTimes(1)
    expect(state.phase.value).toBe('done')
    expect(state.stage.value).toBe('done')
    expect(state.result.value).toEqual(fresh)
  })

  test('第二次仍 retryable 时停止重试并落错误', async () => {
    extractMedia.mockImplementation(async (_input: ExtractInput, options: ExtractOptions) => {
      options.onStage?.('error')
      return extractResult(null, new ParseError('expired', '直链仍已过期'), true)
    })

    await state.runParse(PAGE_URL)

    expect(extractMedia).toHaveBeenCalledTimes(2)
    expect(state.phase.value).toBe('error')
    expect(state.stage.value).toBe('error')
    expect(state.failureStage.value).toBe('parse')
    expect(state.failure.value?.code).toBe('expired')
    expect(state.result.value).toBeNull()
  })

  for (const code of ['notfound', 'login'] as const) {
    test(`${code} 错误映射为对应失败状态`, async () => {
      extractMedia.mockImplementation(async (_input: ExtractInput, options: ExtractOptions) => {
        options.onStage?.('fetch')
        return extractResult(null, new ParseError(code, '原始错误', { hint: '处理建议' }))
      })

      await state.runParse(PAGE_URL)

      expect(state.phase.value).toBe('error')
      expect(state.stage.value).toBe('error')
      expect(state.failureStage.value).toBe('fetch')
      expect(state.failureUrl.value).toBe(PAGE_URL)
      expect(state.failure.value).toEqual({
        code,
        title: ERROR_TEXT[code].title,
        action: ERROR_TEXT[code].action,
        hint: '处理建议',
      })
      expect(state.result.value).toBeNull()
      expect(extractMedia).toHaveBeenCalledTimes(1)
      expect(endProgress).toHaveBeenCalledTimes(1)
    })
  }

  test('过期直链重新解析后下载新直链', async () => {
    const expired = track('same', 'https://cdn.example.com/old.mp4', 1)
    const oldInfo = mediaInfo('expired', PAGE_URL, [expired])
    const freshTrack = track('same', 'https://cdn.example.com/fresh.mp4')
    const freshInfo = mediaInfo('expired', PAGE_URL, [freshTrack])
    state.result.value = oldInfo
    extractMedia.mockResolvedValue(extractResult(freshInfo))

    await state.doDownload(expired)

    expect(extractMedia).toHaveBeenCalledTimes(1)
    expect(extractMedia.mock.calls[0][0]).toMatchObject({ url: PAGE_URL })
    expect(downloadTrack).toHaveBeenCalledTimes(1)
    expect(downloadTrack.mock.calls[0][0]).toEqual(freshTrack)
    expect(downloadTrack.mock.calls[0][1].info).toEqual(freshInfo)
    expect(state.phase.value).toBe('done')
    expect(state.result.value).toEqual(freshInfo)
  })

  test('解析主流程把分享原文与解析源列表传给 extractMedia', async () => {
    extractMedia.mockResolvedValue(extractResult(mediaInfo('ok')))
    const sources = [{ id: 'a', name: 'A', template: 'https://api.example.com/?u={page.urlEnc}' }]
    Object.assign(state.prefs, { remoteEnabled: true, remoteSources: sources })

    await state.runParse('分享口令 https://www.bilibili.com/video/BV1GJ411x7h7')

    const options = extractMedia.mock.calls[0][1]
    expect(options.share).toContain('分享口令')
    expect(options.remote?.enabled).toBe(true)
    expect(options.remote?.sources).toEqual(sources)
  })

  test('批量下载跳过 HLS 与 DASH，只下载普通媒体', async () => {
    const video = track('video', 'https://cdn.example.com/video.mp4')
    const hls = track('hls', 'https://cdn.example.com/live.m3u8')
    const dash = track('dash', 'https://cdn.example.com/manifest.mpd')

    await state.downloadMany([video, hls, dash])

    expect(isStreamPlaylist).toHaveBeenCalledTimes(3)
    expect(downloadTrack).toHaveBeenCalledTimes(1)
    expect(downloadTrack.mock.calls[0][0]).toBe(video)
    expect(beginProgress).toHaveBeenCalledTimes(1)
    expect(beginProgress.mock.calls[0][0]).toMatchObject({ total: 1 })
    expect(updateProgress).toHaveBeenLastCalledWith(1)
    expect(endProgress).toHaveBeenCalledTimes(1)
  })

  test('批量下载只有 HLS 与 DASH 时不启动下载', async () => {
    await state.downloadMany([
      track('hls', 'https://cdn.example.com/live.m3u8'),
      track('dash', 'https://cdn.example.com/manifest.mpd'),
    ])

    expect(downloadTrack).not.toHaveBeenCalled()
    expect(beginProgress).not.toHaveBeenCalled()
    expect(showToast).toHaveBeenCalledWith('没有可直接下载的媒体', 'warning')
  })
})
