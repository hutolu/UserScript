import { sanitizeEntryName } from '@hutolu/core'
import type { SourceItem } from './types'

export type DirRoute = 'direct' | 'shard'
/** saved = 已单独下载保存到本地（浏览器直接下载），字节不在内存里、还没进压缩包。 */
export type DirFileStatus = 'pending' | 'loading' | 'done' | 'failed' | 'saved'
export type DirCheckState = 'idle' | 'testing' | 'ok' | 'fail'

export type DirFileItem = {
  /** 目录内相对路径，同时作为条目 key。 */
  id: string
  path: string
  size: number
  route: DirRoute
  /** 分流时的初始模板；direct 为空。 */
  assigned: string
  status: DirFileStatus
  loaded: number
  total: number
  attempts: number
  /** 当前/最近一次使用的源模板；direct 为空。 */
  template: string
  error: string
  /** 可下载性测速结果（对失败/等待项做 Range 探测）。 */
  checkState: DirCheckState
  checkText: string
}

export type DirAttempt = { kind: 'direct' | 'shard'; template: string; url: string }
export type DirCursor = { index: number }

export type DirSummary = {
  total: number
  done: number
  saved: number
  failed: number
  running: number
  pending: number
  bytes: number
  totalBytes: number
}

export function zipRootName(dirPath: string, repo: string): string {
  const parts = String(dirPath || '').split('/').filter(Boolean)
  return parts[parts.length - 1] || repo || 'archive'
}

/** 压缩包时间戳后缀：YYYYMMDD-HHMMSS。 */
export function zipStamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    String(date.getFullYear()) +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    '-' +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  )
}

/** zip 内条目名：根 = 目录名，条目按目录相对路径。 */
export function entryName(root: string, path: string): string {
  return sanitizeEntryName(root + '/' + path)
}

export function createDirItems(files: Array<{ path: string; size: number }>, route: DirRoute = 'direct'): DirFileItem[] {
  return files.map((file) => ({
    id: file.path,
    path: file.path,
    size: file.size,
    route,
    assigned: '',
    status: 'pending',
    loaded: 0,
    total: file.size,
    attempts: 0,
    template: '',
    error: '',
    checkState: 'idle',
    checkText: '',
  }))
}

/** 文件列表排序：正在下载 → 下载失败 → 等待下载 → 已单独保存 → 已入包。 */
export const DIR_STATUS_ORDER: Record<DirFileStatus, number> = {
  loading: 0,
  failed: 1,
  pending: 2,
  saved: 3,
  done: 4,
}

export function sortDirFiles(items: DirFileItem[]): DirFileItem[] {
  return [...items].sort(
    (left, right) =>
      DIR_STATUS_ORDER[left.status] - DIR_STATUS_ORDER[right.status] ||
      left.path.localeCompare(right.path, 'zh-CN'),
  )
}

/** 分流分配：按顺序把 shard 文件轮询给池内源；direct 文件清空 assigned。 */
export function assignShard(items: DirFileItem[], pool: SourceItem[], cursor: DirCursor): void {
  for (const item of items) {
    if (item.route !== 'shard' || !pool.length) {
      item.assigned = ''
      continue
    }
    item.assigned = pool[cursor.index++ % pool.length].template
  }
}

function nextSource(
  pool: SourceItem[],
  cursor: DirCursor,
  used: Set<string>,
): SourceItem | null {
  let guard = 0
  while (pool.length && guard++ < pool.length * 2) {
    const source = pool[cursor.index++ % pool.length]
    if (used.has(source.template)) continue
    used.add(source.template)
    return source
  }
  return null
}

/**
 * 生成重试序列：首次尝试 + 最多 retries 次换源重试。
 * direct：直连失败后若池非空则转分流换源；池空则继续直连重试。
 * shard：从分配源开始，之后轮询其他源，避免连续同源。
 */
export function planAttempts(input: {
  item: DirFileItem
  pool: SourceItem[]
  cursor: DirCursor
  retries?: number
  directUrl: string
  shardUrl: (template: string) => string
  exclude?: string[]
}): DirAttempt[] {
  const retries = Math.max(0, input.retries ?? 2)
  const pool = input.pool
  const cursor = input.cursor
  const used = new Set(input.exclude || [])
  const direct: DirAttempt = { kind: 'direct', template: '', url: input.directUrl }
  const attempts: DirAttempt[] = []

  if (input.item.route === 'direct') {
    attempts.push(direct)
    for (let i = 0; i < retries; i++) {
      const source = pool.length ? nextSource(pool, cursor, used) : null
      if (!source) {
        attempts.push(direct)
        continue
      }
      const url = input.shardUrl(source.template)
      if (url) attempts.push({ kind: 'shard', template: source.template, url })
      else attempts.push(direct)
    }
    return attempts
  }

  const first = input.item.assigned
  if (first && !used.has(first)) {
    used.add(first)
    const url = input.shardUrl(first)
    if (url) attempts.push({ kind: 'shard', template: first, url })
  }
  if (!attempts.length) {
    const source = pool.length ? nextSource(pool, cursor, used) : null
    const url = source ? input.shardUrl(source.template) : ''
    if (source && url) attempts.push({ kind: 'shard', template: source.template, url })
    else if (input.directUrl) attempts.push(direct)
  }
  while (attempts.length < 1 + retries && pool.length > 1) {
    const source = nextSource(pool, cursor, used)
    if (!source) break
    const url = input.shardUrl(source.template)
    if (!url) continue
    attempts.push({ kind: 'shard', template: source.template, url })
  }
  return attempts
}

export function summarize(items: DirFileItem[]): DirSummary {
  let done = 0
  let saved = 0
  let failed = 0
  let running = 0
  let pending = 0
  let bytes = 0
  let totalBytes = 0
  for (const item of items) {
    if (item.status === 'done') {
      done++
      bytes += item.total || item.size
    } else if (item.status === 'saved') {
      // 已单独保存到本地：字节不在内存里，不算进本次打包进度。
      saved++
    } else if (item.status === 'failed') {
      failed++
      bytes += item.loaded
    } else if (item.status === 'loading') {
      running++
      bytes += item.loaded
    } else {
      pending++
    }
    totalBytes += item.total || item.size
  }
  return { total: items.length, done, saved, failed, running, pending, bytes, totalBytes }
}

export type SpeedMeter = { push(bytes: number, at?: number): void; value(at?: number): number }

/** 滑动窗口速度（字节/秒）：按传入时间点计算，便于单测注入时间。 */
export function createSpeedMeter(windowMs = 1500): SpeedMeter {
  const samples: Array<{ at: number; bytes: number }> = []
  return {
    push(bytes: number, at = Date.now()) {
      samples.push({ at, bytes })
      const min = at - windowMs
      while (samples.length > 2 && samples[0].at < min) samples.shift()
    },
    value() {
      if (samples.length < 2) return 0
      const first = samples[0]
      const last = samples[samples.length - 1]
      const dt = (last.at - first.at) / 1000
      if (dt <= 0) return 0
      return Math.max(0, Math.round((last.bytes - first.bytes) / dt))
    },
  }
}

/** 并发池：首批 worker 错峰启动，避免一次性渲染大量行。 */
export async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
  stopped: () => boolean,
): Promise<void> {
  let index = 0
  const runners = Array.from({ length: Math.min(Math.max(1, concurrency), items.length) }, (_, workerIndex) => {
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        void (async () => {
          while (!stopped()) {
            const current = index++
            if (current >= items.length) break
            await worker(items[current])
          }
          resolve()
        })()
      }, workerIndex * 20)
    })
  })
  await Promise.all(runners)
}