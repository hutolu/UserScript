export type GmRequestOptions = {
  method?: string
  url: string
  headers?: Record<string, string>
  data?: string
  timeout?: number
  responseType?: string
  onprogress?: (event: unknown) => void
  [key: string]: unknown
}

export type GmRequestHandle = { abort?: () => void }

export type GmDownloadOptions = {
  url: string
  name?: string
  headers?: Record<string, string>
  saveAs?: boolean
  onprogress?: (event: unknown) => void
  onload?: () => void
  onerror?: (event: unknown) => void
  ontimeout?: () => void
  onabort?: () => void
}

type Global = typeof globalThis & Record<string, unknown>

function global(): Global {
  return globalThis as Global
}

export const gm = {
  getValue<T>(key: string, fallback: T): T {
    const g = global()
    try {
      const legacy = g.GM_getValue
      if (typeof legacy === 'function') return (legacy as (key: string, fallback: T) => T)(key, fallback)
      const modern = g.GM as { getValue?: (key: string, fallback: T) => T } | undefined
      if (modern && typeof modern.getValue === 'function') return modern.getValue(key, fallback)
    } catch {
      /* 存储不可用时返回 fallback */
    }
    return fallback
  },

  setValue(key: string, value: unknown): void {
    const g = global()
    try {
      const legacy = g.GM_setValue
      if (typeof legacy === 'function') {
        ;(legacy as (key: string, value: unknown) => void)(key, value)
        return
      }
      const modern = g.GM as { setValue?: (key: string, value: unknown) => void } | undefined
      modern?.setValue?.(key, value)
    } catch {
      /* 只留内存 */
    }
  },

  info(): Record<string, unknown> | null {
    const g = global()
    try {
      const legacy = g.GM_info
      if (legacy) return legacy as Record<string, unknown>
      const modern = g.GM as { info?: Record<string, unknown> } | undefined
      return modern?.info || null
    } catch {
      return null
    }
  },

  registerMenuCommand(label: string, handler: () => void): unknown {
    const g = global()
    try {
      const legacy = g.GM_registerMenuCommand
      if (typeof legacy === 'function') return (legacy as (label: string, handler: () => void) => unknown)(label, handler)
      const modern = g.GM as { registerMenuCommand?: (label: string, handler: () => void) => unknown } | undefined
      return modern?.registerMenuCommand?.(label, handler)
    } catch {
      return null
    }
  },

  /**
   * 新标签页打开地址：管理器支持时用它（能后台插入），否则返回 false 由调用方 window.open。
   * 附件响应会让浏览器直接下载并关掉该标签页，页面本身不受影响。
   */
  openTab(url: string, options?: { active?: boolean; insert?: boolean }): boolean {
    if (!url) return false
    const g = global()
    const value = { active: options?.active === true, insert: options?.insert !== false }
    try {
      const legacy = g.GM_openInTab
      if (typeof legacy === 'function') {
        ;(legacy as (target: string, value: unknown) => unknown)(url, value)
        return true
      }
      const modern = g.GM as { openInTab?: (target: string, value: unknown) => unknown } | undefined
      if (modern && typeof modern.openInTab === 'function') {
        modern.openInTab(url, value)
        return true
      }
    } catch {
      /* 未授权/不支持：交给调用方回落 */
    }
    return false
  },

  getResourceText(name: string): string {
    const g = global()
    try {
      const legacy = g.GM_getResourceText
      if (typeof legacy === 'function') return String((legacy as (name: string) => unknown)(name) || '')
      const modern = g.GM as { getResourceText?: (name: string) => unknown } | undefined
      return String(modern?.getResourceText?.(name) || '')
    } catch {
      return ''
    }
  },

  request(options: GmRequestOptions, onHandle?: (handle: GmRequestHandle) => void): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
      const g = global()
      const legacy = g.GM_xmlhttpRequest
      const modern = g.GM as { xmlHttpRequest?: (options: Record<string, unknown>) => GmRequestHandle } | undefined
      const request = typeof legacy === 'function' ? legacy : modern?.xmlHttpRequest
      if (typeof request !== 'function') {
        reject(new Error('GM request unavailable'))
        return
      }
      const handlers = {
        onload: (response: Record<string, unknown>) => resolve(response),
        onerror: (event: unknown) => reject(new Error('network', { cause: event })),
        ontimeout: () => reject(new Error('timeout')),
        onabort: () => reject(new Error('aborted')),
      }
      try {
        // 内置 handlers 必须后展开：调用方 options 里若带了 onload/onerror 等，
        // 会把 resolve/reject 顶掉，Promise 永远不 settle
        const handle = request({ ...options, ...handlers } as GmRequestOptions)
        if (handle && typeof handle === 'object' && onHandle) onHandle(handle)
      } catch (error) {
        reject(error)
      }
    })
  },

  /**
   * 交给浏览器下载管理器（GM_download）：调用即出现下载项/保存提示，不把整份文件读进内存。
   * 管理器不支持时返回 null，调用方回落到 GM_xmlhttpRequest + Blob 保存。
   */
  download(options: GmDownloadOptions): GmRequestHandle | null {
    const g = global()
    try {
      const legacy = g.GM_download
      if (typeof legacy === 'function') {
        return ((legacy as (value: GmDownloadOptions) => unknown)(options) as GmRequestHandle) || {}
      }
      const modern = g.GM as { download?: (value: GmDownloadOptions) => unknown } | undefined
      if (modern && typeof modern.download === 'function') {
        return (modern.download(options) as GmRequestHandle) || {}
      }
    } catch {
      /* 未授权/不支持：交给调用方回落 */
    }
    return null
  },
}
