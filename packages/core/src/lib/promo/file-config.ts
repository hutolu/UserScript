import { gmRequest } from '../net'
import { readValue, writeValue } from '../storage'

/**
 * 通用「远端 JSON 配置」读取器。
 *
 * 与 promo-config 的区别：只管取一份 JSON + 缓存 + 版本号，不认识广告位与门槛。
 * 脚本级独立配置（`.env.toml` 的 `[configs].script.remote` 指向的 `<id>.json`）就是这一种：
 * 同一份文件里靠 `version` 数字判断远端有没有更新，缓存过期不影响本地可用性。
 */
export type FileConfigPayload = {
  at: number
  version: number
  /** 最近一次真正从远端拉到的 version；0 = 本次会话还没联网拉过。 */
  remoteVersion: number
  data: Record<string, unknown> | null
  /** 本次拿到的 version 与本地缓存不同（首次拉取也算更新）。 */
  changed: boolean
  fromCache: boolean
  failed: boolean
  stale: boolean
  error: string
}

type FileCache = { at?: number; version?: number; data?: Record<string, unknown> }

/**
 * 脚本级总开关：只有明确写 `enable: false` 才算停用。
 *
 * 缺省（没有这个字段）、配置还没拉到、拉取失败，都按启用处理——网络故障不能把所有人锁死；
 * 作者要停用某个脚本时，在脚本自己的配置里写 `enable: false` 即可。
 */
export function isScriptEnabled(data: Record<string, unknown> | null | undefined): boolean {
  return !(data && data.enable === false)
}

const TTL = 24 * 60 * 60 * 1000
const MAX_AGE = 30 * 24 * 60 * 60 * 1000

export function createFileConfig(options: {
  url: string
  cacheKey: string
  ttl?: number
  timeout?: number
}) {
  const ttl = options.ttl || TTL
  let payload: FileConfigPayload | null = null
  let inFlight: Promise<FileConfigPayload> | null = null
  /** 本次会话最近一次从远端拿到的版本号。 */
  let lastRemote = 0

  const initial = readCache()
  if (initial) payload = normalize(initial, { fromCache: true })

  function readCache(): FileCache | null {
    const raw = readValue<FileCache | null>(options.cacheKey, null)
    if (!raw || !raw.at || !raw.data) return null
    if (Date.now() - (raw.at || 0) >= MAX_AGE) return null
    return raw
  }

  function normalize(raw: FileCache, extra?: Partial<FileConfigPayload>): FileConfigPayload {
    return {
      at: raw.at || 0,
      version: Number(raw.version) || 0,
      remoteVersion: lastRemote,
      data: raw.data || null,
      changed: false,
      fromCache: true,
      failed: false,
      stale: false,
      error: '',
      ...(extra || {}),
    }
  }

  function get(): FileConfigPayload | null {
    return payload
  }

  function load(force?: boolean): Promise<FileConfigPayload> {
    if (inFlight) {
      // 进行中的加载可能只是缓存命中；强制刷新不能拿它当结果，
      // 等它结束后再追加一次真拉取
      if (!force) return inFlight
      return inFlight.then(() => load(true))
    }
    const cached = readCache()
    if (!force && cached && Date.now() - (cached.at || 0) < ttl) {
      const next = normalize(cached, { fromCache: true })
      payload = next
      return Promise.resolve(next)
    }
    const task = gmRequest({
      method: 'GET',
      url: options.url,
      timeout: options.timeout || 15000,
      headers: { Accept: 'application/json' },
    })
      .then((response) => {
        const status = Number(response && response.status) || 0
        if (status !== 200) throw new Error('HTTP ' + status)
        const text = String(response.responseText || '')
        const data = JSON.parse(text) as Record<string, unknown>
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('不是对象')
        const version = Number(data.version) || 0
        const changed = cached ? (Number(cached.version) || 0) !== version : true
        lastRemote = version
        const next: FileCache = { at: Date.now(), version, data }
        writeValue(options.cacheKey, next)
        const normalized = normalize(next, { changed, fromCache: false })
        payload = normalized
        return normalized
      })
      .catch((error: Error) => {
        const fallback = cached || readCache()
        if (fallback) {
          const normalized = normalize(fallback, {
            fromCache: true,
            failed: true,
            stale: Date.now() - (fallback.at || 0) >= ttl,
            error: error?.message || 'network',
          })
          payload = normalized
          return normalized
        }
        const failed: FileConfigPayload = {
          at: 0,
          version: 0,
          remoteVersion: lastRemote,
          data: null,
          changed: false,
          fromCache: false,
          failed: true,
          stale: true,
          error: error?.message || 'network',
        }
        payload = failed
        return failed
      })
      .then((result) => {
        inFlight = null
        return result
      })
    inFlight = task
    return task
  }

  return { load, get }
}
