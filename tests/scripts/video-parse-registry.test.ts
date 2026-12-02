import { describe, expect, test } from 'bun:test'
import fs from 'node:fs'
import path from 'node:path'
import { CATEGORY_ORDER, PLATFORMS, platformGroups, platformHosts, platformMeta, platformOf } from '../../scripts/VideoParseExt/src/core/registry'
import type { PlatformId } from '../../scripts/VideoParseExt/src/core/types'

const ROOT = path.resolve(import.meta.dir, '../..')
const data = fs.readFileSync(path.join(ROOT, 'scripts/VideoParseExt/data.js'), 'utf8')
const matchBlock = /match:\s*\[([\s\S]*?)\n\s*\]/.exec(data)?.[1] || ''
const matches = [...matchBlock.matchAll(/'([^']+)'/g)].map((match) => match[1])

const samples: Record<PlatformId, string> = {
  bilibili: 'https://www.bilibili.com/video/BV1GJ411x7h7',
  mgtv: 'https://www.mgtv.com/b/111/123456.html',
  tencent: 'https://v.qq.com/x/cover/abc123def45/abc123def45.html',
  iqiyi: 'https://www.iqiyi.com/v_19rr123abc.html',
  youku: 'https://v.youku.com/v_show/id_XNDE5MjQ1NjM2MA==.html',
  douyin: 'https://www.douyin.com/video/1234567890',
  kuaishou: 'https://www.kuaishou.com/short-video/3xabc123',
  weishi: 'https://weishi.qq.com/f/w/feedid=abc123',
  haokan: 'https://haokan.baidu.com/v?vid=1234567890',
  xiaohongshu: 'https://www.xiaohongshu.com/explore/64abcdef12345678',
  weibo: 'https://weibo.com/tv/show/1034:123456',
  pipixia: 'https://h5.pipix.com/item/1234567890',
  zuiyou: 'https://www.izuiyou.com/detail/1234567890',
  twitter: 'https://x.com/example/status/1234567890123456789',
  telegram: 'https://t.me/example/42',
}

describe('video parse registry', () => {
  test('contains exactly the 15 planned platforms in three categories', () => {
    expect(PLATFORMS).toHaveLength(15)
    expect(new Set(PLATFORMS.map((item) => item.id)).size).toBe(15)
    expect(Object.keys(platformGroups())).toEqual(CATEGORY_ORDER)
    expect(platformGroups().long).toHaveLength(5)
    expect(platformGroups().short).toHaveLength(4)
    expect(platformGroups().social).toHaveLength(6)
  })

  test('matches every platform sample and preserves canonical identities', () => {
    PLATFORMS.forEach((platform) => {
      const hit = platformOf(samples[platform.id])
      expect(hit?.platform.id).toBe(platform.id)
      expect(hit?.id).toBeTruthy()
      expect(hit?.canonical).toMatch(/^https:\/\//)
    })
    expect(platformOf(samples.mgtv)?.canonical).toBe('https://www.mgtv.com/b/111/123456.html')
  })

  test('maps Bilibili video and article IDs with their platform prefixes', () => {
    expect(platformOf('https://www.bilibili.com/video/av123456')?.id).toBe('AV123456')
    expect(platformOf('https://www.bilibili.com/video/BV1GJ411x7h7')?.id).toBe('BV1GJ411x7h7')
    expect(platformOf('https://www.bilibili.com/read/cv123456')?.id).toBe('cv123456')
    expect(platformOf('https://www.bilibili.com/read/cv123456')?.canonical)
      .toBe('https://www.bilibili.com/read/cv123456')
  })

  test('marks short hosts and overseas platforms explicitly', () => {
    expect(platformOf('https://v.douyin.com/abc')?.short).toBe(true)
    expect(platformOf('https://v.kuaishou.com/abc')?.short).toBe(true)
    expect(platformOf('https://b23.tv/abc')?.short).toBe(true)
    expect(platformOf('https://t.co/abc')?.platform.id).toBe('twitter')
    expect(PLATFORMS.filter((item) => item.overseas).map((item) => item.id).sort()).toEqual(['telegram', 'twitter'])
    expect(platformMeta('twitter').overseas).toBe(true)
  })

  test('keeps DRM platforms info-only', () => {
    expect(PLATFORMS.filter((item) => item.mode === 'info-only').map((item) => item.id).sort()).toEqual(['iqiyi', 'tencent', 'youku'])
  })

  test('data.js @match covers every registered host in bare and wildcard forms', () => {
    expect(matches.length).toBeGreaterThan(0)
    platformHosts().forEach((host) => {
      expect(matches).toContain('*://' + host + '/*')
      expect(matches).toContain('*://*.' + host + '/*')
    })
  })

  test('fills author identity for Twitter and Telegram work pages', () => {
    const tweet = platformOf('https://x.com/example/status/1234567890123456789')
    expect(tweet?.userId).toBe('example')
    expect(tweet?.userUrl).toBe('https://x.com/example')

    const post = platformOf('https://t.me/example/42')
    expect(post?.userId).toBe('example')
    expect(post?.userUrl).toBe('https://t.me/example')
    expect(platformOf('https://t.me/c/12345/42')?.userId).toBeUndefined()
  })

  test('rejects unsupported and private Telegram page shapes appropriately', () => {
    expect(platformOf('https://example.com/video/1')).toBeNull()
    expect(platformOf('https://t.me/c/12345/42')?.platform.id).toBe('telegram')
    expect(platformOf('https://t.me/example')?.pageKind).toBe('user')
    expect(platformOf('https://t.me/addlist/5mzBPKfeIa4yZjJ')?.pageKind).toBe('collection')
    expect(platformOf('https://t.me/s/telegram/1513')?.canonical).toBe('https://t.me/telegram/1513')
  })
})
