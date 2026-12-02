import { describe, expect, test } from 'bun:test'
import type { HttpClient, HttpOptions, HttpResult } from '../../scripts/VideoParseExt/src/core/http'
import { ParseError } from '../../scripts/VideoParseExt/src/core/types'
import { parseSyndicationTweet, syndicationToken, twitterAdapter } from '../../scripts/VideoParseExt/src/platforms/twitter'

const target = {
  id: '1748652916781908096',
  url: 'https://twitter.com/example/status/1748652916781908096',
  canonical: 'https://x.com/i/status/1748652916781908096',
}

function fakeHttp(handler: (options: HttpOptions) => Promise<HttpResult> | HttpResult): HttpClient {
  return {
    defaults: { timeout: 12000, retry: 0, ua: 'test' },
    async request(options) {
      return handler(options)
    },
    async text(url, options = {}) {
      return (await this.request({ ...options, url })).text
    },
    async json<T>(url: string, options: Omit<HttpOptions, 'url'> = {}) {
      return JSON.parse((await this.request({ ...options, url })).text) as T
    },
    binary(url, options = {}) {
      return this.request({ ...options, url, responseType: 'arraybuffer' })
    },
  }
}

function response(text: string): HttpResult {
  return { status: 200, url: target.canonical, headers: {}, text, data: null }
}

const payload = {
  id_str: target.id,
  full_text: 'Video, GIF and photo',
  created_at: 'Tue May 28 19:00:00 +0000 2024',
  user: {
    name: 'Example',
    screen_name: 'example',
    profile_image_url_https: 'https://pbs.twimg.com/profile_images/avatar.jpg',
  },
  favorite_count: 12,
  retweet_count: 3,
  reply_count: 2,
  mediaDetails: [
    {
      type: 'video',
      media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/cover.jpg',
      video_info: {
        variants: [
          { content_type: 'application/x-mpegURL', bitrate: 9000000, url: 'https://video.twimg.com/master.m3u8' },
          { content_type: 'video/mp4', bitrate: 256000, url: 'https://video.twimg.com/low.mp4' },
          { content_type: 'video/mp4', bitrate: 2176000, url: 'https://video.twimg.com/high.mp4' },
        ],
      },
    },
    {
      type: 'animated_gif',
      media_url_https: 'https://pbs.twimg.com/tweet_video_thumb/gif.jpg',
      video_info: {
        variants: [
          { content_type: 'video/mp4', bitrate: 480000, url: 'https://video.twimg.com/animated.mp4' },
        ],
      },
    },
    {
      type: 'photo',
      media_url_https: 'https://pbs.twimg.com/media/photo.jpg?format=jpg&name=small',
    },
  ],
}

describe('Twitter syndication', () => {
  test('locks the original token algorithm to known tweet IDs', () => {
    expect(syndicationToken('20')).toBe('6dq1a2xwd9')
    expect(syndicationToken(target.id)).toBe('48ljzhenb9f')
  })

  test('selects highest-bitrate MP4, excludes HLS and marks animated GIF', () => {
    const info = parseSyndicationTweet(target, payload)
    expect(info.kind).toBe('mixed')
    expect(info.groups.map((group) => group.label)).toEqual(['视频 1/3', '动图 2/3', '图片 3/3'])
    expect(info.tracks.map((track) => track.url)).toEqual([
      'https://video.twimg.com/high.mp4',
      'https://video.twimg.com/animated.mp4',
      'https://pbs.twimg.com/media/photo.jpg?format=jpg&name=orig',
    ])
    expect(info.tracks[0].quality.bitrate).toBe(2176000)
    expect(info.tracks.some((track) => /m3u8/i.test(track.url))).toBe(false)
    expect(info.tracks[1].quality.label).toContain('无音轨')
    expect(info.notice).toContain('动图')
    expect(info.author).toBe('Example (@example)')
    expect(info.cover).toBe('https://pbs.twimg.com/ext_tw_video_thumb/cover.jpg')
  })

  test('adapter calls the official endpoint with token and fixed browser headers', async () => {
    let requested = ''
    const http = fakeHttp((options) => {
      requested = options.url
      expect(options.ua).toContain('Windows NT 10.0')
      expect(options.referer).toBe('https://x.com/')
      return response(JSON.stringify(payload))
    })
    const info = await twitterAdapter.parse(target, { http })
    expect(requested).toContain('/tweet-result?id=' + target.id)
    expect(requested).toContain('&lang=en&token=48ljzhenb9f')
    expect(info.tracks).toHaveLength(3)
  })

  test('falls back to HTML meta when syndication is unavailable', async () => {
    const http = fakeHttp((options) => {
      if (options.url.includes('cdn.syndication.twimg.com')) {
        return { status: 503, url: options.url, headers: {}, text: '', data: null }
      }
      return response(`<html><head>
        <meta property="og:title" content="HTML tweet">
        <meta property="og:video" content="https://video.twimg.com/html.mp4">
      </head></html>`)
    })
    const info = await twitterAdapter.parse(target, { http })
    expect(info.tracks[0].url).toBe('https://video.twimg.com/html.mp4')
    expect(info.title).toBe('HTML tweet')
  })

  test('throws ParseError instead of returning an empty result', async () => {
    const http = fakeHttp(() => response('<html><body>login</body></html>'))
    await expect(twitterAdapter.parse(target, { http })).rejects.toBeInstanceOf(ParseError)
  })
})
