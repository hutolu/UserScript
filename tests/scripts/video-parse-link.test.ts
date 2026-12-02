import { describe, expect, test } from 'bun:test'
import { cleanShareUrl, extractUrls, firstLink, isShortLink, normalizeUrl, parseShareText } from '../../scripts/VideoParseExt/src/core/link'

describe('video parse links', () => {
  test('extracts Douyin share codes and stops at Chinese punctuation', () => {
    const hits = parseShareText('复制打开抖音，看看这个视频！https://v.douyin.com/AbC123/，真的很棒。')
    expect(hits).toHaveLength(1)
    expect(hits[0]).toMatchObject({ url: 'https://v.douyin.com/AbC123/', supported: true, platform: 'douyin' })
  })

  test('normalizes bare and protocol-relative links', () => {
    expect(normalizeUrl('b23.tv/1a2B3c')).toBe('https://b23.tv/1a2B3c')
    expect(normalizeUrl('//t.me/example/42')).toBe('https://t.me/example/42')
    expect(normalizeUrl('not a url')).toBeNull()
    expect(extractUrls('https://b23.tv/abc 和 b23.tv/def')).toEqual(['https://b23.tv/abc', 'https://b23.tv/def'])
  })

  test('keeps identity and security parameters while removing tracking', () => {
    const clean = cleanShareUrl('https://www.douyin.com/video/123?xsec_token=secret&vid=abc&utm_source=share&from=copy')
    const url = new URL(clean)
    expect(url.searchParams.get('xsec_token')).toBe('secret')
    expect(url.searchParams.get('vid')).toBe('abc')
    expect(url.searchParams.has('utm_source')).toBe(false)
    expect(url.searchParams.has('from')).toBe(false)
  })

  test('prefers supported links and recognizes short-link hosts', () => {
    expect(firstLink('先看 https://example.com/a，再看 https://t.co/abc')?.platform).toBe('twitter')
    expect(isShortLink('https://v.douyin.com/abc')).toBe(true)
    expect(isShortLink('https://v.kuaishou.com/abc')).toBe(true)
    expect(isShortLink('https://xhslink.com/abc')).toBe(true)
    expect(isShortLink('https://www.douyin.com/video/123')).toBe(false)
  })
})
