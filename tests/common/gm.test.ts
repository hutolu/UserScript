import { afterEach, describe, expect, test } from 'bun:test'
import { gm } from '../../packages/core/src/lib/gm'

type Global = Record<string, unknown>
const g = globalThis as unknown as Global

const KEYS = ['GM_download', 'GM']

afterEach(() => {
  for (const key of KEYS) delete g[key]
})

describe('gm.download', () => {
  test('旧接口 GM_download 优先，返回其句柄', () => {
    const calls: Array<{ url: string; name?: string }> = []
    g.GM_download = (options: { url: string; name?: string }) => {
      calls.push({ url: options.url, name: options.name })
      return { abort: () => {} }
    }
    const handle = gm.download({ url: 'https://example.com/a.zip', name: 'a.zip' })
    expect(calls).toEqual([{ url: 'https://example.com/a.zip', name: 'a.zip' }])
    expect(typeof handle?.abort).toBe('function')
  })

  test('只有现代接口时走 GM.download，管理器返回 undefined 也给空句柄', () => {
    let called = 0
    g.GM = {
      download: () => {
        called++
      },
    }
    expect(gm.download({ url: 'https://example.com/b.zip' })).toEqual({})
    expect(called).toBe(1)
  })

  test('管理器不支持或抛错时返回 null，交给调用方回落', () => {
    expect(gm.download({ url: 'https://example.com/c.zip' })).toBeNull()
    g.GM_download = () => {
      throw new Error('not enabled')
    }
    expect(gm.download({ url: 'https://example.com/c.zip' })).toBeNull()
  })
})
