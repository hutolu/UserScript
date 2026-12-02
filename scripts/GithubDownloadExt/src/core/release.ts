import { gmRequest } from '@hutolu/core'
import type { ReleaseAsset, ReleaseInfo } from './types'

const ORIGIN = 'https://github.com'
const API = 'https://api.github.com/repos/'
const CACHE_MS = 10 * 60 * 1000
const CACHE_LIMIT = 16
const LIST_LIMIT = 30

type CacheEntry<T> = { at: number; value: T }

const listCache = new Map<string, CacheEntry<ReleaseInfo[]>>()
const assetCache = new Map<string, CacheEntry<ReleaseAsset[]>>()
const listInFlight = new Map<string, Promise<ReleaseInfo[]>>()
const assetInFlight = new Map<string, Promise<ReleaseAsset[]>>()

function remember<T>(store: Map<string, CacheEntry<T>>, key: string, value: T) {
  store.set(key, { at: Date.now(), value })
  if (store.size > CACHE_LIMIT) {
    const oldest = [...store.entries()].sort((left, right) => left[1].at - right[1].at)[0]
    if (oldest) store.delete(oldest[0])
  }
}

function cached<T>(store: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = store.get(key)
  if (!entry || Date.now() - entry.at >= CACHE_MS) return null
  return entry.value
}

function escape(value: string): string {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function releasePageUrl(owner: string, repo: string, tag: string): string {
  return ORIGIN + '/' + owner + '/' + repo + '/releases/tag/' + encodeURIComponent(tag)
}

function releasesPageUrl(owner: string, repo: string): string {
  return ORIGIN + '/' + owner + '/' + repo + '/releases'
}

function expandedAssetsUrl(owner: string, repo: string, tag: string): string {
  return ORIGIN + '/' + owner + '/' + repo + '/releases/expanded_assets/' + encodeURIComponent(tag)
}

function apiAssetsUrl(owner: string, repo: string, tag: string): string {
  return API + owner + '/' + repo + '/releases/tags/' + encodeURIComponent(tag)
}

export function parseSizeText(text: string): number {
  const matched = /([\d.]+)\s*(B|KB|MB|GB|TB)/i.exec(String(text || ''))
  if (!matched) return 0
  const value = Number(matched[1])
  if (!Number.isFinite(value)) return 0
  const index = ['B', 'KB', 'MB', 'GB', 'TB'].indexOf(matched[2].toUpperCase())
  return Math.round(value * Math.pow(1024, Math.max(0, index)))
}

/** 资产行里先出现的是 sha256 摘要，必须跳过与十六进制串粘在一起的伪大小。 */
function sizeFromRow(row: string): number {
  const pattern = /([\d.]+)\s*(B|KB|MB|GB|TB)/gi
  for (const matched of row.matchAll(pattern)) {
    const start = matched.index || 0
    const end = start + matched[0].length
    if (/[0-9a-f]/i.test(row[start - 1] || '')) continue
    if (/[a-z0-9_]/i.test(row[end] || '')) continue
    const size = parseSizeText(matched[0])
    if (size > 0) return size
  }
  return 0
}

function markLatest(list: ReleaseInfo[]): ReleaseInfo[] {
  let latestIndex = -1
  list.forEach((item, index) => {
    if (item.prerelease || !item.publishedAt) return
    if (latestIndex < 0 || Date.parse(item.publishedAt) > Date.parse(list[latestIndex].publishedAt)) {
      latestIndex = index
    }
  })
  if (latestIndex < 0) latestIndex = list.findIndex((item) => !item.prerelease)
  if (latestIndex < 0) latestIndex = 0
  return list.map((item, index) => ({ ...item, latest: index === latestIndex }))
}

export function releasesFromHtml(html: string, owner: string, repo: string): ReleaseInfo[] {
  const pattern = new RegExp(
    'href="/' + escape(owner) + '/' + escape(repo) + '/releases/tag/([^"/?#]+)"',
    'g',
  )
  const matches = [...html.matchAll(pattern)]
  const seen = new Set<string>()
  const found: Array<{ tag: string; index: number }> = []
  matches.forEach((match) => {
    const tag = decode(match[1] || '')
    if (!tag || seen.has(tag)) return
    seen.add(tag)
    found.push({ tag, index: match.index || 0 })
  })
  const list = found.slice(0, LIST_LIMIT).map((item, index) => {
    const next = found[index + 1]
    const end = next ? next.index : Math.min(html.length, item.index + 20000)
    const chunk = html.slice(item.index, end)
    const publishedAt = /<relative-time[^>]*datetime="([^"]+)"/i.exec(chunk)?.[1] || ''
    const title = /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(chunk)?.[1] || ''
    return {
      tag: item.tag,
      name: stripTags(title) || item.tag,
      publishedAt,
      prerelease: /Pre-release|预发布/.test(chunk),
      latest: false,
      pageUrl: releasePageUrl(owner, repo, item.tag),
      assets: [] as ReleaseAsset[],
    }
  })
  if (list.length && list.every((item) => item.publishedAt)) {
    list.sort((left, right) => Date.parse(right.publishedAt) - Date.parse(left.publishedAt))
  }
  return markLatest(list)
}

export function assetsFromHtml(html: string, tag: string): ReleaseAsset[] {
  const pattern = /<a\b[^>]*href="([^"]*\/releases\/download\/[^"]+)"[^>]*>/gi
  const seen = new Set<string>()
  const assets: ReleaseAsset[] = []
  for (const match of html.matchAll(pattern)) {
    const href = (match[1] || '').replace(/&amp;/g, '&')
    let pathname = ''
    try {
      pathname = new URL(href, ORIGIN).pathname
    } catch {
      pathname = sanitizePath(href)
    }
    const segments = pathname.split('/').filter(Boolean)
    const name = decode(segments[segments.length - 1] || '')
    const owner = decode(segments[0] || '')
    const repo = decode(segments[1] || '')
    const assetTag = decode(segments[segments.length - 2] || '')
    if (!name || !owner || !repo) continue
    if (segments.slice(2, 4).join('/') !== 'releases/download') continue
    if (tag && assetTag !== tag) continue
    if (seen.has(name)) continue
    seen.add(name)
    const start = match.index || 0
    const tail = html.slice(start, start + 8000)
    const end = tail.indexOf('</li>')
    const row = end >= 0 ? tail.slice(0, end) : tail
    assets.push({
      name,
      size: sizeFromRow(row),
      url: ORIGIN + pathname,
    })
  }
  return assets
}

function sanitizePath(href: string): string {
  if (/^https?:\/\//i.test(href)) {
    try {
      return new URL(href).pathname
    } catch {
      return href
    }
  }
  return href.startsWith('/') ? href : '/' + href
}

function stripTags(value: string): string {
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

async function fetchPage(url: string): Promise<string> {
  const response = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.text()
}

async function listFromHtml(owner: string, repo: string): Promise<ReleaseInfo[]> {
  const html = await fetchPage(releasesPageUrl(owner, repo))
  const list = releasesFromHtml(html, owner, repo)
  if (!list.length) throw new Error(/Sign in to GitHub/i.test(html) ? '未登录' : '未解析到发行版')
  return list
}

async function listFromApi(owner: string, repo: string): Promise<ReleaseInfo[]> {
  const response = await gmRequest({
    method: 'GET',
    url: API + owner + '/' + repo + '/releases?per_page=100',
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    timeout: 15000,
  })
  const status = Number(response.status) || 0
  if (status < 200 || status >= 300) throw new Error('HTTP ' + status)
  const data = JSON.parse(String(response.responseText || '')) as ApiRelease[]
  if (!Array.isArray(data)) throw new Error('数据格式不正确')
  const list = data
    .filter((item) => item && !item.draft && item.tag_name)
    .map((item) => ({
      tag: String(item.tag_name || ''),
      name: String(item.name || item.tag_name || ''),
      publishedAt: String(item.published_at || ''),
      prerelease: item.prerelease === true,
      latest: false,
      pageUrl: String(item.html_url || releasePageUrl(owner, repo, String(item.tag_name || ''))),
      assets: (item.assets || [])
        .filter((asset) => asset && asset.name && asset.browser_download_url)
        .map((asset) => ({
          name: String(asset.name),
          size: Number(asset.size) || 0,
          url: String(asset.browser_download_url),
        })),
    }))
  return markLatest(list)
}

type ApiAsset = { name?: string; size?: number; browser_download_url?: string }

type ApiRelease = {
  tag_name?: string
  name?: string | null
  published_at?: string | null
  draft?: boolean
  prerelease?: boolean
  html_url?: string
  assets?: ApiAsset[]
}

async function assetsFromApi(owner: string, repo: string, tag: string): Promise<ReleaseAsset[]> {
  const response = await gmRequest({
    method: 'GET',
    url: apiAssetsUrl(owner, repo, tag),
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    timeout: 15000,
  })
  const status = Number(response.status) || 0
  if (status < 200 || status >= 300) throw new Error('HTTP ' + status)
  const data = JSON.parse(String(response.responseText || '')) as ApiRelease
  return (data.assets || [])
    .filter((asset) => asset && asset.name && asset.browser_download_url)
    .map((asset) => ({
      name: String(asset.name),
      size: Number(asset.size) || 0,
      url: String(asset.browser_download_url),
    }))
}

export function loadReleases(owner: string, repo: string): Promise<ReleaseInfo[]> {
  if (!owner || !repo) return Promise.resolve([])
  const key = owner + '/' + repo
  const hit = cached(listCache, key)
  if (hit) return Promise.resolve(hit)
  const pending = listInFlight.get(key)
  if (pending) return pending

  const task = (async () => {
    let list: ReleaseInfo[] = []
    try {
      list = await listFromHtml(owner, repo)
    } catch {
      list = []
    }
    if (!list.length) list = await listFromApi(owner, repo)
    remember(listCache, key, list)
    return list
  })()

  listInFlight.set(key, task)
  return task.finally(() => listInFlight.delete(key))
}

export function loadReleaseAssets(
  owner: string,
  repo: string,
  tag: string,
): Promise<ReleaseAsset[]> {
  if (!owner || !repo || !tag) return Promise.resolve([])
  const key = owner + '/' + repo + '@' + tag
  const hit = cached(assetCache, key)
  if (hit) return Promise.resolve(hit)
  const pending = assetInFlight.get(key)
  if (pending) return pending

  const task = (async () => {
    let assets: ReleaseAsset[] = []
    try {
      const html = await fetchPage(expandedAssetsUrl(owner, repo, tag))
      assets = assetsFromHtml(html, tag)
    } catch {
      assets = []
    }
    if (!assets.length) assets = await assetsFromApi(owner, repo, tag)
    remember(assetCache, key, assets)
    return assets
  })()

  assetInFlight.set(key, task)
  return task.finally(() => assetInFlight.delete(key))
}
