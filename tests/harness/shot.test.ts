import { describe, expect, test } from 'bun:test'
import { fileName, sanitizeName, stamp } from './shot.mjs'

describe('文件名', () => {
  test('去掉路径分隔符与非法字符，压成连字符', () => {
    expect(sanitizeName('GitHub 下载/加速: v2.3.0')).toBe('GitHub-下载-加速-v2.3.0')
  })

  test('空标签回落到 panel', () => {
    expect(sanitizeName('   ')).toBe('panel')
    expect(sanitizeName(undefined)).toBe('panel')
  })

  test('过长标题截断到 60 字', () => {
    expect(sanitizeName('a'.repeat(120))).toHaveLength(60)
  })

  test('默认 PNG 后缀，时间戳固定本地时分秒格式', () => {
    expect(stamp(new Date(2026, 11, 1, 20, 45, 3))).toBe('20261201-204503')
    expect(fileName('面板', 'png', new Date(2026, 11, 1, 20, 45, 3))).toBe('面板-20261201-204503.png')
    expect(fileName('面板', 'svg', new Date(2026, 11, 1, 20, 45, 3))).toBe('面板-20261201-204503.svg')
  })
})
