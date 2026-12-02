import { copyText } from '@hutolu/core'
import { createHttp, statusError, type HttpTransport } from './http'
import { fileNameFor, type FileNameInfo } from './media'
import { loadPrefs, type Prefs } from './prefs'
import { ParseError } from './types'
import type { MediaTrack } from './types'

export const MAX_DOWNLOAD_BYTES = 512 * 1024 * 1024
export type DownloadProgress = (loaded: number, total: number) => void

export type FetchTrackOptions = {
  signal?: AbortSignal
  onProgress?: DownloadProgress
  timeout?: number
  retry?: number
  transport?: HttpTransport
}

export type DownloadTrackOptions = FetchTrackOptions & {
  info?: FileNameInfo
  filename?: string
  template?: string
  mode?: Prefs['downloadMode']
}

const MIME_TYPES: Record<MediaTrack['kind'], string> = {
  video: 'video/mp4',
  audio: 'audio/mpeg',
  image: 'image/jpeg',
}

export function isStreamPlaylist(track: MediaTrack | string): boolean {
  const value = typeof track === 'string' ? track : track.url
  try {
    const url = new URL(value)
    return /\.(?:m3u8|mpd)$/i.test(url.pathname)
      || /^(?:m3u8|applempegurl|mpd|dash)$/i.test(url.searchParams.get('format') || '')
  } catch {
    return /\.(?:m3u8|mpd)(?:[?#]|$)/i.test(value)
  }
}

function responseType(headers: Record<string, string>, track: MediaTrack): string {
  const header = headers['content-type'] || ''
  return header.split(';', 1)[0].trim() || MIME_TYPES[track.kind]
}

function tooLarge(): Error {
  return new Error('文件超过 512MB 上限，请复制直链后使用其他工具下载')
}

/** GM 二进制请求，带进度、取消与 512MB 上限保护。 */
export async function fetchTrack(track: MediaTrack, options: FetchTrackOptions = {}): Promise<Blob> {
  let target: URL
  try {
    target = new URL(track.url)
  } catch {
    throw new ParseError('parse', '直链格式不正确')
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') throw new ParseError('parse', '仅支持 HTTP(S) 直链')
  if (isStreamPlaylist(track)) throw new ParseError('unsupported', '播放列表不支持直接下载，请复制或打开链接')
  if (options.signal?.aborted) throw new ParseError('canceled', '已取消')
  const controller = new AbortController()
  let overflow = false
  const onAbort = () => controller.abort()
  options.signal?.addEventListener('abort', onAbort, { once: true })
  const onProgress = (loaded: number, total: number) => {
    if (loaded > MAX_DOWNLOAD_BYTES || total > MAX_DOWNLOAD_BYTES) {
      overflow = true
      controller.abort()
    }
    options.onProgress?.(loaded, total)
  }
  try {
    const http = createHttp({ timeout: options.timeout ?? 180000, retry: options.retry ?? 0 }, options.transport)
    const result = await http.binary(track.url, {
      headers: track.headers,
      signal: controller.signal,
      onProgress,
    })
    if (result.status < 200 || result.status >= 300) throw statusError(result.status)
    const declared = Number(result.headers['content-length'] || 0)
    if (declared > MAX_DOWNLOAD_BYTES) throw tooLarge()
    const data: unknown = result.data
    let blob: Blob
    if (data instanceof Blob) blob = data
    else if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) blob = new Blob([data as BlobPart])
    else throw new Error('下载响应为空')
    if (blob.size > MAX_DOWNLOAD_BYTES) throw tooLarge()
    const typed = blob.type ? blob : new Blob([blob], { type: responseType(result.headers, track) })
    options.onProgress?.(typed.size, declared || typed.size)
    return typed
  } catch (error) {
    if (overflow && !options.signal?.aborted) throw tooLarge()
    throw error
  } finally {
    options.signal?.removeEventListener('abort', onAbort)
  }
}

export function saveBlob(data: BlobPart, filename: string, type = 'application/octet-stream'): void {
  const blob = new Blob([data], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'download'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function openExternal(url: string): void {
  const target = new URL(url)
  if (target.protocol !== 'http:' && target.protocol !== 'https:') throw new Error('仅支持打开 HTTP(S) 链接')
  const open = (globalThis as { GM_openInTab?: (value: string) => unknown }).GM_openInTab
  if (typeof open === 'function') open(target.href)
  else if (typeof window !== 'undefined') window.open(target.href, '_blank', 'noopener,noreferrer')
}

export async function copyLink(track: MediaTrack | string): Promise<void> {
  const url = typeof track === 'string' ? track : track.url
  if (!url) throw new Error('链接为空')
  await copyText(url)
}

export async function downloadTrack(track: MediaTrack, options: DownloadTrackOptions = {}): Promise<void> {
  const prefs = loadPrefs()
  const mode = options.mode || prefs.downloadMode
  if (mode === 'tab') {
    openExternal(track.url)
    return
  }
  if (isStreamPlaylist(track)) throw new ParseError('unsupported', '播放列表不支持直接下载，请复制或打开链接')
  if (track.expiresAt && track.expiresAt <= Date.now()) throw new ParseError('expired', '直链已过期，请重新解析')
  const filename = options.filename || fileNameFor(options.info || {}, track, options.template ?? prefs.fileName)
  const blob = await fetchTrack(track, options)
  saveBlob(blob, filename, blob.type || MIME_TYPES[track.kind])
}
