import { afterEach, describe, expect, test } from 'bun:test'
import { promoConfig } from '../../packages/core/src/lib/promo/promo-config'
import { crc32 } from '../../packages/core/src/lib/util'
import { renderMarkdown } from '../../packages/core/src/lib/markdown'

const { normalizeGate, createConfig, crc32List } = promoConfig

describe('normalizeGate', () => {
  test('passcode 的 crc32 数组归一为大写去重数组，并按顺序保留 obtain', () => {
    const gate = normalizeGate({
      passcode: {
        enable: true,
        crc32: ['DA5E9E63', ' b7ccaaf4 ', 'DA5E9E63', '', 3],
        obtain: ['第一条', '  第二条  ', '', 3, '第三条'],
      },
    })
    expect(gate).toEqual({
      mode: 'password',
      crc32: ['DA5E9E63', 'B7CCAAF4'],
      obtain: ['第一条', '第二条', '第三条'],
    })
  })

  test('crc32 仍兼容单个字符串（老配置）', () => {
    const gate = normalizeGate({ passcode: { enable: true, crc32: 'da5e9e63' } })
    expect(gate).toEqual({ mode: 'password', crc32: ['DA5E9E63'], obtain: [] })
  })

  test('enable 为 true 但 crc32 为空：仍是门禁，且没有任何码能通过', () => {
    const gate = normalizeGate({ passcode: { enable: true, crc32: [] } })
    expect(gate).toEqual({ mode: 'password', crc32: [], obtain: [] })
    expect(promoConfig.gateBlocked(gate)).toBe(true)
  })

  test('passcode 关闭时不生成门槛（取消门禁，与空列表不是一回事）', () => {
    expect(normalizeGate({ passcode: { enable: false, crc32: ['DA5E9E63'] } })).toBeNull()
    expect(normalizeGate({ passcode: { enable: false, crc32: [] } })).toBeNull()
  })

  test('gate 对象形式的 crc32 同样归一为数组', () => {
    expect(normalizeGate({ gate: { mode: 'password', crc32: 'abc', obtain: ['提示'] } })).toEqual({
      mode: 'password',
      crc32: ['ABC'],
      obtain: ['提示'],
    })
  })

  test('obtain 变化不影响门槛指纹', () => {
    const a = promoConfig.gateFingerprint({ mode: 'password', crc32: ['ABC'], obtain: ['a'] })
    const b = promoConfig.gateFingerprint({ mode: 'password', crc32: ['ABC'], obtain: ['b'] })
    expect(a).toBe(b)
  })

  test('多个授权码调换顺序不影响门槛指纹', () => {
    const a = promoConfig.gateFingerprint({ mode: 'password', crc32: ['ABC', 'DEF'] })
    const b = promoConfig.gateFingerprint({ mode: 'password', crc32: ['DEF', 'ABC'] })
    expect(a).toBe(b)
  })

  test('单值字符串与等价的单元素数组指纹一致', () => {
    const a = promoConfig.gateFingerprint({ mode: 'password', crc32: 'ABC' })
    const b = promoConfig.gateFingerprint({ mode: 'password', crc32: ['abc'] })
    expect(a).toBe(b)
  })
})

describe('crc32List', () => {
  test('多个授权码命中任意一个即可', () => {
    const codes = crc32List(['DA5E9E63', 'B7CCAAF4'])
    expect(codes.includes(crc32('HUTOLU'))).toBe(true)
    expect(codes.includes(crc32('NOPE'))).toBe(false)
  })
})

describe('gateBlocked', () => {
  const { gateBlocked } = promoConfig

  test('要求授权码但列表为空 → 强制门禁', () => {
    expect(gateBlocked({ mode: 'password', crc32: [] })).toBe(true)
    expect(gateBlocked({ mode: 'password', crc32: ['', 3] })).toBe(true)
  })

  test('列表里有码就不是强制门禁', () => {
    expect(gateBlocked({ mode: 'password', crc32: ['DA5E9E63'] })).toBe(false)
  })

  test('password / sha256 等其它凭据不算强制门禁', () => {
    expect(gateBlocked({ mode: 'password', password: 'p' })).toBe(false)
    expect(gateBlocked({ mode: 'password', sha256: 'abc' })).toBe(false)
  })

  test('没有门槛或非 password 模式不算强制门禁', () => {
    expect(gateBlocked(null)).toBe(false)
    expect(gateBlocked({ mode: 'none' })).toBe(false)
    expect(gateBlocked({ mode: 'upgrade', crc32: [] })).toBe(false)
  })
})

describe('renderMarkdown', () => {
  test('渲染加粗', () => {
    expect(renderMarkdown('当前授权码为 **HUTOLU**，请填入上方')).toBe(
      '当前授权码为 <strong>HUTOLU</strong>，请填入上方',
    )
  })

  test('先转义 HTML', () => {
    expect(renderMarkdown('<script>x</script>')).toBe('&lt;script&gt;x&lt;/script&gt;')
  })

  test('链接只放行安全协议', () => {
    expect(renderMarkdown('[主页](https://example.com)')).toContain('href="https://example.com"')
    expect(renderMarkdown('[x](javascript:alert(1))')).toBe('[x](javascript:alert(1))')
  })

  test('行内代码不被二次解析', () => {
    expect(renderMarkdown('`**x**`')).toBe('<code>**x**</code>')
  })
})

describe('createConfig 的版本判断', () => {
  const store = new Map<string, string>()
  const g = globalThis as Record<string, unknown>
  let body: Record<string, unknown> = {}

  function stub() {
    store.clear()
    g.GM_getValue = (key: string, fallback: unknown) =>
      store.has(key) ? JSON.parse(store.get(key) as string) : fallback
    g.GM_setValue = (key: string, value: unknown) => {
      store.set(key, JSON.stringify(value))
    }
    g.GM_xmlhttpRequest = (options: Record<string, unknown>) => {
      const onload = options.onload as (response: Record<string, unknown>) => void
      setTimeout(() => onload({ status: 200, responseText: JSON.stringify(body) }), 0)
      return { abort() {} }
    }
  }

  afterEach(() => {
    for (const key of ['GM_getValue', 'GM_setValue', 'GM_xmlhttpRequest']) delete g[key]
  })

  test('配置有没有更新只看 version 数字', async () => {
    stub()
    body = { version: 1, ads: [{ tag: '推广', text: '第一条' }] }
    const config = createConfig({ bannerUrl: 'https://example.com/data.json', cacheKey: 'test-banner' })

    const first = await config.load(true)
    expect(first.version).toBe(1)
    expect(first.changed).toBe(true)

    const again = await config.load(true)
    expect(again.version).toBe(1)
    expect(again.changed).toBe(false)

    body = { version: 2, ads: [{ tag: '推广', text: '第二条' }] }
    const bumped = await config.load(true)
    expect(bumped.version).toBe(2)
    expect(bumped.changed).toBe(true)
    expect(bumped.items[0].text).toBe('第二条')
  })
})
