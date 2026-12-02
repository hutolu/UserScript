import { describe, expect, test } from 'bun:test'
import { isScriptEnabled } from '../../packages/core/src/lib/promo/file-config'

describe('isScriptEnabled', () => {
  test('缺省启用：没有配置、还没拉到、拉取失败都放行', () => {
    expect(isScriptEnabled(null)).toBe(true)
    expect(isScriptEnabled(undefined)).toBe(true)
    expect(isScriptEnabled({})).toBe(true)
  })

  test('只有明确写 enable: false 才停用', () => {
    expect(isScriptEnabled({ enable: false })).toBe(false)
    expect(isScriptEnabled({ enable: true })).toBe(true)
  })

  test('非布尔值不算停用：避免配置写错就把脚本锁死', () => {
    expect(isScriptEnabled({ enable: 'false' })).toBe(true)
    expect(isScriptEnabled({ enable: 0 })).toBe(true)
    expect(isScriptEnabled({ enable: null })).toBe(true)
  })
})
