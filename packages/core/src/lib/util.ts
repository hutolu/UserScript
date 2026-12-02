import { gmRequest } from './net'
import { readValue as storageRead, writeValue as storageWrite } from './storage'

export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function readValue<T>(key: string, fallback: T): T {
  return storageRead(key, fallback)
}

export function writeValue(key: string, value: unknown): void {
  storageWrite(key, value)
}

export function lastSegment(pathname: string): string {
  const parts = String(pathname || '').split('/').filter(Boolean)
  return parts.length ? safeDecode(parts[parts.length - 1]) : ''
}

export function dirOf(path: string): string {
  const parts = String(path || '').replace(/^\/+/, '').split('/')
  parts.pop()
  return parts.join('/')
}

export function hostOf(value: string): string {
  const match = /^https?:\/\/([^/?#]+)/i.exec(String(value || ''))
  if (match) return match[1].replace(/^[^@]*@/, '')
  return String(value || '').replace(/^[a-z]+:\/\//i, '').split('/')[0] || ''
}

export function isHttpUrl(value: unknown): boolean {
  return typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim())
}

export function formatSize(bytes: unknown): string {
  const n = Number(bytes)
  if (!Number.isFinite(n) || n < 0) return ''
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = n
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return (i === 0 ? Math.round(value) : Math.round(value * 10) / 10) + ' ' + units[i]
}

export function normalizeDigest(value: unknown): string {
  return String(value || '').trim().replace(/^sha256:/i, '')
}

function legacyCopy(text: string): void {
  const area = document.createElement('textarea')
  area.readOnly = true
  area.style.cssText = 'position:fixed;top:-1000px;opacity:0'
  area.value = text
  document.body.append(area)
  area.select()
  try {
    document.execCommand('copy')
  } catch {
    /* 忽略 */
  }
  area.remove()
}

export function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).catch(() => legacyCopy(text))
  }
  legacyCopy(text)
  return Promise.resolve()
}

export function insertAtCursor(input: HTMLInputElement | HTMLTextAreaElement | null, text: string): void {
  if (!input) return
  const start = input.selectionStart == null ? input.value.length : input.selectionStart
  const end = input.selectionEnd == null ? start : input.selectionEnd
  input.setRangeText(text, start, end, 'end')
}

const imageCache = new Map<string, Promise<string>>()

export function imageDataUrl(url: string): Promise<string> {
  const key = String(url || '')
  if (imageCache.has(key)) return imageCache.get(key)!
  const task = gmRequest({
    method: 'GET',
    url: key,
    timeout: 15000,
    responseType: 'arraybuffer',
    headers: { Accept: 'image/webp,image/*,*/*' },
  }).then((res) => {
    const status = Number(res && res.status) || 0
    if (status < 200 || status >= 300) throw new Error('HTTP ' + status)
    const body = res && res.response
    const headers = String((res && res.responseHeaders) || '')
    const typeMatch = /content-type:\s*([^;\r\n]+)/i.exec(headers)
    const blob = body instanceof Blob ? body : new Blob([body as BlobPart], { type: typeMatch ? typeMatch[1].trim() : 'image/webp' })
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('read'))
          return
        }
        resolve(reader.result)
      }
      reader.onerror = () => reject(new Error('read'))
      reader.readAsDataURL(blob)
    })
  })
  imageCache.set(key, task)
  task.catch(() => imageCache.delete(key))
  return task
}

export function bindImage(img: HTMLImageElement | null, url: string, onFail?: () => void): void {
  const fail = () => {
    if (typeof onFail === 'function') onFail()
  }
  if (!img || !url) {
    fail()
    return
  }
  // 重复绑定同一 img：先撤掉上一轮的 error 监听，否则旧闭包会用旧 URL 重试或提前 fail
  const controller = new AbortController()
  const previous = (img as unknown as { __htlBindAbort?: AbortController }).__htlBindAbort
  if (previous && typeof previous.abort === 'function') previous.abort()
  ;(img as unknown as { __htlBindAbort?: AbortController }).__htlBindAbort = controller
  let cross = false
  try {
    const target = new URL(url, location.href)
    cross = /^https?:$/.test(target.protocol) && target.origin !== location.origin
  } catch {
    cross = false
  }
  if (cross) {
    imageDataUrl(url)
      .then((data) => {
        img.src = data
      })
      .catch(() => {
        img.addEventListener('error', fail, { once: true, signal: controller.signal })
        img.src = url
      })
    return
  }
  let retried = false
  img.addEventListener(
    'error',
    () => {
      if (retried) {
        fail()
        return
      }
      retried = true
      imageDataUrl(url)
        .then((data) => {
          img.src = data
        })
        .catch(fail)
    },
    { signal: controller.signal },
  )
  img.src = url
}

let CRC_TABLE: Uint32Array | null = null

function crcTable(): Uint32Array {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let c = i
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      CRC_TABLE[i] = c >>> 0
    }
  }
  return CRC_TABLE
}

export function crc32Bytes(bytes: Uint8Array): number {
  const table = crcTable()
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function crc32(value: unknown): string {
  const bytes = new TextEncoder().encode(String(value == null ? '' : value))
  return crc32Bytes(bytes).toString(16).toUpperCase().padStart(8, '0')
}

export const util = {
  safeDecode,
  lastSegment,
  dirOf,
  hostOf,
  isHttpUrl,
  formatSize,
  normalizeDigest,
  readValue,
  writeValue,
  crc32,
  crc32Bytes,
  imageDataUrl,
  bindImage,
  copyText,
  insertAtCursor,
}
