import {
  beginProgress,
  endProgress,
  openPanel,
  requestBinary,
  requestBinaryWithHeaders,
  responseHeader,
  saveBlobByManager,
  showToast,
  updateProgress,
  zip,
} from '@hutolu/core'
import { reactive } from 'vue'
import {
  fileTargetOf,
  loadDirFiles,
  type DirSkip,
} from './core/dirTree'
import {
  assignShard,
  createDirItems,
  createSpeedMeter,
  entryName,
  planAttempts,
  runPool,
  summarize,
  zipRootName,
  zipStamp,
  type DirCursor,
  type DirFileItem,
  type DirRoute,
  type SpeedMeter,
} from './core/dirDownload'
import { payloadError } from './core/payload'
import { downloadVerified, measureLatency } from './core/download'
import { buildUrl } from './core/target'
import { availableSources, sortByLatency } from './state'
import type { SourceItem, Target } from './core/types'

export type DirPhase = 'closed' | 'loading' | 'ready' | 'running' | 'done' | 'error'

const CONCURRENCY = 4
const RETRIES = 2

export const dirJob = reactive({
  sheet: false,
  phase: 'closed' as DirPhase,
  dir: null as Target | null,
  title: '',
  root: '',
  items: [] as DirFileItem[],
  skipped: [] as DirSkip[],
  via: 'api' as 'api' | 'html',
  truncated: false,
  note: '',
  pool: [] as SourceItem[],
  route: 'direct' as DirRoute,
  error: '',
  loadedBytes: 0,
  totalBytes: 0,
  speed: 0,
  saved: false,
  checking: false,
  /** 单文件下载进行中：进度弹窗只有一个，期间不允许再发起其他下载。 */
  singleBusy: false,
  counts: { total: 0, done: 0, saved: 0, failed: 0, pending: 0, running: 0 },
})

const buffers = new Map<string, ArrayBuffer>()
const handles = new Set<{ abort?: () => void }>()
const sourceUrl = new Map<string, string>()
const live = new Map<string, { loaded: number; total: number }>()
let meter: SpeedMeter = createSpeedMeter()
let paused = true
let cancelledRun = false
let loadToken = 0
let raf = 0
let doneBytes = 0
let totalsDirty = true

function message(error: unknown): string {
  return String((error as Error)?.message || error)
}

function findItem(id: string): DirFileItem | undefined {
  return dirJob.items.find((item) => item.id === id)
}

function sameDir(left: Target | null, right: Target): boolean {
  if (!left) return false
  return (
    left.owner === right.owner &&
    left.repo === right.repo &&
    (left.ref || '') === (right.ref || '') &&
    (left.dirPath || '') === (right.dirPath || '')
  )
}

/**
 * 分流池：同时满足「标记了目录」+「没有禁用/移除」（availableSources('dir') 已经按这两条过滤），
 * 且是直连下载模式（重定向源只能开落地页，拿不到文件字节）、能按文件路径拼出地址。
 */
function buildPool(dir: Target, firstPath: string): SourceItem[] {
  const file = firstPath ? fileTargetOf(dir, firstPath) : null
  return sortByLatency(
    availableSources('dir', dir).filter((item) => item.mode === 'download'),
  ).filter((item) => !file || buildUrl(item.url, file) !== '')
}

function resetState(): void {
  buffers.clear()
  live.clear()
  handles.clear()
  sourceUrl.clear()
  doneBytes = 0
  totalsDirty = true
  dirJob.items = []
  dirJob.skipped = []
  dirJob.pool = []
  dirJob.loadedBytes = 0
  dirJob.totalBytes = 0
  dirJob.speed = 0
  dirJob.saved = false
  dirJob.note = ''
  dirJob.truncated = false
  meter = createSpeedMeter()
}

function updateTotals(): void {
  if (!totalsDirty) return
  totalsDirty = false
  let total = 0
  for (const item of dirJob.items) {
    // 已单独保存的文件不在本次打包范围内，不占进度分母。
    if (item.status === 'saved') continue
    total += item.total || item.size
  }
  dirJob.totalBytes = total
}

/** 状态计数只在状态迁移时重算，避免每帧扫全表。 */
function refreshCounts(): void {
  const counts = { total: dirJob.items.length, done: 0, saved: 0, failed: 0, pending: 0, running: 0 }
  for (const item of dirJob.items) {
    if (item.status === 'done') counts.done++
    else if (item.status === 'saved') counts.saved++
    else if (item.status === 'failed') counts.failed++
    else if (item.status === 'loading') counts.running++
    else counts.pending++
  }
  dirJob.counts = counts
  totalsDirty = true
}

function flush(): void {
  if (raf) {
    cancelAnimationFrame(raf)
    raf = 0
  }
  let liveBytes = 0
  for (const [id, value] of live) {
    const item = findItem(id)
    if (!item || item.status !== 'loading') {
      live.delete(id)
      continue
    }
    item.loaded = value.loaded
    if (value.total > 0 && item.total !== value.total) {
      item.total = value.total
      totalsDirty = true
    }
    liveBytes += value.loaded
  }
  updateTotals()
  dirJob.loadedBytes = Math.min(doneBytes + liveBytes, dirJob.totalBytes || doneBytes + liveBytes)
  meter.push(dirJob.loadedBytes)
  dirJob.speed = dirJob.phase === 'running' ? meter.value() : 0
}

function scheduleFlush(): void {
  if (raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    flush()
  })
}

function queueProgress(item: DirFileItem, loaded: number, total: number): void {
  live.set(item.id, { loaded, total })
  if (total > 0 && item.total !== total) {
    item.total = total
    totalsDirty = true
  }
  scheduleFlush()
}

function applyRoute(): void {
  const cursor: DirCursor = { index: 0 }
  for (const item of dirJob.items) item.route = dirJob.route
  assignShard(dirJob.items, dirJob.pool, cursor)
}

async function reload(dir: Target, preferred: DirRoute): Promise<void> {
  const token = ++loadToken
  dirJob.phase = 'loading'
  dirJob.error = ''
  try {
    const result = await loadDirFiles(dir, {
      onProgress: (text) => {
        if (token === loadToken) dirJob.note = text
      },
    })
    if (token !== loadToken) return
    resetState()
    dirJob.items = createDirItems(result.files)
    dirJob.skipped = result.skipped
    dirJob.via = result.via
    dirJob.truncated = result.truncated
    dirJob.note = result.note || ''
    dirJob.pool = buildPool(dir, result.files[0]?.path || '')
    dirJob.pool.forEach((item) => sourceUrl.set(item.template, item.url))
    dirJob.route = preferred === 'shard' && dirJob.pool.length ? 'shard' : 'direct'
    applyRoute()
    totalsDirty = true
    updateTotals()
    refreshCounts()
    dirJob.phase = 'ready'
  } catch (error) {
    if (token !== loadToken) return
    dirJob.error = message(error)
    dirJob.phase = 'error'
  }
}

export function openDirDownload(dir: Target | null, preferred: DirRoute = 'direct'): void {
  if (!dir) return
  openPanel()
  dirJob.sheet = true
  ensureJob(dir, preferred)
}

/** 加速页内嵌文件列表用：加载任务但不打开弹层。 */
export function prepareDirDownload(dir: Target | null): void {
  if (!dir) return
  // 正在下载其他目录时先不打断，避免丢弃进行中的任务。
  if (dirJob.phase === 'running' && !sameDir(dirJob.dir, dir)) return
  ensureJob(dir, 'shard')
}

function ensureJob(dir: Target, preferred: DirRoute): void {
  if (sameDir(dirJob.dir, dir) && (dirJob.phase === 'ready' || dirJob.phase === 'running' || dirJob.phase === 'done')) {
    return
  }
  dirJob.dir = dir
  dirJob.title = dir.filename || dir.dirPath || dir.repo
  dirJob.root = zipRootName(dir.dirPath, dir.repo)
  void reload(dir, preferred)
}

export function reloadDirFiles(): void {
  if (dirJob.dir) {
    void reload(dirJob.dir, dirJob.route)
  }
}

export function closeDirSheet(): void {
  dirJob.sheet = false
  if (dirJob.phase === 'running') {
    showToast('下载在后台继续，完成后会自动保存', 'info')
  }
}

export function setGlobalRoute(route: DirRoute): void {
  if (route === 'shard' && !dirJob.pool.length) return
  if (dirJob.phase !== 'ready' && dirJob.phase !== 'done') return
  dirJob.route = route
  const pending = dirJob.items.filter((item) => item.status === 'pending' || item.status === 'failed')
  const cursor: DirCursor = { index: 0 }
  for (const item of pending) item.route = route
  assignShard(pending, dirJob.pool, cursor)
}

export function setItemRoute(id: string, route: DirRoute): void {
  const item = findItem(id)
  if (!item || item.status === 'loading') return
  if (route === 'shard' && !dirJob.pool.length) return
  item.route = route
  if (route === 'shard') {
    assignShard([item], dirJob.pool, { index: 0 })
  } else {
    item.assigned = ''
  }
}

/** 行菜单里直接指定分流源：立刻按这个源下载（清掉上次失败的源，避免被 exclude 跳过）。 */
export function useSource(id: string, template: string): void {
  const item = findItem(id)
  if (!item || item.status === 'loading') return
  if (!dirJob.pool.some((source) => source.template === template)) return
  item.route = 'shard'
  item.assigned = template
  item.template = ''
}

async function downloadItem(item: DirFileItem, cursor: DirCursor): Promise<void> {
  if (paused || !dirJob.dir) return
  item.status = 'loading'
  refreshCounts()
  item.error = ''
  item.loaded = 0
  if (!item.total) item.total = item.size
  const direct = fileTargetOf(dirJob.dir, item.path)?.url || ''
  const attempts = planAttempts({
    item,
    pool: dirJob.pool,
    cursor,
    retries: RETRIES,
    directUrl: direct,
    shardUrl: (template) => {
      const templateUrl = sourceUrl.get(template) || ''
      const target = fileTargetOf(dirJob.dir as Target, item.path)
      return templateUrl && target ? buildUrl(templateUrl, target) : ''
    },
    exclude: item.template ? [item.template] : [],
  })
  for (const attempt of attempts) {
    if (paused) break
    if (!attempt.url) continue
    item.attempts++
    item.template = attempt.template
    try {
      const result = await requestBinaryWithHeaders(
        attempt.url,
        (loaded, total) => queueProgress(item, loaded, total),
        (handle) => handles.add(handle),
      )
      // 200 不等于拿到了文件：加速源的错误页/限流页也是 200。
      const invalid = payloadError({
        expected: item.size,
        actual: result.buffer.byteLength,
        name: item.path,
        contentType: responseHeader(result.headers, 'content-type'),
        contentLength: Number(responseHeader(result.headers, 'content-length')) || 0,
      })
      if (invalid) throw new Error(invalid)
      const buffer = result.buffer
      buffers.set(item.id, buffer)
      live.delete(item.id)
      doneBytes += buffer.byteLength
      item.status = 'done'
      item.loaded = buffer.byteLength
      item.total = buffer.byteLength || item.total
      item.error = ''
      refreshCounts()
      flush()
      return
    } catch (error) {
      item.error = message(error)
    }
  }
  live.delete(item.id)
  // 失败时不要把错误页的字节数留在行上（进度回调会把 total 改成 38 B 之类）。
  item.total = item.size
  item.status = paused ? 'pending' : 'failed'
  refreshCounts()
  flush()
}

async function finishRun(): Promise<void> {
  const summary = summarize(dirJob.items)
  dirJob.phase = 'done'
  dirJob.speed = 0
  if (cancelledRun) return
  if (!summary.failed && summary.done) {
    await saveDirZip(true)
  } else if (summary.failed) {
    showToast('目录下载完成，' + summary.failed + ' 个文件失败', 'warning')
  }
}

async function runItems(items: DirFileItem[]): Promise<void> {
  if (dirJob.phase === 'running' || dirJob.singleBusy || !items.length) return
  paused = false
  cancelledRun = false
  dirJob.saved = false
  dirJob.error = ''
  dirJob.phase = 'running'
  handles.clear()
  live.clear()
  meter = createSpeedMeter()
  dirJob.speed = 0
  totalsDirty = true
  updateTotals()
  let processed = 0
  // 复用现有进度遮罩：显示批次进度并可随时打断（停止会 abort 全部请求）。
  beginProgress({
    title: '正在下载目录…',
    total: items.length,
    cancelable: true,
    cancelText: '停止下载',
    onCancel: () => cancelDirDownload(),
  })
  const cursor: DirCursor = { index: 0 }
  try {
    await runPool(
      items,
      CONCURRENCY,
      async (item) => {
        await downloadItem(item, cursor)
        processed++
        updateProgress(processed)
      },
      () => paused,
    )
  } finally {
    paused = true
    flush()
    endProgress()
    await finishRun()
  }
}

export async function startDirDownload(): Promise<void> {
  if (dirJob.phase !== 'ready' && dirJob.phase !== 'done') return
  if (dirJob.singleBusy) return
  // 按「是否已在内存」判定，而不是按状态：单独下载保存的文件不在 buffers 里，
  // 必须重新取回，否则压缩包里会缺这几个文件。
  const items = dirJob.items.filter((item) => !buffers.has(item.id))
  if (!items.length) {
    await saveDirZip()
    return
  }
  await runItems(items)
}

export async function retryFailed(): Promise<void> {
  if (dirJob.phase === 'running') return
  const items = dirJob.items.filter((item) => item.status === 'failed')
  items.forEach((item) => {
    item.status = 'pending'
    item.error = ''
  })
  refreshCounts()
  await runItems(items)
}

export async function retryItem(id: string): Promise<void> {
  if (dirJob.phase === 'running') return
  const item = findItem(id)
  if (!item || item.status !== 'failed') return
  item.status = 'pending'
  item.error = ''
  refreshCounts()
  await runItems([item])
}

/** FAB 下载按钮：空闲时开始/继续，运行中停止。 */
export function toggleDirDownload(): void {
  if (dirJob.phase === 'running') {
    cancelDirDownload()
    return
  }
  void startDirDownload()
}

/**
 * 行内指定加速源：只给触发这一条文件换绑源，不下载、不落库，选择面板就是一个过滤框 + 源列表。
 */
export const dirCustom = reactive({ id: '', query: '' })

export function openCustom(id: string): void {
  if (!findItem(id)) return
  dirCustom.id = id
  dirCustom.query = ''
  dirJob.sheet = true
}

export function closeCustom(): void {
  dirCustom.id = ''
  dirCustom.query = ''
  // 选源是这个弹层的唯一目的：应用/取消后整个底部弹层一起关掉，
  // 不再切回目录下载视图（否则弹层底部还会挂着一份文件列表）。
  dirJob.sheet = false
}

/** 选中某个源：只替换这一条文件绑定的源，别的什么都不做。 */
export function bindCustomSource(template: string): void {
  const id = dirCustom.id
  if (!id) return
  useSource(id, template)
  closeCustom()
}

/** 选中「官方直连」：把这一条文件的源改回直连，同样不触发下载。 */
export function bindCustomDirect(): void {
  const id = dirCustom.id
  if (!id) return
  setItemRoute(id, 'direct')
  closeCustom()
}

/** 单文件立即下载（行菜单/点击行）：直接保存该文件，不进入压缩包。 */
export async function downloadSingle(id: string): Promise<void> {
  if (dirJob.phase === 'running' || dirJob.singleBusy || !dirJob.dir) return
  const item = findItem(id)
  // 已单独保存 / 已入包的文件允许重新下载（换个源再下一次），只有正在下载时拒绝。
  if (!item || item.status === 'loading') return
  const dir = dirJob.dir
  const target = fileTargetOf(dir, item.path)
  if (!target) {
    showToast('路径无效', 'error')
    return
  }
  const name = item.path.split('/').pop() || 'download'
  const attempts = planAttempts({
    item,
    pool: dirJob.pool,
    cursor: { index: 0 },
    retries: RETRIES,
    directUrl: target.url,
    shardUrl: (template) => {
      const templateUrl = sourceUrl.get(template) || ''
      return templateUrl ? buildUrl(templateUrl, target) : ''
    },
    // 用户可能在菜单里刚指定过源：这次就按它来，不因上次失败而被跳过。
    exclude: [],
  })
  dirJob.singleBusy = true
  item.status = 'loading'
  item.error = ''
  item.loaded = 0
  if (!item.total) item.total = item.size
  refreshCounts()
  flush()
  try {
    for (const attempt of attempts) {
      if (!attempt.url) continue
      item.attempts++
      item.template = attempt.template
      try {
        // 目录内单文件固定「取回字节 → 校验 → 保存」：GM_download 由浏览器接管，
        // 拿不到字节就判断不了成败，加速源的 200 错误页会被当成保存成功。
        const outcome = await downloadVerified(attempt.url, name, item.size, (loaded, total) =>
          queueProgress(item, loaded, total),
        )
        if (outcome === 'cancelled') {
          live.delete(item.id)
          item.status = 'pending'
          item.loaded = 0
          item.total = item.size
          item.error = ''
          refreshCounts()
          flush()
          showToast('已停止下载', 'info')
          return
        }
        live.delete(item.id)
        // 字节没进 buffers：标记为「已单独」，打包时还要重新取回。
        item.status = buffers.has(item.id) ? 'done' : 'saved'
        item.error = ''
        refreshCounts()
        flush()
        showToast('已保存 ' + name, 'success')
        return
      } catch (error) {
        live.delete(item.id)
        item.error = message(error)
      }
    }
    item.total = item.size
    item.status = 'failed'
    refreshCounts()
    flush()
    showToast('下载失败：' + item.error, 'error')
  } finally {
    dirJob.singleBusy = false
  }
}

const DIRECT_SOURCE: SourceItem = {
  title: '直连',
  host: 'github.com',
  url: '<file.url>',
  disabled: false,
  type: ['file'],
  template: 'direct',
  mode: 'download',
  tags: ['file'],
  custom: false,
  removed: false,
}

/** 对「下载失败 / 等待下载」的文件做可下载性延迟测试（Range 探测，按各自路由取源）。 */
export async function testIncompleteFiles(): Promise<void> {
  if (dirJob.checking || !dirJob.dir) return
  const dir = dirJob.dir
  const items = dirJob.items.filter((item) => item.status === 'failed' || item.status === 'pending')
  if (!items.length) return
  dirJob.checking = true
  items.forEach((item) => {
    item.checkState = 'testing'
    item.checkText = ''
  })
  try {
    await runPool(
      items,
      6,
      async (item) => {
        const target = fileTargetOf(dir, item.path)
        if (!target) {
          item.checkState = 'fail'
          item.checkText = '路径无效'
          return
        }
        const source =
          item.route === 'shard'
            ? dirJob.pool.find((entry) => entry.template === item.assigned) || dirJob.pool[0]
            : DIRECT_SOURCE
        if (!source) {
          item.checkState = 'fail'
          item.checkText = '没有可用加速源'
          return
        }
        const value = await measureLatency(source, target)
        if (value === 'timeout') {
          item.checkState = 'fail'
          item.checkText = '超时'
        } else if (value === 'error') {
          item.checkState = 'fail'
          item.checkText = '失败'
        } else {
          item.checkState = 'ok'
          item.checkText = typeof value === 'number' ? value + ' ms' : '可用'
        }
      },
      () => false,
    )
  } finally {
    dirJob.checking = false
  }
}

export function cancelDirDownload(): void {
  if (dirJob.phase !== 'running') return
  paused = true
  cancelledRun = true
  handles.forEach((handle) => {
    try {
      handle.abort?.()
    } catch {
      /* ignore */
    }
  })
  handles.clear()
  live.clear()
  dirJob.items.forEach((item) => {
    if (item.status === 'loading') item.status = 'pending'
  })
  refreshCounts()
  dirJob.speed = 0
  dirJob.phase = 'done'
  flush()
  showToast('已停止目录下载', 'info')
}

/** 正在保存 ZIP：管理器下载可能等待 onload，期间不重复进入。 */
let zipSaving = false

export async function saveDirZip(silent = false): Promise<void> {
  if (zipSaving) return
  const done = dirJob.items.filter((item) => item.status === 'done' && buffers.has(item.id))
  if (!done.length) {
    if (!silent) showToast('没有可打包的文件，先点「开始下载」', 'warning')
    return
  }
  const filename = dirJob.root + '-' + zipStamp() + '.zip'
  zipSaving = true
  try {
    const entries = done.map((item) => ({
      name: entryName(dirJob.root, item.path),
      data: buffers.get(item.id) as ArrayBuffer,
    }))
    const blob = await zip.createBlob(entries)
    // 目录压缩包固定交给脚本管理器保存（GM_download），不支持时回落 Blob 保存。
    if (!(await saveBlobByManager(blob, filename))) zip.save(blob, filename)
    dirJob.saved = true
    if (!silent) {
      const lone = dirJob.items.filter((item) => item.status === 'saved').length
      if (lone) showToast('已保存 ' + filename + '，另有 ' + lone + ' 个单独下载的文件未入包（点「开始下载」补齐）', 'warning')
      else showToast('已保存 ' + filename, 'success')
    }
  } catch (error) {
    showToast('打包失败：' + message(error), 'error')
  } finally {
    zipSaving = false
  }
}

/** 清单读取失败时的兜底：整仓归档 + zip.subset 提取当前目录。 */
export async function saveArchiveFallback(): Promise<void> {
  const dir = dirJob.dir
  if (!dir) return
  let cancelled = false
  let handle: { abort?: () => void } | null = null
  beginProgress({
    title: '正在打包目录…',
    cancelable: true,
    cancelText: '停止打包',
    onCancel: () => {
      cancelled = true
      try {
        handle?.abort?.()
      } catch {
        /* ignore */
      }
    },
  })
  try {
    const buffer = await requestBinary(dir.url, undefined, (itemHandle) => {
      handle = itemHandle
    })
    const bytes = zip.subset(buffer, dir.dirPath)
    const name = /\.zip$/i.test(dir.filename) ? dir.filename : (dir.filename || 'archive') + '.zip'
    // 目录压缩包固定交给脚本管理器保存（GM_download），不支持时回落 Blob 保存。
    if (!(await saveBlobByManager(bytes, name))) zip.save(bytes, name)
    showToast('目录打包完成', 'success')
  } catch (error) {
    if (!cancelled) showToast('目录下载失败：' + message(error), 'error')
  } finally {
    endProgress()
  }
}