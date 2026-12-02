import { describe, expect, test } from 'bun:test'
import { fakeLocationRewrite } from './dev.mjs'

describe('fakeLocationRewrite', () => {
  test('改写所有受支持的 location 成员', () => {
    const code = [
      'const href = location.href;',
      'const host = location.hostname;',
      'location.assign("/x");',
      'location.reload();',
      'const q = location.search;',
    ].join('\n')
    const next = fakeLocationRewrite(code)
    expect(next).toContain('globalThis.__HTL_FAKE_LOCATION__.href')
    expect(next).toContain('globalThis.__HTL_FAKE_LOCATION__.hostname')
    expect(next).toContain('globalThis.__HTL_FAKE_LOCATION__.assign')
    expect(next).toContain('globalThis.__HTL_FAKE_LOCATION__.reload')
    expect(next).toContain('globalThis.__HTL_FAKE_LOCATION__.search')
    expect(next).not.toMatch(/\blocation\.(href|hostname|assign|reload|search)\b/)
  })

  test('不带 location 的代码原样返回（同一字符串）', () => {
    const code = 'const win = window; export default win;'
    expect(fakeLocationRewrite(code)).toBe(code)
  })

  test('不误伤变量名里的 location 前缀（如 xLocation.href）', () => {
    const code = 'const myLocation = {}; const a = myLocation.href;'
    expect(fakeLocationRewrite(code)).toBe(code)
  })

  test('window.location.x 同样改写（window.globalThis 仍指向全局，行为正确）', () => {
    const code = 'const h = window.location.href;'
    const next = fakeLocationRewrite(code)
    expect(next).toContain('window.globalThis.__HTL_FAKE_LOCATION__.href')
  })

  test('URL 构造里的 location.origin 也改写', () => {
    const code = 'const same = new URL(path, location.origin);'
    expect(fakeLocationRewrite(code)).toContain('globalThis.__HTL_FAKE_LOCATION__.origin')
  })
})
