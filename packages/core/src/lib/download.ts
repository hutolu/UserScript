import { gm } from './gm'
import { gmRequest } from './net'

/** 单文件下载的落地方式。memory = 取回内存再保存（不依赖管理器）。 */
export type DownloadMode = 'tab' | 'direct' | 'gm' | 'memory'
/** done = 已交给浏览器/已保存；opened = 打开的是页面（新标签页）。 */
export type DownloadResult = 'done' | 'opened'
export type DownloadProgress = (loaded: number, total: number) => void
export type DownloadHandle = { abort?: () => void }

export type DownloadModeOption = { value: DownloadMode; title: string; hint: string }

export type DownloadOptions = {
  url: string
  filename?: string
  onProgress?: DownloadProgress
  onHandle?: (handle: DownloadHandle) => void
  /** 取消检查：用户在进度弹窗点了停止后，不再尝试兜底方式。 */
  shouldStop?: () => boolean
}

export const DEFAULT_DOWNLOAD_PLAN: DownloadMode[] = ['gm', 'memory']

/**
 * 四种下载方式。文案由核心统一给，脚本设置页直接渲染，避免各写一套说法：
 * - tab：新标签页打开地址，浏览器接管下载（脚本感知不到成败）
 * - direct：页面内直接触发浏览器下载（点下载按钮），不新开页面（同样感知不到成败）
 * - gm：GM_download 交给脚本管理器，能拿进度、能中止
 * - memory：脚本把文件取回内存再保存，没有管理器限制，大文件占内存
 */
export const downloadModes: DownloadModeOption[] = [
  {
    value: 'gm',
    title: '通过脚本管理器下载',
    hint: '通过 GM_download 接管，最稳定，需停留当前页面直至下载完成或自行取消',
  },
  {
    value: 'tab',
    title: '新标签页打开',
    hint: '交由浏览器原生处理，兼容性最好',
  },
  {
    value: 'direct',
    title: '直接下载',
    hint: '当前页直接触发浏览器下载，可能被浏览器拦截',
  },
  {
    value: 'memory',
    title: '内存下载',
    hint: '不推荐，极不稳定，且会有更多更多额外开销',
  },
]

function isDownloadMode(value: unknown): value is DownloadMode {
  return value === 'tab' || value === 'direct' || value === 'gm' || value === 'memory'
}

/**
 * 下载计划：按顺序最多两项，第一项主要、第二项兜底。
 * 接受数组或单个值；去重、最多两项，空计划回落到默认。
 */
export function normalizeDownloadPlan(value: unknown): DownloadMode[] {
  const list = Array.isArray(value) ? value : [value]
  const plan: DownloadMode[] = []
  for (const item of list) {
    if (!isDownloadMode(item) || plan.includes(item)) continue
    plan.push(item)
    if (plan.length >= 2) break
  }
  return plan.length ? plan : [...DEFAULT_DOWNLOAD_PLAN]
}

/** 把已经拿到的字节存成文件（Blob 下载）。 */
export function saveBlob(data: BlobPart, filename: string, type = 'application/octet-stream'): void {
  const blob = new Blob([data], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'download'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

/**
 * 页面内直接下载：点击一个 <a> 交给浏览器。
 * 跨域地址的 download 属性会被忽略，此时是否直接下载取决于服务端有没有按附件返回
 * （GitHub 的发行版资产、绝大多数加速镜像都是附件，导航会退化成下载，页面不受影响）。
 */
export function saveUrl(url: string, filename?: string): void {
  if (!url) return
  const link = document.createElement('a')
  link.href = url
  if (filename) link.download = filename
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
}

/**
 * 新标签页打开地址：附件响应会让浏览器直接开始下载并关掉该标签页。
 * 下载用后台标签（不抢焦点），落地页用 active 让它到前台。
 */
export function openDownloadTab(url: string, options?: { active?: boolean }): void {
  if (!url) return
  if (gm.openTab(url, { active: options?.active === true, insert: true })) return
  window.open(url, '_blank', 'noopener')
}

/** GM_download 的失败原因码转成可读文字（Violentmonkey / Tampermonkey 同一套）。 */
function managerError(event: unknown): string {
  const code = String((event as { error?: unknown })?.error || '')
  const text: Record<string, string> = {
    not_enabled: '脚本管理器未启用下载权限',
    not_whitelisted: '域名不在 @connect 白名单里',
    not_permitted: '脚本管理器拒绝下载',
    not_supported: '脚本管理器不支持该下载地址',
    not_succeeded: '下载未成功',
  }
  return text[code] || code || '下载失败'
}

/** GM_xmlhttpRequest 取回整份字节；有进度回调与中止句柄。 */
export function requestBinary(
  url: string,
  onProgress?: DownloadProgress,
  onHandle?: (handle: DownloadHandle) => void,
): Promise<ArrayBuffer> {
  return requestBinaryWithHeaders(url, onProgress, onHandle).then((result) => result.buffer)
}

/** 取回字节并保留响应头（要判断「200 但内容其实是错误页」时必须看 Content-Type）。 */
export async function requestBinaryWithHeaders(
  url: string,
  onProgress?: DownloadProgress,
  onHandle?: (handle: DownloadHandle) => void,
): Promise<{ buffer: ArrayBuffer; headers: string }> {
  const response = await gmRequest(
    {
      method: 'GET',
      url,
      responseType: 'arraybuffer',
      timeout: 180000,
      onprogress: (event: unknown) => {
        const item = event as { loaded?: number; total?: number }
        onProgress?.(Number(item.loaded) || 0, Number(item.total) || 0)
      },
    },
    onHandle,
  )
  const status = Number(response.status) || 0
  if (status < 200 || status >= 300) throw new Error('HTTP ' + status)
  return { buffer: response.response as ArrayBuffer, headers: String(response.responseHeaders || '') }
}

/** 从原始响应头文本里取一个字段（大小写不敏感）；没有则返回空串。 */
export function responseHeader(headers: string, name: string): string {
  const target = String(name || '').toLowerCase()
  for (const line of String(headers || '').split(/\r?\n/)) {
    const at = line.indexOf(':')
    if (at < 0) continue
    if (line.slice(0, at).trim().toLowerCase() !== target) continue
    return line.slice(at + 1).trim()
  }
  return ''
}

/**
 * 交给脚本管理器下载（GM_download）：调用即出现下载项，不把整份文件读进内存。
 * 管理器不支持时返回 null，调用方回落到 requestBinary + saveBlob。
 */
export function downloadByManager(options: DownloadOptions): Promise<void> | null {
  const { url, filename } = options
  if (!url) return null
  let settle: { resolve: () => void; reject: (error: Error) => void } | null = null
  const task = new Promise<void>((resolve, reject) => {
    settle = { resolve, reject }
  })
  const handle = gm.download({
    url,
    name: filename || undefined,
    saveAs: false,
    onprogress: (event) => {
      const item = event as { loaded?: number; total?: number }
      options.onProgress?.(Number(item.loaded) || 0, Number(item.total) || 0)
    },
    onload: () => settle?.resolve(),
    onerror: (event) => settle?.reject(new Error(managerError(event))),
    ontimeout: () => settle?.reject(new Error('下载超时')),
    onabort: () => settle?.reject(new Error('下载已取消')),
  })
  if (!handle) return null
  options.onHandle?.(handle)
  return task
}

/**
 * 把内存里生成的文件（如目录 ZIP）交给脚本管理器保存：Blob → blob: 地址 → GM_download。
 * 管理器不支持或下载失败时返回 false，由调用方回落 saveBlob / zip.save。
 * blob 地址延迟撤销：部分管理器在 onload 之后才真正读取内容。
 */
export async function saveBlobByManager(
  data: BlobPart,
  filename: string,
  type = 'application/zip',
): Promise<boolean> {
  const blob = data instanceof Blob ? data : new Blob([data], { type })
  const url = URL.createObjectURL(blob)
  const task = downloadByManager({ url, filename: filename || 'download' })
  if (!task) {
    URL.revokeObjectURL(url)
    return false
  }
  try {
    await task
    return true
  } catch {
    return false
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
}

/**
 * 按下载计划依次尝试：第一项主要、第二项兜底，失败/不支持时自动切下一项。
 * - tab：新标签页打开，返回 opened（浏览器接管，脚本感知不到后续成败）
 * - direct：页面内触发浏览器下载，返回 done（同上）
 * - gm：GM_download 接管，带进度与中止；管理器不支持或失败则尝试兜底
 * - memory：GM_xmlhttpRequest 取回整份字节再保存，带进度与中止
 */
export async function downloadByModes(
  options: DownloadOptions,
  modes?: unknown,
): Promise<DownloadResult> {
  const plan = normalizeDownloadPlan(modes)
  let lastError: unknown = null
  for (const mode of plan) {
    if (options.shouldStop?.()) break
    try {
      if (mode === 'tab') {
        openDownloadTab(options.url)
        return 'opened'
      }
      if (mode === 'direct') {
        saveUrl(options.url, options.filename)
        return 'done'
      }
      if (mode === 'gm') {
        const task = downloadByManager(options)
        if (task) {
          await task
          return 'done'
        }
        lastError = new Error('脚本管理器不支持下载')
        continue
      }
      const buffer = await requestBinary(options.url, options.onProgress, options.onHandle)
      saveBlob(buffer, options.filename || 'download')
      return 'done'
    } catch (error) {
      if (options.shouldStop?.()) throw error
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('下载失败')
}
