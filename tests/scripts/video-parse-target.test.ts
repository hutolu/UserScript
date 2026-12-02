import { describe, expect, test } from 'bun:test'
import { platformOf } from '../../scripts/VideoParseExt/src/core/registry'
import {
  PARSE_VARIABLES,
  PARSE_VARIABLE_LABELS,
  createParseVariables,
  directMediaInfo,
  expandParseTemplate,
  playbackUrlFrom,
} from '../../scripts/VideoParseExt/src/core/target'
import { ParseError, type MediaTrack } from '../../scripts/VideoParseExt/src/core/types'

const PAGE = 'https://www.bilibili.com/video/BV1GJ411x7h7'
const PLAYER = 'https://cdn.example.com/video.m3u8?token=a%2Fb'
const MEDIA = 'https://cdn.example.com/video.mp4?token=a%2Fb'

function variables() {
  const hit = platformOf(PAGE)
  const track: MediaTrack = {
    id: 'track',
    kind: 'video',
    url: MEDIA,
    quality: { label: '1080P' },
    watermark: 'none',
    source: 'local',
  }
  return createParseVariables({
    pageUrl: PAGE,
    hit,
    playerUrl: PLAYER,
    track,
    info: { title: '测试视频' },
  })
}

function video(value: {
  currentSrc?: string
  src?: string | null
  sources?: { src?: string | null }[]
}): HTMLVideoElement {
  return {
    currentSrc: value.currentSrc || '',
    getAttribute: (name: string) => name === 'src' ? value.src || null : null,
    querySelectorAll: () => (value.sources || []).map((source) => ({
      getAttribute: (name: string) => name === 'src' ? source.src || null : null,
    })),
  } as unknown as HTMLVideoElement
}

function errorOf(action: () => unknown): ParseError {
  try {
    action()
  } catch (error) {
    expect(error).toBeInstanceOf(ParseError)
    return error as ParseError
  }
  throw new Error('Expected ParseError')
}

describe('parse target variables', () => {
  test('defines a display label for every supported variable', () => {
    expect(PARSE_VARIABLES).toHaveLength(19)
    for (const key of PARSE_VARIABLES) expect(PARSE_VARIABLE_LABELS[key]).toBeTruthy()
  })

  test('maps page, playback, media and platform values', () => {
    expect(variables()).toMatchObject({
      'page.url': PAGE,
      'page.urlEnc': encodeURIComponent(PAGE),
      'page.host': 'bilibili.com',
      'page.path': '/video/BV1GJ411x7h7',
      'player.url': PLAYER,
      'player.urlEnc': encodeURIComponent(PLAYER),
      'media.url': MEDIA,
      'media.urlEnc': encodeURIComponent(MEDIA),
      'media.title': '测试视频',
      'video.id': 'BV1GJ411x7h7',
      'work.id': 'BV1GJ411x7h7',
      'work.url': PAGE,
      'work.playerUrl': PLAYER,
      'platform.id': 'bilibili',
      'platform.name': '哔哩哔哩',
    })
  })

  test('exposes user, work and collection variables from page context', () => {
    const pageUrl = 'https://space.bilibili.com/123456/lists/ml654321'
    const values = createParseVariables({
      pageUrl,
      hit: platformOf(pageUrl),
      info: {
        title: '测试合集',
        user: { id: '123456', name: '作者', bio: '', url: 'https://space.bilibili.com/123456' },
        collection: { id: 'ml654321', name: '测试合集', url: pageUrl },
      },
    })
    expect(values).toMatchObject({
      'page.path': '/123456/lists/ml654321',
      'video.id': 'ml654321',
      'user.id': '123456',
      'user.url': 'https://space.bilibili.com/123456',
      'collection.id': 'ml654321',
      'collection.url': pageUrl,
    })
  })

  test('expands variables inside templates and reports invalid values', () => {
    const values = variables()
    expect(expandParseTemplate('id=<video.id>&src=<media.urlEnc>', values))
      .toBe('id=BV1GJ411x7h7&src=' + encodeURIComponent(MEDIA))
    expect(errorOf(() => expandParseTemplate('<unknown>', values)).code).toBe('unsupported')
    expect(errorOf(() => expandParseTemplate('<player.url>', { ...values, 'player.url': '' })).code).toBe('notfound')
  })

  test('reads playback URLs in currentSrc, src, child source order', () => {
    expect(playbackUrlFrom([
      video({ currentSrc: PLAYER, src: 'https://cdn.example.com/fallback.mp4' }),
    ])).toBe(PLAYER)
    expect(playbackUrlFrom([
      video({ src: 'https://cdn.example.com/source.mp4' }),
    ])).toBe('https://cdn.example.com/source.mp4')
    expect(playbackUrlFrom([
      video({ sources: [{ src: PLAYER }] }),
    ])).toBe(PLAYER)
    expect(playbackUrlFrom([video({ src: 'blob:https://example.com/video' })])).toBe('')
  })
})

describe('direct media targets', () => {
  test('normalizes MP4, HLS, DASH, audio and image links', () => {
    const samples = [
      ['https://cdn.example.com/video.mp4', 'video'],
      ['https://cdn.example.com/video.m3u8', 'video'],
      ['https://cdn.example.com/video.mpd', 'video'],
      ['https://cdn.example.com/video?format=dash', 'video'],
      ['https://cdn.example.com/audio.m4a', 'audio'],
      ['https://cdn.example.com/photo.jpg', 'image'],
    ] as const
    for (const [url, kind] of samples) {
      const result = directMediaInfo(url, { pageUrl: PAGE, hit: platformOf(PAGE), title: '当前视频' })
      expect(result?.tracks[0].kind).toBe(kind)
      expect(result?.tracks[0].url).toBe(url)
      expect(result?.tracks[0].headers?.Referer).toBe('https://www.bilibili.com/')
      expect(result?.id).toBe('BV1GJ411x7h7')
      expect(result?.fetchedBy).toBe('local')
    }
  })

  test('does not treat platform pages or unsupported links as direct media', () => {
    expect(directMediaInfo(PAGE, { pageUrl: PAGE, hit: platformOf(PAGE) })).toBeNull()
    expect(directMediaInfo('https://example.com/page', { pageUrl: PAGE, hit: platformOf(PAGE) })).toBeNull()
    expect(errorOf(() => directMediaInfo(MEDIA, { pageUrl: 'https://example.com/', hit: null })).code)
      .toBe('unsupported')
  })
})
