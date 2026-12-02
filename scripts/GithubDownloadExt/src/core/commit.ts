import { gmRequest } from '@hutolu/core'
import { CANONICAL_ORIGIN, contentPath } from './target'
import type { CommitInfo, Target } from './types'

const CACHE_MS = 10 * 60 * 1000
const CACHE_LIMIT = 32
const SHA_RE = /^[0-9a-f]{40}$/i
const cache = new Map<string, { at: number; info: CommitInfo }>()
const inFlight = new Map<string, Promise<CommitInfo>>()

function encodeSegments(value: string): string {
  return String(value || '')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')
}

/** 提交历史页地址（HTML 优先，与 release/tree 取数同策略）。 */
export function commitsPageUrl(target: Target): string {
  const base =
    CANONICAL_ORIGIN + '/' + target.owner + '/' + target.repo + '/commits/' + encodeSegments(target.ref || 'HEAD')
  const path = contentPath(target)
  return path ? base + '/' + encodeSegments(path) : base
}

/** GitHub API 提交查询地址（页面取不到提交时兜底）。 */
export function commitsApiUrl(target: Target): string {
  const params = new URLSearchParams({ per_page: '1', sha: target.ref || 'HEAD' })
  const path = contentPath(target)
  if (path) params.set('path', path)
  return 'https://api.github.com/repos/' + target.owner + '/' + target.repo + '/commits?' + params.toString()
}

function firstLine(text: unknown): string {
  return String(text || '').split('\n')[0].trim()
}

function commitUrl(item: Record<string, unknown>, sha: string): string {
  const url = String(item.html_url || '')
  return url || CANONICAL_ORIGIN + '/commit/' + sha
}

/** 单条提交对象的容错映射：兼容页内 embeddedData（oid/messageHeadline）与 API（sha/commit.message）两套形状。 */
export function commitFromItem(item: Record<string, unknown>): CommitInfo | null {
  const rawSha = typeof item.oid === 'string' ? item.oid : typeof item.sha === 'string' ? item.sha : ''
  if (!SHA_RE.test(rawSha)) return null
  const commit = (item.commit || null) as Record<string, unknown> | null
  const rawAuthor = (item.author || null) as Record<string, unknown> | null
  const account = (rawAuthor?.user || null) as Record<string, unknown> | null
  const commitAuthor = (commit?.author || null) as Record<string, unknown> | null
  const message = firstLine(item.messageHeadline || item.message || commit?.message)
  return {
    sha: rawSha,
    message,
    author: firstLine(rawAuthor?.login || account?.login || rawAuthor?.name || commitAuthor?.name),
    date: String(item.committedDate || item.commitDate || commitAuthor?.date || ''),
    url: commitUrl(item, rawSha),
  }
}

/** 收集任意嵌套 JSON 里所有带 40 位 sha 的提交形对象（页内形状不可靠，容错优先）。 */
function collectCommitItems(node: unknown, out: Record<string, unknown>[], depth = 0): void {
  if (depth > 12 || !node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectCommitItems(item, out, depth + 1)
    return
  }
  const obj = node as Record<string, unknown>
  const rawSha = typeof obj.oid === 'string' ? obj.oid : typeof obj.sha === 'string' ? obj.sha : ''
  if (SHA_RE.test(rawSha)) out.push(obj)
  for (const value of Object.values(obj)) collectCommitItems(value, out, depth + 1)
}

/** 从提交历史页 HTML 的 embeddedData JSON 里解析最新提交；解析不出返回 null（调用方走 API 兜底）。
 *  页内常有只带 oid/日期的残缺对象，只挑带提交消息的，避免渲染出空消息的孤行。 */
export function commitsFromHtml(html: string): CommitInfo | null {
  if (/<title>\s*Sign in to GitHub/i.test(html)) return null
  const scripts = [...html.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  const items: Record<string, unknown>[] = []
  for (const match of scripts) {
    let data: unknown
    try {
      data = JSON.parse(match[1])
    } catch {
      continue
    }
    collectCommitItems(data, items)
  }
  const withMessage = items.filter((item) =>
    firstLine(item.messageHeadline || item.message || (item.commit as Record<string, unknown> | undefined)?.message),
  )
  // 页内全是残缺对象（只有 oid/日期）时按解析失败处理，走 API 兜底拿干净数据
  return withMessage.length ? commitFromItem(withMessage[0]) : null
}

/** GitHub API 响应数组首条映射。 */
export function commitFromApi(body: unknown): CommitInfo | null {
  const list = Array.isArray(body) ? body : []
  const first = list.find((item) => item && typeof item === 'object') as Record<string, unknown> | undefined
  return first ? commitFromItem(first) : null
}

async function commitFromPage(target: Target): Promise<CommitInfo | null> {
  try {
    const response = await fetch(commitsPageUrl(target), {
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) return null
    const html = await response.text()
    return commitsFromHtml(html)
  } catch {
    return null
  }
}

/**
 * 取当前目标相关的最新提交：单文件/目录 = 该内容路径的最新提交，整仓 = ref 最新提交，发行版 = tag 指向提交。
 * api.github.com 优先（1 次/目标/10 分钟缓存，匿名限额 60 次/小时足够）；失败再试提交历史页解析兜底。
 * 实测现代 GitHub 提交页只在初始 HTML 里内嵌 client-env/react-partial 引导数据，提交列表走客户端流式加载，
 * 页面解析大概率拿不到数据——所以不做「页面优先」的无谓整页拉取。
 */
export async function loadCommitInfo(target: Target): Promise<CommitInfo> {
  const key = [target.owner, target.repo, target.ref || 'HEAD', contentPath(target)].join('\u0000')
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.info
  const pending = inFlight.get(key)
  if (pending) return pending

  const request = (async () => {
    let info: CommitInfo | null = null
    let apiError: Error | null = null
    try {
      const response = await gmRequest({
        method: 'GET',
        url: commitsApiUrl(target),
        headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
        timeout: 15000,
      })
      const status = Number(response.status) || 0
      if (status < 200 || status >= 300) throw new Error('api.github.com → HTTP ' + status)
      let body: unknown
      try {
        body = typeof response.responseText === 'string' ? JSON.parse(response.responseText) : response.response
      } catch {
        throw new Error('提交信息响应不是 JSON')
      }
      info = commitFromApi(body)
    } catch (error) {
      apiError = error instanceof Error ? error : new Error(String(error))
    }
    if (!info) info = await commitFromPage(target)
    if (!info) throw apiError || new Error('未获取到提交信息')
    if (!info.url) info.url = CANONICAL_ORIGIN + '/' + target.owner + '/' + target.repo + '/commit/' + info.sha
    cache.set(key, { at: Date.now(), info })
    if (cache.size > CACHE_LIMIT) {
      const oldest = [...cache.entries()].sort((left, right) => left[1].at - right[1].at)[0]
      if (oldest) cache.delete(oldest[0])
    }
    return info
  })()

  inFlight.set(key, request)
  try {
    return await request
  } finally {
    inFlight.delete(key)
  }
}
