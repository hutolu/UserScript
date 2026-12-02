import type { Target } from './types'

export type TreeEntry = {
  name: string
  path: string
  type: 'file' | 'directory'
}

const CACHE_MS = 5 * 60 * 1000
const CACHE_LIMIT = 24
const cache = new Map<string, { at: number; entries: TreeEntry[] }>()
const inFlight = new Map<string, Promise<TreeEntry[]>>()

function normalizeDir(value: string): string {
  return String(value || '').replace(/^\/+|\/+$/g, '')
}

function parentOf(pathname: string): string {
  const parts = String(pathname || '').split('/').filter(Boolean)
  parts.pop()
  return parts.join('/')
}

function cleanName(value: string): string {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function sortEntries(entries: TreeEntry[]): TreeEntry[] {
  return [...entries].sort((left, right) => {
    if (left.type !== right.type) return left.type === 'directory' ? -1 : 1
    return left.name.localeCompare(right.name, 'zh-CN')
  })
}

function collectItemArrays(node: unknown, result: unknown[][], depth = 0, count = { value: 0 }) {
  if (depth > 12 || count.value > 8000 || !node || typeof node !== 'object') return
  count.value++
  if (Array.isArray(node)) {
    if (
      node.length &&
      node.every(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof (item as { name?: unknown }).name === 'string' &&
          typeof (item as { path?: unknown }).path === 'string',
      )
    ) {
      result.push(node)
    }
    node.forEach((item) => collectItemArrays(item, result, depth + 1, count))
    return
  }
  Object.values(node as Record<string, unknown>).forEach((value) =>
    collectItemArrays(value, result, depth + 1, count),
  )
}

function entriesFromJson(html: string, dirPath: string): TreeEntry[] {
  const scripts = [
    ...html.matchAll(
      /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi,
    ),
  ]
  const dir = normalizeDir(dirPath)
  let best: TreeEntry[] = []
  for (const match of scripts) {
    let data: unknown
    try {
      data = JSON.parse(match[1])
    } catch {
      continue
    }
    const arrays: unknown[][] = []
    collectItemArrays(data, arrays)
    for (const items of arrays) {
      const entries = items
        .map((item) => {
          const value = item as {
            name?: unknown
            path?: unknown
            contentType?: unknown
          }
          const pathname = String(value.path || '').replace(/^\/+|\/+$/g, '')
          if (!pathname || parentOf(pathname) !== dir) return null
          const type = value.contentType === 'directory' ? 'directory' : 'file'
          return {
            name: String(value.name || pathname.split('/').pop() || ''),
            path: pathname,
            type,
          } as TreeEntry
        })
        .filter((entry): entry is TreeEntry => !!entry)
      if (entries.length > best.length) best = entries
    }
  }
  return sortEntries(best)
}

function entriesFromAnchors(html: string, target: Target): TreeEntry[] {
  const dir = normalizeDir(target.dirPath)
  const ref = String(target.ref || '')
  const entries: TreeEntry[] = []
  const seen = new Set<string>()
  for (const match of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = match[1].replace(/&amp;/g, '&')
    let url: URL
    try {
      url = new URL(href, target.pageUrl || location.href)
    } catch {
      continue
    }
    const seg = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
    if (seg.length < 5) continue
    const kind = seg[2]
    if (kind !== 'blob' && kind !== 'tree') continue
    const refIndex = 3
    const rest = seg.slice(refIndex + 1)
    if (!ref || seg[refIndex] !== ref) continue
    const dirParts = dir ? dir.split('/') : []
    if (dirParts.length && rest.length !== dirParts.length + 1) continue
    if (dirParts.some((part, index) => rest[index] !== part)) continue
    const name = rest[rest.length - 1]
    const pathname = [...dirParts, name].join('/')
    if (!name || seen.has(pathname)) continue
    seen.add(pathname)
    entries.push({
      name: cleanName(match[2]) || name,
      path: pathname,
      type: kind === 'tree' ? 'directory' : 'file',
    })
  }
  return sortEntries(entries)
}

export function parseTreeHtml(html: string, target: Target): TreeEntry[] {
  const fromJson = entriesFromJson(html, target.dirPath)
  if (fromJson.length) return fromJson
  const fromAnchors = entriesFromAnchors(html, target)
  if (fromAnchors.length) return fromAnchors
  return []
}

export function treePageUrl(target: Target): string {
  if (target.pageUrl) return target.pageUrl
  const ref = encodeURIComponent(target.ref || 'HEAD')
  const dir = normalizeDir(target.dirPath)
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')
  return (
    'https://github.com/' +
    target.owner +
    '/' +
    target.repo +
    '/tree/' +
    ref +
    (dir ? '/' + dir : '')
  )
}

export function rawFileUrl(target: Target, pathname: string): string {
  const ref = encodeURIComponent(target.ref || 'HEAD')
  const path = normalizeDir(pathname)
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')
  return 'https://github.com/' + target.owner + '/' + target.repo + '/raw/' + ref + '/' + path
}

export async function loadTree(target: Target): Promise<TreeEntry[]> {
  const url = treePageUrl(target)
  const key = url + '\u0000' + normalizeDir(target.dirPath)
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.entries
  const pending = inFlight.get(key)
  if (pending) return pending

  const request = (async () => {
    const response = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    const html = await response.text()
    const login = /<title>\s*Sign in to GitHub/i.test(html)
    const entries = parseTreeHtml(html, target)
    if (!entries.length && login) throw new Error('无法读取目录内容')
    cache.set(key, { at: Date.now(), entries })
    if (cache.size > CACHE_LIMIT) {
      const oldest = [...cache.entries()].sort((left, right) => left[1].at - right[1].at)[0]
      if (oldest) cache.delete(oldest[0])
    }
    return entries
  })()

  inFlight.set(key, request)
  try {
    return await request
  } finally {
    inFlight.delete(key)
  }
}
