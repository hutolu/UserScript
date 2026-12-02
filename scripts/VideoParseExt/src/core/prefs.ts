import { readValue, writeValue } from '@hutolu/core'
import pkg from 'virtual:htl-package'
import { PLATFORMS } from './registry'
import type { PlatformId } from './types'

export const PREFS_KEY = 'hutolu-VideoParseExt-state-v1'
export const THEME_KEY = 'hutolu-VideoParseExt-theme-v1'

/** 一个解析源（机器人）：URL 模板 + 请求头 + 平台范围 + 每平台自定义代号。 */
export type RemoteSource = {
  id: string
  name: string
  template: string
  headers: string
  timeout: number
  enabled: boolean
  /** null = 全部平台；数组 = 仅这些平台。 */
  platforms: PlatformId[] | null
  /** 平台 → 自定义代号；缺失或留空回落内部平台 ID。 */
  codes: Partial<Record<PlatformId, string>>
}

export type Prefs = {
  enabled: Record<PlatformId, boolean>
  quality: 'origin' | '1080' | '720' | 'audio'
  preferNoWatermark: boolean
  expandShort: boolean
  timeout: number
  retry: number
  remoteEnabled: boolean
  remoteSources: RemoteSource[]
  downloadMode: 'blob' | 'tab'
  fileName: string
  channel: string
  theme: 'light' | 'dark' | 'auto'
}

const PLATFORM_IDS = new Set<string>(PLATFORMS.map((platform) => platform.id))

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function string(value: unknown, fallback: string, maxLength = 2048): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback
}

function integer(value: unknown, fallback: number, min: number, max: number): number {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback
}

function oneOf<T extends string>(value: unknown, values: readonly T[], fallback: T): T {
  return typeof value === 'string' && values.includes(value as T) ? value as T : fallback
}

function makeId(seed: string): string {
  return 'rs-' + seed
}

/** 清洗单个解析源；非法结构返回 null，由调用方跳过。 */
export function sanitizeRemoteSource(value: unknown, index = 0, used?: Set<string>): RemoteSource | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const source = value as Record<string, unknown>
  let id = string(source.id, '', 64).trim()
  if (!id || (used && used.has(id))) {
    const base = makeId(Date.now().toString(36) + '-' + index)
    id = base
    let suffix = 1
    while (used && used.has(id)) id = base + '-' + suffix++
  }
  used?.add(id)

  let platforms: PlatformId[] | null = null
  if (Array.isArray(source.platforms)) {
    const list = [...new Set(source.platforms.filter((item): item is PlatformId => (
      typeof item === 'string' && PLATFORM_IDS.has(item)
    )))]
    platforms = list.length ? list : null
  }

  const codes: Partial<Record<PlatformId, string>> = {}
  const rawCodes = record(source.codes)
  Object.entries(rawCodes).forEach(([key, item]) => {
    if (!PLATFORM_IDS.has(key) || typeof item !== 'string') return
    const code = item.trim().slice(0, 32)
    if (code) codes[key as PlatformId] = code
  })

  return {
    id,
    name: string(source.name, '', 64).trim() || '解析源 ' + (index + 1),
    template: string(source.template, '', 2048).trim(),
    headers: string(source.headers, '', 8192),
    timeout: integer(source.timeout, 15000, 3000, 30000),
    enabled: bool(source.enabled, true),
    platforms,
    codes,
  }
}

export function sanitizeRemoteSources(value: unknown): RemoteSource[] {
  if (!Array.isArray(value)) return []
  const used = new Set<string>()
  return value
    .map((item, index) => sanitizeRemoteSource(item, index, used))
    .filter((item): item is RemoteSource => !!item)
}

/** 旧版单接口字段 → 一条解析源；仅在没有 remoteSources 字段时执行，保证幂等。 */
function migrateLegacySource(source: Record<string, unknown>): RemoteSource[] {
  const template = string(source.remoteTemplate, '').trim()
  if (!template) return []
  return [{
    id: 'rs-legacy-default',
    name: '默认解析源',
    template,
    headers: string(source.remoteHeaders, '', 8192),
    timeout: integer(source.remoteTimeout, 15000, 3000, 30000),
    enabled: true,
    platforms: null,
    codes: {},
  }]
}

/** data.js 经 virtual:htl-package 注入，是默认偏好的唯一真源。 */
export function defaultPrefs(): Prefs {
  const settings = record(pkg.settings)
  const enabled = {} as Record<PlatformId, boolean>
  PLATFORMS.forEach((platform) => {
    enabled[platform.id] = bool(record(settings.enabled)[platform.id], true)
  })
  return {
    enabled,
    quality: oneOf(settings.quality, ['origin', '1080', '720', 'audio'] as const, 'origin'),
    preferNoWatermark: bool(settings.preferNoWatermark, true),
    expandShort: bool(settings.expandShort, true),
    timeout: integer(settings.timeout, 12000, 3000, 30000),
    retry: integer(settings.retry, 1, 0, 3),
    remoteEnabled: bool(settings.remoteEnabled, false),
    remoteSources: sanitizeRemoteSources(settings.remoteSources),
    downloadMode: oneOf(settings.downloadMode, ['blob', 'tab'] as const, 'blob'),
    fileName: string(settings.fileName, '{author}-{title}', 200),
    channel: string(settings.channel, '', 64),
    theme: oneOf(settings.theme, ['light', 'dark', 'auto'] as const, 'auto'),
  }
}

export function sanitizePrefs(value: unknown): Prefs {
  const defaults = defaultPrefs()
  const source = record(value)
  const enabled = record(source.enabled)
  PLATFORMS.forEach((platform) => {
    defaults.enabled[platform.id] = bool(enabled[platform.id], defaults.enabled[platform.id])
  })
  const remoteSources = source.remoteSources === undefined
    ? migrateLegacySource(source)
    : sanitizeRemoteSources(source.remoteSources)
  return {
    enabled: defaults.enabled,
    quality: oneOf(source.quality, ['origin', '1080', '720', 'audio'] as const, defaults.quality),
    preferNoWatermark: bool(source.preferNoWatermark, defaults.preferNoWatermark),
    expandShort: bool(source.expandShort, defaults.expandShort),
    timeout: integer(source.timeout, defaults.timeout, 3000, 30000),
    retry: integer(source.retry, defaults.retry, 0, 3),
    remoteEnabled: bool(source.remoteEnabled, defaults.remoteEnabled),
    remoteSources,
    downloadMode: oneOf(source.downloadMode, ['blob', 'tab'] as const, defaults.downloadMode),
    fileName: string(source.fileName, defaults.fileName, 200),
    channel: string(source.channel, defaults.channel, 64),
    theme: oneOf(source.theme, ['light', 'dark', 'auto'] as const, defaults.theme),
  }
}

export function loadPrefs(): Prefs {
  const prefs = sanitizePrefs(readValue<unknown>(PREFS_KEY, null))
  const theme = readValue<unknown>(THEME_KEY, null)
  if (theme === 'light' || theme === 'dark' || theme === 'auto') prefs.theme = theme
  return prefs
}

export function savePrefs(prefs: Prefs): void {
  const clean = sanitizePrefs(prefs)
  writeValue(PREFS_KEY, clean)
  writeValue(THEME_KEY, clean.theme)
}

export function exportPrefs(prefs: Prefs = loadPrefs()): string {
  return JSON.stringify(sanitizePrefs(prefs), null, 2)
}

export function importPrefs(json: string): Prefs {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    throw new Error('配置文件格式不正确')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('配置文件格式不正确')
  const prefs = sanitizePrefs(value)
  savePrefs(prefs)
  return prefs
}
