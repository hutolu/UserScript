import { describe, expect, test } from 'bun:test'
import { buildRuntime, withMode } from './runtime.mjs'

describe('withMode', () => {
  const runtime = { common: { css: [], js: [] }, fakeLatestVersion: '' }

  test('产物模式标记为 packaged', () => {
    expect(withMode(runtime, 'packaged').mode).toBe('packaged')
  })

  test('实时模式与非法值都归一到 source', () => {
    expect(withMode(runtime, 'source').mode).toBe('source')
    expect(withMode(runtime, 'bogus').mode).toBe('source')
    expect(withMode(runtime, undefined).mode).toBe('source')
  })

  test('不改动原有字段，也不污染入参', () => {
    const next = withMode(runtime, 'packaged')
    expect(next.common).toBe(runtime.common)
    expect(runtime).not.toHaveProperty('mode')
  })
})

describe('buildRuntime', () => {
  test('默认不给固定假版本号，由浏览器侧每次递增生成', () => {
    const previous = process.env.HTL_HARNESS_FAKE_LATEST
    delete process.env.HTL_HARNESS_FAKE_LATEST
    try {
      expect(buildRuntime().fakeLatestVersion).toBe('')
    } finally {
      if (previous !== undefined) process.env.HTL_HARNESS_FAKE_LATEST = previous
    }
  })

  test('显式配置时固定该值，便于验收「已是最新」分支', () => {
    const previous = process.env.HTL_HARNESS_FAKE_LATEST
    process.env.HTL_HARNESS_FAKE_LATEST = '0.0.1'
    try {
      expect(buildRuntime().fakeLatestVersion).toBe('0.0.1')
    } finally {
      if (previous === undefined) delete process.env.HTL_HARNESS_FAKE_LATEST
      else process.env.HTL_HARNESS_FAKE_LATEST = previous
    }
  })
})
