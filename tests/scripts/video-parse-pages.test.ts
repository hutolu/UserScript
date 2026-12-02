import { describe, expect, test } from 'bun:test'
import { platformOf } from '../../scripts/VideoParseExt/src/core/registry'
import { parsePageHtml } from '../../scripts/VideoParseExt/src/platforms/pages'
import type { PlatformId } from '../../scripts/VideoParseExt/src/core/types'

type PageCase = { platform: PlatformId; id: string; user: string; work: string; collection: string }

const CASES: PageCase[] = [
  {
    platform: 'bilibili', id: 'BV1GJ411x7h7',
    user: 'https://space.bilibili.com/123456',
    work: 'https://www.bilibili.com/video/BV1GJ411x7h7',
    collection: 'https://space.bilibili.com/123456/lists/ml123456',
  },
  {
    platform: 'mgtv', id: '123456',
    user: 'https://m.mgtv.com/u/9c30dd39a3f8467f85133cffb6ad165a/fav.html',
    work: 'https://w.mgtv.com/b/888953/24490850.html',
    collection: 'https://www.mgtv.com/h/811219.html',
  },
  {
    platform: 'tencent', id: 'abcdefghijk',
    user: 'https://v.qq.com/biu/creator/home?vcuid=9000112724',
    work: 'https://v.qq.com/x/page/z0035momgj3.html',
    collection: 'https://v.qq.com/x/cover/mzc00200n1dxs9c',
  },
  {
    platform: 'iqiyi', id: 'v_abc123',
    user: 'https://www.iqiyi.com/u/123456',
    work: 'https://www.iqiyi.com/v_abc123.html',
    collection: 'https://www.iqiyi.com/a_abc123.html',
  },
  {
    platform: 'youku', id: 'abc123',
    user: 'https://www.youku.com/profile/index/?uid=UNDkxMDQ3MzQwNA==',
    work: 'https://v.youku.com/v_show/id_XNTk0MzkyMTU0NA==.html',
    collection: 'https://www.youku.com/playlist_show/id_2377821.html',
  },
  {
    platform: 'douyin', id: '1234567890',
    user: 'https://www.douyin.com/user/MS4wLjAB123456',
    work: 'https://www.douyin.com/video/1234567890',
    collection: 'https://www.douyin.com/collection/1234567890',
  },
  {
    platform: 'kuaishou', id: '3xabc123',
    user: 'https://www.kuaishou.com/profile/3xabc123',
    work: 'https://www.kuaishou.com/f/3xabc123',
    collection: 'https://www.kuaishou.com/collection/123456',
  },
  {
    platform: 'weishi', id: 'feed123456',
    user: 'https://h5.weishi.qq.com/weishi/personal/1586250622698439/',
    work: 'https://h5.weishi.qq.com/weishi/feed/7uyW4hvAu1RPLrSyw',
    collection: 'https://weishi.qq.com/collection/123456',
  },
  {
    platform: 'haokan', id: 'vid123456',
    user: 'https://haokan.baidu.com/author/author123',
    work: 'https://haokan.baidu.com/v?vid=vid123456',
    collection: 'https://haokan.baidu.com/topic/topic123',
  },
  {
    platform: 'xiaohongshu', id: '64abcdef12345678',
    user: 'https://www.xiaohongshu.com/user/profile/64abcdef12345678',
    work: 'https://www.xiaohongshu.com/explore/64fedcba87654321',
    collection: 'https://www.xiaohongshu.com/board/64abcdef12345678',
  },
  {
    platform: 'weibo', id: '1234567890',
    user: 'https://weibo.com/u/1234567890',
    work: 'https://m.weibo.cn/detail/1234567890',
    collection: 'https://cherry.h5.weibo.cn/tiny-video-collection/5137377165770757',
  },
  {
    platform: 'pipixia', id: '1234567890',
    user: 'https://h5.pipix.com/user/123456',
    work: 'https://h5.pipix.com/ppx/item/7685571425888901411',
    collection: 'https://h5.pipix.com/collection/123456',
  },
  {
    platform: 'zuiyou', id: '1234567890',
    user: 'https://www.izuiyou.com/u/123456',
    work: 'https://www.izuiyou.com/detail/1234567890',
    collection: 'https://www.izuiyou.com/collection/123456',
  },
  {
    platform: 'twitter', id: '1234567890',
    user: 'https://x.com/example',
    work: 'https://x.com/example/status/1234567890',
    collection: 'https://x.com/i/lists/123456',
  },
  {
    platform: 'telegram', id: 'channel/123',
    user: 'https://t.me/channel',
    work: 'https://t.me/channel/123',
    collection: 'https://t.me/s/channel',
  },
]

function html(state: unknown, extra = ''): string {
  return `<html><head><meta property="og:title" content="页面标题"><meta name="description" content="页面描述"></head><body><script>window.__INITIAL_STATE__=${JSON.stringify(state)}</script>${extra}</body></html>`
}

function requiredHit(url: string) {
  const hit = platformOf(url)
  expect(hit).not.toBeNull()
  return hit!
}

describe('platform page routing', () => {
  for (const item of CASES) {
    test(item.platform + ' recognizes user, work and collection pages', () => {
      const user = requiredHit(item.user)
      expect(user.pageKind).toBe('user')
      expect(user.userId).toBeTruthy()
      expect(user.userUrl).toBeTruthy()

      const work = requiredHit(item.work)
      expect(work.pageKind).toBe('work')
      expect(work.id).toBeTruthy()

      const collection = requiredHit(item.collection)
      expect(collection.pageKind).toBe('collection')
      expect(collection.collectionId).toBeTruthy()
      expect(collection.collectionUrl).toBeTruthy()
    })
  }

  test('Bilibili preserves AV and cv work identities', () => {
    expect(platformOf('https://www.bilibili.com/video/av170001')?.id).toBe('AV170001')
    expect(platformOf('https://www.bilibili.com/read/cv123456')?.id).toBe('cv123456')
  })

  test('preserves evidence-backed canonical forms and access tokens', () => {
    expect(platformOf('https://space.bilibili.com/39622393/lists/5608291?type=season')).toMatchObject({
      pageKind: 'collection', id: 'ml5608291',
      canonical: 'https://space.bilibili.com/39622393/lists/5608291?type=season',
    })
    const note = 'https://www.xiaohongshu.com/explore/6913308b0000000003036bbb?xsec_token=keep-me'
    expect(platformOf(note)?.canonical).toBe(note)
    expect(platformOf('https://weibo.com/5293173846314311/AbCdEf')?.id).toBe('5293173846314311')
    expect(platformOf('https://www.mgtv.com/h/811219.html')?.pageKind).toBe('collection')
  })

  test('specific profile paths win over generic query IDs', () => {
    expect(platformOf('https://haokan.baidu.com/author/wanted?id=other')?.pageKind).toBe('user')
    expect(platformOf('https://haokan.baidu.com/topic/wanted?id=other')?.pageKind).toBe('collection')
    expect(platformOf('https://v.qq.com/u/wanted?vid=other')?.pageKind).toBe('user')
  })

  test('Haokan recognizes both user routes with their canonical URLs', () => {
    expect(platformOf('https://haokan.baidu.com/user/user123?vid=other')).toMatchObject({
      id: 'user123', pageKind: 'user', userId: 'user123',
      canonical: 'https://haokan.baidu.com/user/user123',
      userUrl: 'https://haokan.baidu.com/user/user123',
    })
    expect(platformOf('https://haokan.baidu.com/author/author123?id=other')).toMatchObject({
      id: 'author123', pageKind: 'user', userId: 'author123',
      canonical: 'https://haokan.baidu.com/author/author123',
      userUrl: 'https://haokan.baidu.com/author/author123',
    })
  })
})

describe('generic platform page parsing', () => {
  test('extracts user identity, bio and homepage link', () => {
    const hit = requiredHit('https://space.bilibili.com/123456')
    const info = parsePageHtml(hit, html({ userInfo: {
      uid: 123456, nickname: '测试作者', signature: '作者简介',
      avatar: 'https://img.example.com/avatar.jpg',
    } }))
    expect(info.pageKind).toBe('user')
    expect(info.tracks).toEqual([])
    expect(info.title).toBe('测试作者')
    expect(info.user).toMatchObject({
      id: '123456', name: '测试作者', bio: '作者简介',
      url: 'https://space.bilibili.com/123456',
    })
  })

  test('selects the exact user ID instead of the first recommended profile', () => {
    const hit = requiredHit('https://haokan.baidu.com/user/user123')
    const info = parsePageHtml(hit, html({
      recommendation: { uid: 'other', nickname: '推荐作者', avatar: 'https://img.example.com/other.jpg' },
      userInfo: { uid: 'user123', nickname: '当前作者', signature: '作者简介' },
    }))
    expect(info.user).toMatchObject({
      id: 'user123', name: '当前作者', bio: '作者简介',
      url: 'https://haokan.baidu.com/user/user123',
    })
  })

  test('ignores unrelated collection state on a user page', () => {
    const hit = requiredHit('https://space.bilibili.com/123456')
    const info = parsePageHtml(hit, html({
      userInfo: { uid: 123456, nickname: '测试作者', signature: '作者简介' },
      collection: { ml_id: 'ml654321', title: '推荐合集' },
    }))
    expect(info.collection).toBeUndefined()
    expect(info.works).toBeUndefined()
  })

  test('does not attach a recommended profile to a collection page', () => {
    const hit = requiredHit('https://space.bilibili.com/123456/lists/ml654321')
    const info = parsePageHtml(hit, html({
      collection: { ml_id: 'ml654321', title: '测试合集' },
      recommendation: { mid: 654321, name: '推荐作者', avatar: 'https://img.example.com/recommended.jpg' },
    }))
    expect(info.pageKind).toBe('collection')
    expect(info.user).toBeUndefined()
  })

  test('extracts work identity, publisher, playback and collection metadata', () => {
    const hit = requiredHit('https://www.bilibili.com/video/BV1GJ411x7h7')
    const info = parsePageHtml(hit, html({
      videoData: {
        bvid: 'BV1GJ411x7h7', aid: 170001, title: '测试视频', desc: '视频简介',
        author: { mid: 123456, name: '发布者' },
        play_url: 'https://cdn.example.com/video.m3u8',
        collection: { ml_id: 'ml654321', title: '测试合集' },
      },
    }))
    expect(info.pageKind).toBe('work')
    expect(info.id).toBe('BV1GJ411x7h7')
    expect(info.title).toBe('测试视频')
    expect(info.desc).toBe('视频简介')
    expect(info.author).toBe('发布者')
    expect(info.playerUrl).toBe('https://cdn.example.com/video.m3u8')
    expect(info.user?.url).toBe('https://space.bilibili.com/123456')
    expect(info.collection).toMatchObject({ id: 'ml654321', name: '测试合集' })
  })

  test('does not borrow a recommended profile when the work author is missing', () => {
    const hit = requiredHit('https://www.bilibili.com/video/BV1GJ411x7h7')
    const info = parsePageHtml(hit, html({
      videoData: { bvid: 'BV1GJ411x7h7', title: '测试视频' },
      recommendation: { mid: 654321, name: '推荐作者', avatar: 'https://img.example.com/recommended.jpg' },
    }))
    expect(info.user).toBeUndefined()
    expect(info.author).toBe('')
  })

  test('does not attach a recommended collection to a work page', () => {
    const hit = requiredHit('https://www.bilibili.com/video/BV1GJ411x7h7')
    const info = parsePageHtml(hit, html({
      videoData: { bvid: 'BV1GJ411x7h7', title: '测试视频' },
      recommendation: { ml_id: 'ml654321', title: '推荐合集' },
    }))
    expect(info.collection).toBeUndefined()
  })

  test('uses publisher homepage links and ignores unrelated playback URLs', () => {
    const hit = requiredHit('https://www.bilibili.com/video/BV1GJ411x7h7')
    const info = parsePageHtml(hit, html({
      videoData: { bvid: 'BV1GJ411x7h7', title: '测试视频', author: { mid: 123456, name: '发布者', url: 'https://space.bilibili.com/123456' } },
      recommended: [{ bvid: 'BVOTHER00001', play_url: 'https://cdn.example.com/other.mp4' }],
    }))
    expect(info.playerUrl).toBeUndefined()
    expect(info.user?.url).toBe('https://space.bilibili.com/123456')
  })

  test('extracts collection metadata and all loaded works', () => {
    const hit = requiredHit('https://space.bilibili.com/123456/lists/ml654321')
    const info = parsePageHtml(hit, html({
      collection: {
        ml_id: 'ml654321', title: '测试合集',
        works: [
          { bvid: 'BV1GJ411x7h7', title: '第一集' },
          { bvid: 'BV17x411w7KC', title: '第二集' },
        ],
      },
    }, '<a href="https://www.bilibili.com/video/BV1GJ411x7h7">第一集</a>'))
    expect(info.pageKind).toBe('collection')
    expect(info.tracks).toEqual([])
    expect(info.collection).toMatchObject({ id: 'ml654321', name: '测试合集' })
    expect(info.works).toHaveLength(2)
    expect(info.works?.map((work) => work.url)).toEqual([
      'https://www.bilibili.com/video/BV1GJ411x7h7',
      'https://www.bilibili.com/video/BV17x411w7KC',
    ])
  })

  test('does not treat the current detail page as collection membership', () => {
    const hit = requiredHit('https://space.bilibili.com/123456/lists/ml654321')
    const info = parsePageHtml(hit, html({
      collection: {
        id: 'ml654321', title: '测试合集', url: hit.canonical,
        works: [{ bvid: 'BV1GJ411x7h7', title: '第一集' }],
      },
    }))
    expect(info.collection?.url).toBe(hit.canonical)
    expect(info.works).toHaveLength(1)
  })

  test('does not attach an unrelated object as collection membership', () => {
    const hit = requiredHit('https://x.com/example/status/1234567890')
    const info = parsePageHtml(hit, html({
      tweet: { id_str: '1234567890', text: '作品正文', title: '作品标题' },
      recommendation: { id: '999999', title: '推荐内容' },
    }))
    expect(info.collection).toBeUndefined()
  })

  test('rejects cross-platform publisher homepage links', () => {
    const hit = requiredHit('https://www.bilibili.com/video/BV1GJ411x7h7')
    const info = parsePageHtml(hit, html({
      videoData: {
        bvid: 'BV1GJ411x7h7', title: '测试视频',
        author: { mid: 123456, name: '发布者', url: 'https://x.com/other-user' },
      },
    }))
    expect(info.user?.url).toBe('https://space.bilibili.com/123456')
  })

  test('keeps explicit nested collection IDs but rejects a work URL as collection URL', () => {
    const hit = requiredHit('https://www.bilibili.com/video/BV1GJ411x7h7')
    const info = parsePageHtml(hit, html({
      videoData: {
        bvid: 'BV1GJ411x7h7', title: '测试视频',
        collection: { id: 'ml654321', title: '测试合集', url: hit.canonical },
      },
    }))
    expect(info.collection).toMatchObject({ id: 'ml654321', name: '测试合集', url: '' })
  })

  test('limits loaded works to the matched collection node', () => {
    const hit = requiredHit('https://x.com/i/lists/123456')
    const info = parsePageHtml(hit, html({
      list: { id: '123456', title: '测试列表', entries: [{ id_str: '111', text: '列表作品' }] },
      recommendation: { id_str: '222', text: '推荐作品' },
    }, '<a href="https://x.com/example/status/111">列表作品</a><a href="https://x.com/example/status/222">推荐作品</a>'))
    expect(info.works?.map((work) => work.id)).toEqual(['111'])
  })

  test('uses collection member IDs to collect works outside the matched node', () => {
    const hit = requiredHit('https://x.com/i/lists/123456')
    const info = parsePageHtml(hit, html({
      list: { id: '123456', title: '测试列表', entries: [{ id_str: '111' }] },
      works: {
        member: { id_str: '111', text: '列表作品' },
        recommended: { id_str: '222', text: '推荐作品' },
      },
    }, '<a href="https://x.com/example/status/111">列表作品</a><a href="https://x.com/example/status/222">推荐作品</a>'))
    expect(info.works?.map((work) => work.id)).toEqual(['111'])
  })

  test('falls back to page-level works when no collection node matches', () => {
    const hit = requiredHit('https://x.com/i/lists/123456')
    const info = parsePageHtml(hit, html({
      loadedWorks: [{ id_str: '111', text: '已加载作品' }],
    }, '<a href="https://x.com/example/status/222">页面作品</a>'))
    expect(info.works?.map((work) => work.id)).toEqual(['111', '222'])
  })

  test('does not invent loaded works on a work page', () => {
    const hit = requiredHit('https://t.me/channel/123')
    const info = parsePageHtml(hit, html({ data_post: 'channel/123', text: '消息' }))
    expect(info.works).toBeUndefined()
    expect(info.pageKind).toBe('work')
  })
})
