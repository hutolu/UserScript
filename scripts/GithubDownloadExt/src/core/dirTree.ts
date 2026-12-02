import { gmRequest } from '@hutolu/core'
import { parseTarget } from './target'
import { loadTree, rawFileUrl } from './tree'
import type { Target } from './types'

export type DirFileEntry = { path: string; size: number }
export type DirSkip = { path: string; reason: 'submodule' | 'symlink' }
export type DirFiles = {
  files: DirFileEntry[]
  skipped: DirSkip[]
  truncated: boolean
  via: 'api' | 'html'
  /** API 失败/截断改走页面读取时的说明，供 UI 展示。 */
  note?: string
}

export type TreeStrategy = 'api' | 'api-truncated' | 'api-empty' | 'html'

const CACHE_MS = 5 * 60 * 1000
const CACHE_LIMIT = 12
const MAX_DIRS = 300
const MAX_FILES = 5000
const MAX_DEPTH = 24
const cache = new Map<string, { at: number; result: DirFiles }>()
const inFlight = new Map<string, Promise<DirFiles>>()

function normalizeDir(value: string): string {
  return String(value || '').replace(/^\/+|\/+$/g, '')
}

/** Git Trees API 的 tree_sha 是单个路径参数：含 `/` 的 ref 整体编码成 %2F。 */
function refSegments(ref: string): string {
  return encodeURIComponent(String(ref || 'HEAD'))
}

export function dirFileKey(owner: string, repo: string, ref: string, dirPath: string): string {
  return [owner, repo, ref || 'HEAD', normalizeDir(dirPath)].join('\u0000')
}

export function treeApiUrl(target: Target): string {
  if (!target.owner || !target.repo) return ''
  return (
    'https://api.github.com/repos/' +
    target.owner +
    '/' +
    target.repo +
    '/git/trees/' +
    refSegments(target.ref) +
    '?recursive=1'
  )
}

/** 纯解析：过滤出当前目录子树，剥离前缀；跳过 tree/submodule/symlink。返回 null 表示响应形状不可用。 */
export function parseTreeApi(body: unknown, dirPath: string): DirFiles | null {
  if (!body || typeof body !== 'object') return null
  const tree = (body as { tree?: unknown }).tree
  if (!Array.isArray(tree)) return null
  const dir = normalizeDir(dirPath)
  const prefix = dir ? dir + '/' : ''
  const files: DirFileEntry[] = []
  const skipped: DirSkip[] = []
  for (const item of tree) {
    if (!item || typeof item !== 'object') continue
    const entry = item as { path?: unknown; mode?: unknown; type?: unknown; size?: unknown }
    const path = String(entry.path || '').replace(/^\/+|\/+$/g, '')
    if (!path) continue
    const relative = prefix ? (path.startsWith(prefix) ? path.slice(prefix.length) : '') : path
    if (!relative || relative === dir) continue
    if (entry.type === 'tree') continue
    if (entry.type === 'commit') {
      skipped.push({ path: relative, reason: 'submodule' })
      continue
    }
    if (String(entry.mode || '') === '120000') {
      skipped.push({ path: relative, reason: 'symlink' })
      continue
    }
    files.push({ path: relative, size: Number(entry.size) || 0 })
  }
  files.sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'))
  skipped.sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'))
  return { files, skipped, truncated: !!(body as { truncated?: unknown }).truncated, via: 'api' }
}

export function treeStrategy(result: DirFiles | null): TreeStrategy {
  if (!result) return 'html'
  if (result.truncated) return 'api-truncated'
  if (!result.files.length) return 'api-empty'
  return 'api'
}

/** 子目录目标必须清空 pageUrl，否则 loadTree 会一直抓父目录页面。 */
export function subdirTarget(target: Target, dirPath: string): Target {
  return { ...target, pageUrl: '', dirPath: normalizeDir(dirPath) }
}

function joinPath(dirPath: string, path: string): string {
  const dir = normalizeDir(dirPath)
  return dir ? dir + '/' + normalizeDir(path) : normalizeDir(path)
}

/** 目录内相对路径 → 单文件目标（file 目标，供加速源模板套用）。 */
export function fileTargetOf(dir: Target, path: string): Target | null {
  const relative = normalizeDir(path)
  if (!relative) return null
  const full = joinPath(dir.dirPath, relative)
  if (!full) return null
  return parseTarget(rawFileUrl(dir, full))
}

async function loadDirFilesViaHtml(
  target: Target,
  handlers?: { onProgress?: (text: string) => void; signal?: AbortSignal },
): Promise<DirFiles> {
  const root = normalizeDir(target.dirPath)
  const files: DirFileEntry[] = []
  const queue: string[] = [root]
  const seen = new Set<string>()
  let dirs = 0
  while (queue.length) {
    const dir = queue.shift() as string
    if (seen.has(dir)) continue
    seen.add(dir)
    dirs++
    if (dirs > MAX_DIRS) throw new Error('目录数量超过 ' + MAX_DIRS + '，请改用整包归档')
    if (dir.split('/').filter(Boolean).length > MAX_DEPTH) {
      throw new Error('目录层级超过 ' + MAX_DEPTH + '，请改用整包归档')
    }
    if (handlers?.signal?.aborted) throw new Error('aborted')
    handlers?.onProgress?.('正在读取目录（' + dirs + '）…')
    const entries = await loadTree(subdirTarget(target, dir))
    const prefix = dir ? dir + '/' : ''
    for (const entry of entries) {
      const relative = entry.path.startsWith(prefix) ? entry.path.slice(prefix.length) : entry.path
      if (!relative) continue
      if (entry.type === 'directory') {
        queue.push(entry.path)
        continue
      }
      files.push({ path: relative, size: 0 })
      if (files.length > MAX_FILES) throw new Error('文件数量超过 ' + MAX_FILES + '，请改用整包归档')
    }
  }
  files.sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'))
  if (!files.length) throw new Error('目录里没有可下载的文件')
  return { files, skipped: [], truncated: false, via: 'html' }
}

export async function loadDirFiles(
  target: Target,
  handlers?: { onProgress?: (text: string) => void; signal?: AbortSignal },
): Promise<DirFiles> {
  const key = dirFileKey(target.owner, target.repo, target.ref, target.dirPath)
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.result
  const pending = inFlight.get(key)
  if (pending) return pending

  const request = (async (): Promise<DirFiles> => {
    let note = ''
    const api = treeApiUrl(target)
    if (api) {
      try {
        const response = await gmRequest({
          method: 'GET',
          url: api,
          headers: {
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          timeout: 20000,
        })
        const status = Number(response.status) || 0
        if (status >= 200 && status < 300) {
          let body: unknown = null
          try {
            body = JSON.parse(String(response.responseText || ''))
          } catch {
            body = null
          }
          const parsed = parseTreeApi(body, target.dirPath)
          const strategy = treeStrategy(parsed)
          if (strategy === 'api' && parsed) {
            cache.set(key, { at: Date.now(), result: parsed })
            if (cache.size > CACHE_LIMIT) {
              const oldest = [...cache.entries()].sort((left, right) => left[1].at - right[1].at)[0]
              if (oldest) cache.delete(oldest[0])
            }
            return parsed
          }
          note =
            strategy === 'api-truncated'
              ? '目录太大，GitHub API 清单被截断，已改用页面读取'
              : 'GitHub API 没有返回文件清单，已改用页面读取'
        } else if (status === 403 || status === 429) {
          note = 'GitHub API 限流（HTTP ' + status + '），已改用页面读取'
        } else {
          note = 'GitHub API 读取失败（HTTP ' + status + '），已改用页面读取'
        }
      } catch (error) {
        note = 'GitHub API 读取失败，已改用页面读取'
      }
    }
    const result = await loadDirFilesViaHtml(target, handlers)
    return note ? { ...result, note } : result
  })()

  inFlight.set(key, request)
  try {
    return await request
  } finally {
    inFlight.delete(key)
  }
}