import { describe, expect, test } from 'bun:test'
import { evaluate } from '../../packages/core/src/lib/promo/access'
import type { AccessRecord } from '../../packages/core/src/lib/promo/access'
import type { PromoPayload } from '../../packages/core/src/lib/promo/promo-config'

const now = Date.now()

function payload(overrides: Partial<PromoPayload> = {}): PromoPayload {
  return {
    at: now,
    items: [],
    gate: { mode: 'none' },
    gateFp: 'none',
    mode: 'none',
    ok: true,
    failed: false,
    stale: false,
    error: '',
    ...overrides,
  }
}

function record(overrides: Partial<AccessRecord> = {}): AccessRecord {
  return {
    confirmedVersion: '0.6.0',
    maxSeenVersion: '0.6.0',
    activatedAt: now - 1000,
    gateMode: 'none',
    gateFp: 'none',
    passwordAuthAt: 0,
    checksum: 'x',
    ...overrides,
  }
}

describe('access.evaluate', () => {
  test('首次使用进入 ready', () => {
    const decision = evaluate({ now, version: '0.6.0', record: null, payload: payload() })
    expect(decision.needStart).toBe(true)
    expect(decision.dataState).toBe('fresh')
    expect(decision.canPrimary).toBe(true)
  })

  test('已确认且数据新鲜无需开始页', () => {
    const decision = evaluate({ now, version: '0.6.0', record: record(), payload: payload() })
    expect(decision.needStart).toBe(false)
    expect(decision.canContinue).toBe(false)
  })

  test('授权码在 30 天许可期内且配置未变时不重复验证', () => {
    const decision = evaluate({
      now,
      version: '0.6.0',
      record: record({ gateMode: 'password', gateFp: 'fp', passwordAuthAt: now - 1000 }),
      payload: payload({ gate: { mode: 'password', crc32: 'ABC' }, mode: 'password', gateFp: 'fp' }),
    })
    expect(decision.passwordRequired).toBe(true)
    expect(decision.pwValid).toBe(true)
    expect(decision.passwordNeedsStart).toBe(false)
    expect(decision.needStart).toBe(false)
  })

  test('授权码许可期已过要回开始页', () => {
    const decision = evaluate({
      now,
      version: '0.6.0',
      record: record({ gateMode: 'password', gateFp: 'fp', passwordAuthAt: now - 31 * 24 * 60 * 60 * 1000 }),
      payload: payload({ gate: { mode: 'password', crc32: 'ABC' }, mode: 'password', gateFp: 'fp' }),
    })
    expect(decision.pwValid).toBe(false)
    expect(decision.passwordNeedsStart).toBe(true)
    expect(decision.needStart).toBe(true)
    expect(decision.canPrimary).toBe(true)
  })

  test('强制门禁（授权码列表为空）即使授权有效也要回开始页', () => {
    const decision = evaluate({
      now,
      version: '0.6.0',
      record: record({ gateMode: 'password', gateFp: 'fp', passwordAuthAt: now - 1000 }),
      payload: payload({ gate: { mode: 'password', crc32: [] }, mode: 'password', gateFp: 'fp' }),
    })
    expect(decision.blockedGate).toBe(true)
    expect(decision.passwordNeedsStart).toBe(true)
    expect(decision.needStart).toBe(true)
  })

  test('仅版本更新且远端配置未变时不重复开始流程', () => {
    const decision = evaluate({
      now,
      version: '0.6.1',
      record: record({ confirmedVersion: '0.6.0', maxSeenVersion: '0.6.0' }),
      payload: payload(),
    })
    expect(decision.versionAdvanced).toBe(true)
    expect(decision.configChanged).toBe(false)
    expect(decision.needStart).toBe(false)
  })

  test('远端 gate 配置变化时需要重新开始', () => {
    const decision = evaluate({
      now,
      version: '0.6.0',
      record: record(),
      payload: payload({ gate: { mode: 'password', crc32: 'NEW' }, mode: 'password', gateFp: 'new-fp' }),
    })
    expect(decision.configChanged).toBe(true)
    expect(decision.needStart).toBe(true)
    expect(decision.passwordRequired).toBe(true)
  })

  test('无门槛配置的指纹差异不触发重新开始', () => {
    const decision = evaluate({
      now,
      version: '0.6.0',
      record: record(),
      payload: payload({ gateFp: 'legacy-hash' }),
    })
    expect(decision.configChanged).toBe(false)
    expect(decision.needStart).toBe(false)
  })

  test('强制升级阻止主操作', () => {
    const decision = evaluate({
      now,
      version: '0.6.0',
      record: record(),
      payload: payload({ gate: { mode: 'upgrade', minVersion: '0.7.0' }, mode: 'upgrade' }),
    })
    expect(decision.upgradeRequired).toBe(true)
    expect(decision.canPrimary).toBe(false)
    expect(decision.needStart).toBe(true)
  })

  test('断网但已授权时允许继续', () => {
    const stale = payload({ at: now - 2 * 24 * 60 * 60 * 1000, failed: true })
    const decision = evaluate({ now, version: '0.6.0', record: record(), payload: stale, failed: true })
    expect(decision.dataState).toBe('grace')
    expect(decision.canContinue).toBe(true)
    // 配置过期不再拦人：内容没变就直接进业务页，开始页只在手动触发时出现。
    expect(decision.needStart).toBe(false)
  })

  test('配置缓存过期但已确认过时不回开始页', () => {
    const stale = payload({ at: now - 3 * 24 * 60 * 60 * 1000 })
    const decision = evaluate({ now, version: '0.6.0', record: record(), payload: stale })
    expect(decision.dataState).toBe('grace')
    expect(decision.configChanged).toBe(false)
    expect(decision.needStart).toBe(false)
  })

  test('配置缓存超过宽限期也照样放行（内容驱动）', () => {
    const stale = payload({ at: now - 60 * 24 * 60 * 60 * 1000 })
    const decision = evaluate({ now, version: '0.6.0', record: record(), payload: stale })
    expect(decision.dataState).toBe('expired')
    expect(decision.needStart).toBe(false)
  })

  test('无配置且无记录时需要开始/刷新', () => {
    const decision = evaluate({ now, version: '0.6.0', record: null, payload: null })
    expect(decision.dataState).toBe('expired')
    expect(decision.needStart).toBe(true)
    expect(decision.retryVisible).toBe(true)
  })
})
