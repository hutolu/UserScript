import { describe, expect, test } from 'bun:test'
import { avToBv, bvToAv } from '../../scripts/VideoParseExt/src/core/bv'

describe('bilibili av/bv conversion', () => {
  test('互转向量', () => {
    const pairs: Array<[string, string]> = [
      ['170001', 'BV17x411w7KC'],
      ['80433022', 'BV1GJ411x7h7'],
      ['2', 'BV1xx411c7mD'],
      ['1000', 'BV1xx411c7fV'],
    ]
    for (const [aid, bv] of pairs) {
      expect(avToBv(aid)).toBe(bv)
      expect(avToBv('AV' + aid)).toBe(bv)
      expect(avToBv('av' + aid)).toBe(bv)
      expect(bvToAv(bv)).toBe(aid)
    }
  })

  test('非法输入返回空串', () => {
    expect(avToBv('')).toBe('')
    expect(avToBv('abc')).toBe('')
    expect(avToBv('0')).toBe('')
    expect(avToBv('-1')).toBe('')
    expect(avToBv('1.5')).toBe('')
    expect(bvToAv('')).toBe('')
    expect(bvToAv('BV123')).toBe('')
    expect(bvToAv('AV170001')).toBe('')
    expect(bvToAv('BV1GJ411x7h!')).toBe('')
  })
})
