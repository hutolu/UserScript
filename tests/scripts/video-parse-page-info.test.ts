import { describe, expect, test } from 'bun:test'
import { selectCurrentPageInfo } from '../../scripts/VideoParseExt/src/core/link'
import { platformOf } from '../../scripts/VideoParseExt/src/core/registry'
import type { PageKind, PlatformId } from '../../scripts/VideoParseExt/src/core/types'

type PageIdentity = {
  platform: PlatformId
  id: string
  pageKind?: PageKind
  canonicalUrl?: string
  pageUrl?: string
}

function page(platform: PlatformId, id: string, pageKind: PageKind, canonicalUrl: string): PageIdentity {
  return { platform, id, pageKind, canonicalUrl, pageUrl: canonicalUrl }
}

describe('current page canonical matching', () => {
  test('当前结果同时匹配平台、ID、页面类型与 canonical URL', () => {
    const hit = platformOf('https://t.me/s/channel')!
    const current = page('telegram', 'channel', 'collection', hit.canonical)
    expect(selectCurrentPageInfo(current, hit)).toBe(current)
    expect(selectCurrentPageInfo({ ...current, pageKind: 'user' }, hit)).toBeNull()
    expect(selectCurrentPageInfo({ ...current, pageKind: undefined }, hit)).toBeNull()
    expect(selectCurrentPageInfo({ ...current, canonicalUrl: 'https://t.me/other' }, hit)).toBeNull()
  })

  test('同 platform:id 的跨页或跨 canonical 结果不算命中', () => {
    const hit = platformOf('https://x.com/i/bookmarks')!
    const wrongKind = page('twitter', 'bookmarks', 'user', 'https://x.com/bookmarks')
    const wrongCanonical = page('twitter', 'bookmarks', 'collection', 'https://x.com/i/lists/other')
    expect(selectCurrentPageInfo(wrongKind, hit)).toBeNull()
    expect(selectCurrentPageInfo(wrongCanonical, hit)).toBeNull()
  })

  test('没有结果或没有页面命中时返回 null', () => {
    const hit = platformOf('https://t.me/channel/42')!
    const expected = page('telegram', 'channel/42', 'work', hit.canonical)
    expect(selectCurrentPageInfo(null, hit)).toBeNull()
    expect(selectCurrentPageInfo(expected, null)).toBeNull()
  })
})
