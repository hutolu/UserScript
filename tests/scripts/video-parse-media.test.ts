import { describe, expect, it } from 'bun:test'
import {
  deWatermark,
  dedupeTracks,
  fileNameFor,
  groupTracks,
  isWatermarked,
  normalizeMediaInfo,
  pickBest,
  readExpiry,
  sortTracks,
} from '../../scripts/VideoParseExt/src/core/media'
import type { MediaInfo, MediaTrack } from '../../scripts/VideoParseExt/src/core/types'

function track(overrides: Partial<MediaTrack> = {}): MediaTrack {
  return {
    id: 'track',
    kind: 'video',
    url: 'https://cdn.example.com/video.mp4',
    quality: { label: '1080P', height: 1080 },
    watermark: 'none',
    source: 'local',
    ...overrides,
  }
}

function info(overrides: Partial<MediaInfo> = {}): MediaInfo {
  return {
    platform: 'douyin',
    platformName: '抖音',
    category: 'short',
    kind: 'video',
    id: '123',
    title: '测试视频',
    author: '测试作者',
    avatar: '',
    cover: '',
    desc: '',
    duration: 0,
    publishedAt: 0,
    pageUrl: 'https://www.douyin.com/video/123',
    canonicalUrl: 'https://www.douyin.com/video/123',
    groups: [],
    tracks: [],
    stats: { play: 0, like: 0, comment: 0, share: 0 },
    notice: '',
    fetchedBy: 'local',
    fetchedAt: 0,
    ...overrides,
  }
}

describe('media watermark handling', () => {
  it('only applies known replacements and is idempotent', () => {
    const url = 'https://cdn.example.com/video/playwm/abc?watermark=1&token=keep&foo=a%2Fb'
    const expected = 'https://cdn.example.com/video/play/abc?watermark=0&token=keep&foo=a%2Fb'
    expect(deWatermark(url, 'douyin')).toBe(expected)
    expect(deWatermark(expected, 'douyin')).toBe(expected)
    expect(isWatermarked(url)).toBe(true)
    expect(isWatermarked(expected)).toBe(false)
    expect(isWatermarked('https://cdn.example.com/play?watermark=10')).toBe(false)
  })
})

describe('media track selection', () => {
  it('dedupes direct links and sorts video quality descending', () => {
    const url = 'https://cdn.example.com/shared.mp4'
    const low = track({ id: 'low', url, quality: { label: '720P', height: 720 }, watermark: 'maybe' })
    const high = track({ id: 'high', url, quality: { label: '1080P', height: 1080 } })
    const standard = track({ id: 'standard', url: 'https://cdn.example.com/480.mp4', quality: { label: '480P', height: 480 } })
    const unique = dedupeTracks([low, standard, high])
    expect(unique.map((item) => item.id)).toEqual(['high', 'standard'])
    expect(sortTracks(unique).map((item) => item.id)).toEqual(['high', 'standard'])
  })

  it('keeps images in place and does not mix separate groups', () => {
    const firstImage = track({ id: 'image-1', kind: 'image', url: 'https://cdn.example.com/1.jpg' })
    const secondImage = track({ id: 'image-2', kind: 'image', url: 'https://cdn.example.com/2.jpg', quality: { label: '原画' } })
    const low = track({ id: '720', quality: { label: '720P', height: 720 } })
    const high = track({ id: '1080', quality: { label: '1080P', height: 1080 } })
    expect(sortTracks([firstImage, low, secondImage, high]).map((item) => item.id))
      .toEqual(['image-1', '1080', 'image-2', '720'])

    const grouped = [
      track({ id: 'g1-low', group: { id: 'g1', label: '视频 1', kind: 'video', index: 1 }, quality: { label: '720P', height: 720 } }),
      track({ id: 'g2-high', group: { id: 'g2', label: '视频 2', kind: 'video', index: 2 }, quality: { label: '1080P', height: 1080 } }),
      track({ id: 'g1-high', group: { id: 'g1', label: '视频 1', kind: 'video', index: 1 }, quality: { label: '1080P', height: 1080 } }),
    ]
    expect(sortTracks(grouped).map((item) => item.id)).toEqual(['g1-high', 'g2-high', 'g1-low'])
  })

  it('honors quality, audio and watermark preferences', () => {
    const tracks = [
      track({ id: '1080-watermarked', quality: { label: '1080P', height: 1080 }, watermark: 'maybe' }),
      track({ id: '720-clean', quality: { label: '720P', height: 720 } }),
      track({ id: 'audio', kind: 'audio', quality: { label: '128K', bitrate: 128000 } }),
    ]
    expect(pickBest(tracks)?.id).toBe('720-clean')
    expect(pickBest(tracks, { preferNoWatermark: false })?.id).toBe('1080-watermarked')
    expect(pickBest(tracks, '720', false)?.id).toBe('720-clean')
    expect(pickBest(tracks, 'audio')?.id).toBe('audio')
    expect(pickBest(tracks.filter((item) => item.kind !== 'audio'), 'audio')).toBeNull()
    expect(pickBest([])).toBeNull()
  })
})

describe('media grouping', () => {
  it('uses one implicit group for a single media work', () => {
    expect(groupTracks([track()])).toEqual([{ id: 'default', label: '视频', kind: 'video', index: 1 }])
    expect(groupTracks([track({ id: 'a' }), track({ id: 'b', quality: { label: '720P' } })])).toHaveLength(1)
  })

  it('labels four video groups as 1/4 through 4/4', () => {
    const tracks = Array.from({ length: 4 }, (_, index) => track({
      id: `video-${index + 1}`,
      url: `https://cdn.example.com/${index + 1}.mp4`,
      group: { id: `group-${index + 1}`, label: `视频 ${index + 1}`, kind: 'video', index: index + 1 },
    }))
    expect(groupTracks(tracks)).toEqual(Array.from({ length: 4 }, (_, index) => ({
      id: `group-${index + 1}`,
      label: `视频 ${index + 1}/4`,
      kind: 'video',
      index: index + 1,
    })))
  })
})

describe('media filenames and expiry', () => {
  it('cleans forbidden characters and emoji while adding the right extension', () => {
    const media = info({ title: 'A/B:C*D?E"F<G>H|I 😀', author: '作者' })
    expect(fileNameFor(media, track())).toBe('作者-A_B_C_D_E_F_G_H_I.mp4')
    expect(fileNameFor(media, track({ kind: 'image', url: 'https://cdn.example.com/photo.png?token=1' }), '{title}-{quality}'))
      .toBe('A_B_C_D_E_F_G_H_I-1080P.png')
    expect(fileNameFor({ title: 'CON' }, track())).toBe('_CON.mp4')
  })

  it('reads second, millisecond and ISO expiry values', () => {
    expect(readExpiry('https://cdn.example.com/a.mp4?expires=1700000000')).toBe(1700000000000)
    expect(readExpiry('https://cdn.example.com/a.mp4?expiresAt=1700000000000')).toBe(1700000000000)
    expect(readExpiry('https://cdn.example.com/a.mp4?expires_at=1700000000')).toBe(1700000000000)
    expect(readExpiry('https://cdn.example.com/a.mp4?deadline=2024-01-01T00%3A00%3A00Z')).toBe(Date.parse('2024-01-01T00:00:00Z'))
    expect(readExpiry('https://cdn.example.com/a.mp4?token=1700000000')).toBe(0)
    expect(readExpiry('https://cdn.example.com/a.mp4?expires=invalid')).toBe(0)
  })
})

describe('normalizeMediaInfo', () => {
  it('normalizes tracks, expiry, groups and metadata without losing unknown query parameters', () => {
    const result = normalizeMediaInfo({
      platform: 'twitter',
      title: '推文视频',
      pageUrl: 'https://x.com/i/status/123',
      tracks: [
        track({
          id: 'watermarked',
          url: 'https://cdn.example.com/playwm/1?watermark=1&token=keep',
          quality: { label: '720P', height: 720 },
          watermark: 'maybe',
          source: undefined,
        }),
        track({
          id: 'clean',
          url: 'https://cdn.example.com/play/1?token=keep',
          quality: { label: '1080P', height: 1080 },
          expiresAt: 1700000000,
          source: undefined,
        }),
        track({
          id: 'photo',
          kind: 'image',
          url: 'https://cdn.example.com/photo.jpg',
          group: { id: 'photo-1', label: '图片 1', kind: 'image', index: 1 },
        }),
      ],
    }, { id: '123', fetchedBy: 'remote' })
    expect(result.tracks).toHaveLength(2)
    expect(result.tracks[0].url).toBe('https://cdn.example.com/play/1?token=keep')
    expect(result.tracks[0].watermark).toBe('none')
    expect(result.tracks[0].expiresAt).toBe(1700000000000)
    expect(result.tracks[0].source).toBe('remote')
    expect(result.kind).toBe('mixed')
    expect(result.groups.map((group) => group.label)).toEqual(['视频 1/2', '图片 2/2'])
    expect(result.id).toBe('123')
    expect(result.fetchedBy).toBe('remote')
  })
})
