import { afterEach, describe, expect, test } from 'bun:test'
import {
  DEFAULT_DOWNLOAD_PLAN,
  downloadByModes,
  downloadModes,
  normalizeDownloadPlan,
  saveBlobByManager,
} from '../../packages/core/src/lib/download'

type Global = Record<string, unknown>
const g = globalThis as unknown as Global

const KEYS = ['GM_openInTab', 'GM', 'GM_xmlhttpRequest', 'GM_download', 'document']

/** 最小 DOM 替身：只够 <a> 点击这一条路径用，顺便记录点了哪个地址。 */
function stubDocument() {
  const clicks: string[] = []
  g.document = {
    createElement: () => {
      const link: Record<string, unknown> = {
        href: '',
        style: {},
        click: () => clicks.push(String(link.href)),
        remove: () => {},
      }
      return link
    },
    body: { append: () => {} },
  }
  return clicks
}

afterEach(() => {
  for (const key of KEYS) delete g[key]
})

describe('下载方式', () => {
  test('四种方式都能作为计划项，未知值收敛到默认计划', () => {
    expect(normalizeDownloadPlan('tab')).toEqual(['tab'])
    expect(normalizeDownloadPlan('direct')).toEqual(['direct'])
    expect(normalizeDownloadPlan('gm')).toEqual(['gm'])
    expect(normalizeDownloadPlan('memory')).toEqual(['memory'])
    expect(normalizeDownloadPlan('redirect')).toEqual([...DEFAULT_DOWNLOAD_PLAN])
  })

  test('每个方式都有标题与说明，且与选项顺序一致', () => {
    expect(downloadModes.map((item) => item.value)).toEqual(['gm', 'tab', 'direct', 'memory'])
    downloadModes.forEach((item) => {
      expect(item.title.length).toBeGreaterThan(0)
      expect(item.hint.length).toBeGreaterThan(0)
    })
    expect(downloadModes.find((item) => item.value === 'direct')?.title).toBe('直接下载')
  })

  test('下载计划按选择顺序最多两项，空值回落到默认', () => {
    expect(normalizeDownloadPlan(['gm', 'memory'])).toEqual(['gm', 'memory'])
    expect(normalizeDownloadPlan(['memory', 'gm'])).toEqual(['memory', 'gm'])
    expect(normalizeDownloadPlan(['memory', 'gm', 'tab'])).toEqual(['memory', 'gm'])
    expect(normalizeDownloadPlan(['gm', 'gm'])).toEqual(['gm'])
    expect(normalizeDownloadPlan('direct')).toEqual(['direct'])
    expect(normalizeDownloadPlan(['bogus', 'gm'])).toEqual(['gm'])
    expect(normalizeDownloadPlan([])).toEqual([...DEFAULT_DOWNLOAD_PLAN])
    expect(normalizeDownloadPlan(undefined)).toEqual([...DEFAULT_DOWNLOAD_PLAN])
  })
})

describe('downloadByModes', () => {
  test('tab：交给 GM_openInTab 后台打开，返回 opened', async () => {
    const calls: Array<{ url: string; options: unknown }> = []
    g.GM_openInTab = (url: string, options: unknown) => {
      calls.push({ url, options })
    }
    const result = await downloadByModes({ url: 'https://example.com/a.zip' }, ['tab'])
    expect(result).toBe('opened')
    expect(calls).toEqual([{ url: 'https://example.com/a.zip', options: { active: false, insert: true } }])
  })

  test('direct：点一个 <a> 直接触发浏览器下载，返回 done', async () => {
    const clicks = stubDocument()
    const result = await downloadByModes({ url: 'https://example.com/b.zip', filename: 'b.zip' }, ['direct'])
    expect(result).toBe('done')
    expect(clicks).toEqual(['https://example.com/b.zip'])
  })

  test('gm：GM_download 可用时交给管理器，等 onload 才返回 done', async () => {
    let finished: (() => void) | null = null
    g.GM_download = (options: { url: string; name?: string; onload: () => void }) => {
      expect(options.url).toBe('https://example.com/c.zip')
      expect(options.name).toBe('c.zip')
      finished = options.onload
      return { abort: () => {} }
    }
    const task = downloadByModes({ url: 'https://example.com/c.zip', filename: 'c.zip' }, ['gm'])
    finished?.()
    expect(await task).toBe('done')
  })

  test('gm 不支持时按计划切到内存下载兜底', async () => {
    const clicks = stubDocument()
    const requests: string[] = []
    g.GM_xmlhttpRequest = (options: { url: string; onload: (value: unknown) => void }) => {
      requests.push(options.url)
      options.onload({ status: 200, response: new ArrayBuffer(4) })
      return { abort: () => {} }
    }
    const result = await downloadByModes(
      { url: 'https://example.com/d.zip', filename: 'd.zip' },
      ['gm', 'memory'],
    )
    expect(result).toBe('done')
    expect(requests).toEqual(['https://example.com/d.zip'])
    expect(clicks.length).toBe(1)
    expect(clicks[0].startsWith('blob:')).toBe(true)
  })

  test('主要方式报错时自动切兜底', async () => {
    stubDocument()
    const requests: string[] = []
    g.GM_download = (options: { onerror: (event: unknown) => void }) => {
      options.onerror({ error: 'not_whitelisted' })
      return { abort: () => {} }
    }
    g.GM_xmlhttpRequest = (options: { url: string; onload: (value: unknown) => void }) => {
      requests.push(options.url)
      options.onload({ status: 200, response: new ArrayBuffer(4) })
      return { abort: () => {} }
    }
    const result = await downloadByModes({ url: 'https://example.com/e.zip' }, ['gm', 'memory'])
    expect(result).toBe('done')
    expect(requests).toEqual(['https://example.com/e.zip'])
  })

  test('单档 gm 失败时直接报错（文案把原因码翻译成中文）', async () => {
    g.GM_download = (options: { onerror: (event: unknown) => void }) => {
      options.onerror({ error: 'not_whitelisted' })
      return { abort: () => {} }
    }
    await expect(downloadByModes({ url: 'https://example.com/f.zip' }, ['gm'])).rejects.toThrow(
      '域名不在 @connect 白名单里',
    )
  })

  test('全部失败时抛出最后的错误；已取消则不再尝试兜底', async () => {
    g.GM_download = () => {
      throw new Error('disabled')
    }
    g.GM_xmlhttpRequest = (options: { onerror?: (event: unknown) => void }) => {
      options.onerror?.({})
      return { abort: () => {} }
    }
    await expect(
      downloadByModes({ url: 'https://example.com/g.zip' }, ['gm', 'memory']),
    ).rejects.toThrow()
    await expect(
      downloadByModes({ url: 'https://example.com/h.zip', shouldStop: () => true }, ['gm', 'memory']),
    ).rejects.toThrow('下载失败')
  })
})

describe('saveBlobByManager', () => {
  function stubUrl() {
    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    const originalSetTimeout = globalThis.setTimeout
    const revoked: string[] = []
    URL.createObjectURL = () => 'blob:mock' as unknown as string
    URL.revokeObjectURL = (url: string) => {
      revoked.push(url)
    }
    // 撤销定时器立即执行，测试不等待 60 秒
    globalThis.setTimeout = ((handler: () => void) => {
      handler()
      return 0
    }) as unknown as typeof setTimeout
    return {
      revoked,
      restore() {
        URL.createObjectURL = originalCreate
        URL.revokeObjectURL = originalRevoke
        globalThis.setTimeout = originalSetTimeout
      },
    }
  }

  test('管理器可用时把 blob 地址交给 GM_download，返回 true', async () => {
    const url = stubUrl()
    const downloads: Array<{ url: string; name?: string }> = []
    let load: (() => void) | null = null
    g.GM_download = (options: { url: string; name?: string; onload: () => void }) => {
      downloads.push({ url: options.url, name: options.name })
      load = options.onload
      return { abort: () => {} }
    }
    try {
      const task = saveBlobByManager(new Uint8Array([1, 2, 3]), 'dir.zip')
      load?.()
      expect(await task).toBe(true)
      expect(downloads).toEqual([{ url: 'blob:mock', name: 'dir.zip' }])
      expect(url.revoked).toEqual(['blob:mock'])
    } finally {
      url.restore()
    }
  })

  test('管理器不支持或下载失败时返回 false，交给调用方回落', async () => {
    const url = stubUrl()
    try {
      // 不支持：gm.download 内部吞掉异常并返回 null
      g.GM_download = () => {
        throw new Error('disabled')
      }
      expect(await saveBlobByManager(new Uint8Array([1]), 'x.zip')).toBe(false)
      expect(url.revoked).toEqual(['blob:mock'])

      // 下载失败：onerror 拒绝 → false
      let fail: ((event: unknown) => void) | null = null
      g.GM_download = (options: { onerror: (event: unknown) => void }) => {
        fail = options.onerror
        return { abort: () => {} }
      }
      const task = saveBlobByManager(new Uint8Array([1]), 'y.zip')
      fail?.({ error: 'not_succeeded' })
      expect(await task).toBe(false)
    } finally {
      url.restore()
    }
  })
})
