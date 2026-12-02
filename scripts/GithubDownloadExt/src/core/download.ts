import {
  DEFAULT_DOWNLOAD_PLAN,
  beginProgress,
  downloadByModes,
  endProgress,
  formatSize,
  gmRequest,
  normalizeDownloadPlan,
  openDownloadTab,
  requestBinary,
  requestBinaryWithHeaders,
  responseHeader,
  saveBlob,
  saveBlobByManager,
  updateProgress,
  zip,
} from '@hutolu/core'
import type { DownloadHandle, DownloadMode, DownloadProgress } from '@hutolu/core'
import { payloadError } from './payload'
import { buildUrl } from './target'
import type { SourceItem, Target } from './types'

/** done = 已保存；opened = 打开的是页面（新标签页）；cancelled = 用户点了「停止下载」。 */
export type DownloadOutcome = 'done' | 'opened' | 'cancelled'

/** 进度文案：3.2 MB / 12.4 MB（未知总长时只显示已下载）。 */
function sizeText(loaded: number, total: number): string {
  return total > 0 ? formatSize(loaded) + ' / ' + formatSize(total) : formatSize(loaded)
}

/**
 * 单文件下载：按下载计划依次尝试（第一项主要、第二项兜底）。
 * GM_download 与内存下载走面板内进度弹窗、可「停止下载」中止并清空；浏览器接管的方式不弹进度窗。
 */
export async function downloadFile(
  url: string,
  filename: string,
  plan: DownloadMode[] = DEFAULT_DOWNLOAD_PLAN,
  onProgress?: DownloadProgress,
): Promise<DownloadOutcome> {
  const name = filename || 'download'
  const modes = normalizeDownloadPlan(plan)
  // 只有首要方式能显示字节进度并可中止时才弹进度窗。浏览器接管（tab/direct）点完即返回、
  // 兜底不会执行，弹出进度窗只会闪一下，里面的「停止下载」也无从中止。
  const progressive = modes[0] === 'gm' || modes[0] === 'memory'
  if (!progressive) return await downloadByModes({ url, filename: name }, modes)

  let cancelled = false
  let handle: DownloadHandle | null = null
  beginProgress({
    title: '正在下载 ' + name,
    cancelable: true,
    cancelText: '停止下载',
    onCancel: () => {
      cancelled = true
      try {
        handle?.abort?.()
      } catch {
        /* 句柄可能已结束 */
      }
    },
  })
  const report: DownloadProgress = (loaded, total) => {
    if (total > 0) updateProgress(loaded, total, sizeText(loaded, total))
    onProgress?.(loaded, total)
  }
  try {
    return await downloadByModes(
      {
        url,
        filename: name,
        onProgress: report,
        onHandle: (value) => {
          handle = value
        },
        shouldStop: () => cancelled,
      },
      modes,
    )
  } catch (error) {
    if (cancelled) return 'cancelled'
    throw error
  } finally {
    endProgress()
  }
}

/**
 * 目录内单文件：取回字节 → 校验 → 保存。
 * 不走 GM_download：浏览器接管后拿不到字节，加速源「200 + 错误页」会被当成保存成功。
 * 仓库里的源码文件都很小，先进内存再存不会成为负担。
 */
export async function downloadVerified(
  url: string,
  filename: string,
  expected: number,
  onProgress?: DownloadProgress,
): Promise<DownloadOutcome> {
  const name = filename || 'download'
  let cancelled = false
  let handle: DownloadHandle | null = null
  beginProgress({
    title: '正在下载 ' + name,
    cancelable: true,
    cancelText: '停止下载',
    onCancel: () => {
      cancelled = true
      try {
        handle?.abort?.()
      } catch {
        /* 句柄可能已结束 */
      }
    },
  })
  try {
    const payload = await requestBinaryWithHeaders(
      url,
      (loaded, total) => {
        if (total > 0) updateProgress(loaded, total, sizeText(loaded, total))
        onProgress?.(loaded, total)
      },
      (value) => {
        handle = value
      },
    )
    if (cancelled) return 'cancelled'
    const invalid = payloadError({
      expected,
      actual: payload.buffer.byteLength,
      name,
      contentType: responseHeader(payload.headers, 'content-type'),
      contentLength: Number(responseHeader(payload.headers, 'content-length')) || 0,
    })
    if (invalid) throw new Error(invalid)
    if (!(await saveBlobByManager(payload.buffer, name))) saveBlob(payload.buffer, name)
    return 'done'
  } catch (error) {
    if (cancelled) return 'cancelled'
    throw error
  } finally {
    endProgress()
  }
}

/** 目录目标：整仓归档取回后裁剪出当前目录（归档必须整份处理，无法交给浏览器，同样可中止）。 */
async function downloadDirectoryArchive(url: string, target: Target): Promise<DownloadOutcome> {
  const name = /\.zip$/i.test(target.filename) ? target.filename : (target.filename || 'archive') + '.zip'
  let cancelled = false
  let handle: { abort?: () => void } | null = null
  beginProgress({
    title: '正在打包 ' + (target.dirPath || target.repo),
    cancelable: true,
    cancelText: '停止下载',
    onCancel: () => {
      cancelled = true
      try {
        handle?.abort?.()
      } catch {
        /* 句柄可能已结束 */
      }
    },
  })
  try {
    const buffer = await requestBinary(
      url,
      (loaded, total) => {
        if (total > 0) updateProgress(loaded, total, sizeText(loaded, total))
      },
      (value) => {
        handle = value
      },
    )
    if (cancelled) return 'cancelled'
    const bytes = zip.subset(buffer, target.dirPath)
    // 目录压缩包固定交给脚本管理器保存（GM_download），不支持时回落 Blob 保存。
    if (!(await saveBlobByManager(bytes, name))) zip.save(bytes as BlobPart, name)
    return 'done'
  } catch (error) {
    if (cancelled) return 'cancelled'
    throw error
  } finally {
    endProgress()
  }
}

export async function downloadSource(
  source: SourceItem,
  target: Target,
  plan: DownloadMode[] = DEFAULT_DOWNLOAD_PLAN,
): Promise<DownloadOutcome> {
  const url = buildUrl(source.url, target)
  if (!url) throw new Error('当前目标不支持这个加速源')
  // 重定向源本来就是打开落地页，与「文件怎么落地」无关；落地页要开在前台
  if (source.mode === 'redirect') {
    openDownloadTab(url, { active: true })
    return 'opened'
  }
  // 目录目标必须先整份取回再裁剪，无法交给浏览器；单文件/发行版资产按下载计划走。
  if (target.type === 'repo' && target.dirPath) return await downloadDirectoryArchive(url, target)
  return await downloadFile(url, target.filename || 'download', plan)
}

export async function measureLatency(
  source: SourceItem,
  target: Target,
  onHandle?: (handle: { abort?: () => void }) => void,
): Promise<number | 'ok' | 'error' | 'timeout'> {
  const url = buildUrl(source.url, target)
  if (!url) return 'error'
  const started = performance.now()
  try {
    await new Promise<void>((resolve, reject) => {
      gmRequest(
        {
          method: 'GET',
          url,
          responseType: 'arraybuffer',
          timeout: 5000,
          headers: { Range: 'bytes=0-0' },
        },
        (handle) => onHandle?.(handle),
      ).then((response) => {
        const status = Number(response.status) || 0
        if (status >= 200 && status < 400) resolve()
        else reject(new Error('HTTP ' + status))
      }, reject)
    })
  } catch (error) {
    const message = String((error as Error)?.message || error)
    return message.includes('timeout') ? 'timeout' : 'error'
  }
  if (source.mode === 'redirect') return 'ok'
  return Math.round(performance.now() - started)
}
