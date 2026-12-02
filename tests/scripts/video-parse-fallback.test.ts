import { describe, expect, test } from 'bun:test'
import { ParseError, type MediaInfo, type ParseErrorCode } from '../../scripts/VideoParseExt/src/core/types'
import { parseWithFallback } from '../../scripts/VideoParseExt/src/platforms/common'

function fail(code: ParseErrorCode, message: string, status = 0): () => Promise<MediaInfo> {
  return async () => { throw new ParseError(code, message, { status }) }
}

describe('parseWithFallback error semantics', () => {
  test('双 404 保留 notfound', async () => {
    await expect(parseWithFallback('bilibili', [
      fail('notfound', '接口 404', 404),
      fail('notfound', '页面 404', 404),
    ])).rejects.toMatchObject({ code: 'notfound', status: 404 })
  })

  test('login + notfound 优先返回 login', async () => {
    await expect(parseWithFallback('bilibili', [
      fail('notfound', '内容不存在', 404),
      fail('login', '需要登录', 403),
    ])).rejects.toMatchObject({ code: 'login', status: 403 })
  })

  test('network + parse 优先返回 network', async () => {
    await expect(parseWithFallback('bilibili', [
      fail('parse', '页面结构变化'),
      fail('network', '请求超时', 503),
    ])).rejects.toMatchObject({ code: 'network', status: 503 })
  })

  test('canceled 与 drm 立即停止且不尝试后续路径', async () => {
    for (const code of ['canceled', 'drm'] as const) {
      let calls = 0
      await expect(parseWithFallback('bilibili', [
        async () => {
          calls += 1
          throw new ParseError(code, '立即停止')
        },
        async () => {
          calls += 1
          throw new ParseError('login', '不应到达')
        },
      ])).rejects.toMatchObject({ code })
      expect(calls).toBe(1)
    }
  })
})
