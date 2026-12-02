import { gmRequest } from '../net'
import { readValue, writeValue } from '../storage'

export type PromoItem = { tag: string; text: string; href: string; src: string; alt: string }
/** 授权码的 CRC32 校验值：单个或多个，多个时命中任意一个即通过。 */
export type GateCrc32 = string | string[]
export type Gate = {
  mode: 'none' | 'password' | 'upgrade' | string
  minVersion?: string
  password?: string
  crc32?: GateCrc32
  sha256?: string
  installUrl?: string
  /** 授权码输入框下方的逐条提示，按顺序渲染，内容为 Markdown。 */
  obtain?: string[]
}
export type PromoPayload = {
  at: number
  /** 配置里的 version 数字（作者手动递增），判断「远端有没有更新」只看它。 */
  version: number
  /** 最近一次真正从远端拉到的 version；0 = 本次会话还没联网拉过。 */
  remoteVersion: number
  /** 本次拉取拿到的 version 与本地缓存不同（首次拉取也算更新）。 */
  changed: boolean
  items: PromoItem[]
  gate: Gate | null
  gateFp: string
  mode: string
  ok: boolean
  failed: boolean
  stale: boolean
  fromCache?: boolean
  error: string
}

type ConfigCache = { at?: number; version?: number; items?: PromoItem[]; gate?: Gate | null; gateFp?: string }

const TTL = 24 * 60 * 60 * 1000
const MAX_AGE = 30 * 24 * 60 * 60 * 1000

function hash(value: string): string {
  let h = 2166136261
  const text = String(value || '')
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

/**
 * 把 `crc32` 配置归一成大写、去空白、去重的数组。
 *
 * 配置里写成单个字符串（老格式）或数组（新格式）都接受；数组表示「多个有效授权码，
 * 命中任意一个即通过」。校验值统一大写，方便和 `crc32()` 的返回值直接比较。
 */
export function crc32List(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : [value]
  const list: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const code = item.trim().toUpperCase()
    if (code && !list.includes(code)) list.push(code)
  }
  return list
}

function gateFingerprint(gate: Gate | null): string {
  if (!gate || !gate.mode || gate.mode === 'none') return 'none'
  return hash(
    [
      gate.mode,
      gate.minVersion || '',
      gate.sha256 || '',
      // 多个授权码与顺序无关：排序后再拼，调换配置里的顺序不会让所有人重新进门禁
      crc32List(gate.crc32).sort().join(','),
      gate.password || '',
      gate.installUrl || '',
    ].join('|'),
  )
}

/** 广告图必须是完整地址（http(s)/data/blob），配置里不再有 base 字段。 */
function parseBanner(text: string, fallbackTag: string): PromoItem[] {
  let data: { items?: unknown[]; ads?: unknown[] }
  try {
    data = JSON.parse(String(text || ''))
  } catch {
    return []
  }
  const items = data && Array.isArray(data.items) ? data.items : data && Array.isArray(data.ads) ? data.ads : []
  return items
    .map((raw): PromoItem | null => {
      if (!raw || typeof raw !== 'object') return null
      const item = raw as Record<string, unknown>
      const label = typeof item.text === 'string' ? item.text.trim() : ''
      const image = typeof item.image === 'string' ? item.image.trim() : ''
      if (!label && !image) return null
      const tag = typeof item.tag === 'string' ? item.tag.trim() : ''
      return {
        tag: tag || fallbackTag,
        text: label,
        href: typeof item.href === 'string' ? item.href.trim() : '',
        src: image,
        alt: typeof item.alt === 'string' ? item.alt : '',
      }
    })
    .filter((item): item is PromoItem => item !== null)
}

function normalizeObtain(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
}

function normalizeGate(data: Record<string, unknown> | null): Gate | null {
  if (data && data.gate && typeof data.gate === 'object') {
    return normalizeGateShape(data.gate as Gate)
  }
  const passcode = data?.passcode as { enable?: boolean; crc32?: GateCrc32; obtain?: unknown } | undefined
  if (passcode && passcode.enable) {
    // 两条规则互相独立，不是覆盖关系：
    // 1) `enable` 决定要不要授权码 —— 为 true 就是 password 门槛；
    // 2) `crc32` 列表决定哪些码有效 —— 空列表不代表取消门禁，而是没有任何码能通过（暂停使用）。
    return { mode: 'password', crc32: crc32List(passcode.crc32), obtain: normalizeObtain(passcode.obtain) }
  }
  return null
}

/** `gate` 对象形式同样归一：obtain 逐条整理，crc32 统一成数组。 */
function normalizeGateShape(gate: Gate): Gate {
  const next: Gate = { ...gate, obtain: normalizeObtain(gate.obtain) }
  if (gate.crc32 !== undefined) next.crc32 = crc32List(gate.crc32)
  return next
}

/**
 * 门禁开着却没有任何可用凭据 = 强制门禁：任何授权码都不通过（通常用于临时停用）。
 *
 * 这是 `crc32` 列表独立生效的结果，与 `passcode.enable = false`（不要求授权码、直接放行）
 * 是两回事：前者禁止使用，后者取消门禁。
 */
export function gateBlocked(gate: Gate | null | undefined): boolean {
  if (!gate || gate.mode !== 'password') return false
  if (gate.password || gate.sha256) return false
  return crc32List(gate.crc32).length === 0
}

export function createConfig(options: {
  bannerUrl: string
  cacheKey?: string
  ttl?: number
  label?: string
  timeout?: number
}) {
  const cacheKey = options.cacheKey || 'common-banner-v1'
  const ttl = options.ttl || TTL
  let payload: PromoPayload | null = null
  let inFlight: Promise<PromoPayload> | null = null
  /** 本次会话最近一次从远端拿到的版本号，缓存命中时用它区分「本地」与「远端」。 */
  let lastRemote = 0

  const initial = readCache()
  if (initial) payload = normalize(initial, { fromCache: true })

  function readCache(): ConfigCache | null {
    const raw = readValue<ConfigCache | null>(cacheKey, null)
    if (!raw || !raw.at) return null
    if (Date.now() - (raw.at || 0) >= MAX_AGE) return null
    if (!raw.gate && !(Array.isArray(raw.items) && raw.items.length)) return null
    return raw
  }

  function normalize(raw: ConfigCache, extra?: Partial<PromoPayload>): PromoPayload {
    const gate = raw.gate || null
    return {
      at: raw.at || 0,
      version: Number(raw.version) || 0,
      remoteVersion: lastRemote,
      changed: false,
      items: Array.isArray(raw.items) ? raw.items : [],
      gate,
      gateFp: gateFingerprint(gate),
      mode: gate && gate.mode ? gate.mode : 'none',
      ok: true,
      failed: false,
      stale: false,
      error: '',
      ...(extra || {}),
    }
  }

  function get(): PromoPayload | null {
    return payload
  }

  function load(force?: boolean): Promise<PromoPayload> {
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
      url: options.bannerUrl,
      timeout: options.timeout || 15000,
      headers: { Accept: 'application/json' },
    })
      .then((response) => {
        const status = Number(response && response.status) || 0
        if (status !== 200) throw new Error('HTTP ' + status)
        const text = String(response.responseText || '')
        const data = JSON.parse(text) as Record<string, unknown>
        const items = parseBanner(text, options.label || '广告')
        const gate = normalizeGate(data)
        if (!items.length && !gate) throw new Error('empty')
        const version = Number(data.version) || 0
        // 「远端有没有更新」只认配置里的 version 数字，不看抓取时间。
        const changed = cached ? (Number(cached.version) || 0) !== version : true
        lastRemote = version
        const next: ConfigCache = { at: Date.now(), version, items, gate, gateFp: gateFingerprint(gate) }
        writeValue(cacheKey, next)
        const normalized = normalize(next, { changed })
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
        const failedPayload: PromoPayload = {
          at: 0,
          version: 0,
          remoteVersion: lastRemote,
          changed: false,
          items: [],
          gate: null,
          gateFp: 'none',
          mode: 'none',
          ok: false,
          failed: true,
          stale: true,
          fromCache: false,
          error: error?.message || 'network',
        }
        payload = failedPayload
        return failedPayload
      })
      .then((result) => {
        inFlight = null
        return result
      })
    inFlight = task
    return task
  }

  return { load, get, gateFingerprint }
}

export const promoConfig = { gateFingerprint, parseBanner, normalizeGate, crc32List, gateBlocked, createConfig }
