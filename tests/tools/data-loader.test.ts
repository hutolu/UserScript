import { describe, expect, test } from 'bun:test'
import { parsePackageVersion } from '../../tooling/lib/data-loader.mjs'

describe('parsePackageVersion', () => {
  test('x.y.z 解析出 release 与 0 计数', () => {
    expect(parsePackageVersion('0.0.3')).toEqual({ release: '0.0.3', devCounter: 0 })
  })

  test('x.y.z+n 解析出开发计数', () => {
    expect(parsePackageVersion('0.0.3+2')).toEqual({ release: '0.0.3', devCounter: 2 })
  })

  test('major 不再锁死 0：1.0.0 / 2.10.3+7 均可解析', () => {
    expect(parsePackageVersion('1.0.0')).toEqual({ release: '1.0.0', devCounter: 0 })
    expect(parsePackageVersion('2.10.3+7')).toEqual({ release: '2.10.3', devCounter: 7 })
  })

  test('非法格式抛错且文案是 x.y.z', () => {
    expect(() => parsePackageVersion('1.0', 'pkg')).toThrow(/x\.y\.z/)
    expect(() => parsePackageVersion('1.0.0.0', 'pkg')).toThrow(/x\.y\.z/)
    expect(() => parsePackageVersion('1.0.0+abc', 'pkg')).toThrow(/x\.y\.z/)
    expect(() => parsePackageVersion('', 'pkg')).toThrow(/x\.y\.z/)
  })
})
