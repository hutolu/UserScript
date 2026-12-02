import { describe, expect, test } from 'bun:test'
import type { HttpClient, HttpOptions, HttpResult } from '../../scripts/VideoParseExt/src/core/http'
import { ParseError } from '../../scripts/VideoParseExt/src/core/types'
import { parseTelegramEmbed, telegramAdapter } from '../../scripts/VideoParseExt/src/platforms/telegram'

const target = {
  id: 'durov/1234',
  url: 'https://t.me/durov/1234',
  canonical: 'https://t.me/durov/1234',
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

function response(text: string, url = target.canonical): HttpResult {
  return { status: 200, url, headers: {}, text, data: null }
}

const embed = `<html><body>
<div class="tgme_widget_message_wrap" data-post="durov/1234">
  <div class="tgme_widget_message">
    <div class="tgme_widget_message_owner">Durov</div>
    <div class="tgme_widget_message_text">Telegram sample &amp; cover</div>
    <div class="tgme_widget_message_video_wrap">
      <video src="https://cdn1.telesco.pe/file/sample.mp4" data-duration="42"></video>
    </div>
    <div class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn1.telesco.pe/file/cover_thumb.jpg')"></div>
    <div class="tgme_widget_message_photo_wrap" style="background-image:url('https://cdn1.telesco.pe/file/photo_thumb.jpg?size=m')"></div>
    <time datetime="2024-05-28T19:00:00+00:00"></time>
  </div>
</div>
</body></html>`

describe('Telegram embed', () => {
  test('extracts video, cover and original photo with required Referer', () => {
    const info = parseTelegramEmbed(target, embed)
    expect(info.kind).toBe('mixed')
    expect(info.title).toBe('Telegram sample & cover')
    expect(info.author).toBe('Durov')
    expect(info.duration).toBe(42)
    expect(info.cover).toBe('https://cdn1.telesco.pe/file/cover_thumb.jpg')
    expect(info.tracks.map((track) => track.url)).toEqual([
      'https://cdn1.telesco.pe/file/sample.mp4',
      'https://cdn1.telesco.pe/file/photo.jpg?size=orig',
    ])
    expect(info.tracks.every((track) => track.headers?.Referer === 'https://t.me/')).toBe(true)
    expect(info.groups.map((group) => group.label)).toEqual(['视频 1/2', '图片 2/2'])
  })

  test('supports data-src videos and ?size=orig photo fallback', () => {
    const html = `<div class="tgme_widget_message_video_wrap">
      <video data-src="https://cdn2.telesco.pe/file/data-src.mp4"></video>
      </div><div class="tgme_widget_message_video_thumb" style="background-image:url(https://cdn2.telesco.pe/cover.jpg)"></div>
      <div class="tgme_widget_message_photo_wrap" style="background-image:url('https://cdn2.telesco.pe/file/original.jpg')"></div>`
    const info = parseTelegramEmbed(target, html)
    expect(info.tracks[0].url).toBe('https://cdn2.telesco.pe/file/data-src.mp4')
    expect(info.tracks[1].url).toBe('https://cdn2.telesco.pe/file/original.jpg?size=orig')
    expect(info.cover).toBe('https://cdn2.telesco.pe/cover.jpg')
  })

  test('private t.me/c links fail with login before any request', async () => {
    let calls = 0
    const http = fakeHttp(() => {
      calls += 1
      return response('')
    })
    const promise = telegramAdapter.parse(
      { id: 'c/123456/78', url: 'https://t.me/c/123456/78', canonical: 'https://t.me/c/123456/78' },
      { http },
    )
    await expect(promise).rejects.toMatchObject({ name: 'ParseError', code: 'login' })
    expect(calls).toBe(0)
  })

  test('falls back to the public channel stream and keeps headers', async () => {
    const urls: string[] = []
    const http = fakeHttp((options) => {
      urls.push(options.url)
      expect(options.referer).toBe('https://t.me/')
      if (options.url.includes('?embed=1')) return { status: 404, url: options.url, headers: {}, text: '', data: null }
      return response(embed, 'https://t.me/s/durov')
    })
    const info = await telegramAdapter.parse(target, { http })
    expect(urls[0]).toBe('https://t.me/durov/1234?embed=1&mode=tme')
    expect(urls[1]).toBe('https://t.me/s/durov')
    expect(info.tracks[0].headers?.Referer).toBe('https://t.me/')
  })

  test('missing media throws ParseError rather than an empty shell', async () => {
    const http = fakeHttp(() => response('<html><body>no media</body></html>'))
    await expect(telegramAdapter.parse(target, { http })).rejects.toBeInstanceOf(ParseError)
  })
})
