import { gm, type GmRequestHandle, type GmRequestOptions } from './gm'

export function gmRequest(options: GmRequestOptions, onHandle?: (handle: GmRequestHandle) => void) {
  return gm.request(options, onHandle)
}

export function versionParts(value: string): number[] {
  return String(value || '')
    .replace(/^v/i, '')
    .split(/[.\-+_]/)
    .map((part) => parseInt(part, 10) || 0)
}

export function compareVersion(a: string, b: string): number {
  const left = versionParts(a)
  const right = versionParts(b)
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i++) {
    const l = left[i] || 0
    const r = right[i] || 0
    if (l > r) return 1
    if (l < r) return -1
  }
  return 0
}

export function isNewer(remote: string, current: string): boolean {
  return compareVersion(remote, current) > 0
}

export function digest(text: string): Promise<string> {
  if (!window.crypto?.subtle || typeof TextEncoder !== 'function') return Promise.resolve('')
  return window.crypto.subtle
    .digest('SHA-256', new TextEncoder().encode(String(text)))
    .then((buffer) =>
      Array.prototype.map
        .call(new Uint8Array(buffer), (byte: number) => ('0' + byte.toString(16)).slice(-2))
        .join(''),
    )
    .catch(() => '')
}
