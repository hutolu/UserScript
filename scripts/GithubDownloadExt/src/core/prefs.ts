import { normalizeDownloadPlan, readValue, writeValue } from '@hutolu/core'
import type { DownloadMode } from '@hutolu/core'
import type { AssetType, Prefs, SourceItem, SourceMode, SourceTemplate } from './types'

export type PrefsPackage = {
  slug: string
  sources: SourceTemplate[]
  /** 包里给的是默认值，取值不可信，读进来一律过 normalize。 */
  settings: { probes: Record<string, string>; downloadPlans?: unknown }
}

/** 下载计划按文件类型分开：发行版资产 / 单文件 / 目录 / 整仓归档。 */
const PLAN_TYPES: AssetType[] = ['release', 'file', 'dir', 'repo']

/** 每类收敛成 1–2 项的有效计划，缺省项用默认计划。 */
export function normalizeDownloadPlans(raw: unknown): Record<AssetType, DownloadMode[]> {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const plans = {} as Record<AssetType, DownloadMode[]>
  for (const type of PLAN_TYPES) plans[type] = normalizeDownloadPlan(source[type])
  return plans
}

/** 偏好存储键与核心包 access 记录同体系：hutolu-<slug>-<用途>-v<N>。 */
export function stateKey(slug: string): string {
  return 'hutolu-' + slug + '-state-v1'
}

const LINK_TYPES = ['release', 'file', 'dir', 'repo']

export function defaultPrefs(pkg: PrefsPackage): Prefs {
  return {
    custom: [],
    removed: [],
    disabled: [],
    seeded: false,
    tags: {},
    modes: {},
    titles: {},
    urls: {},
    channel: '',
    settings: { probes: { ...pkg.settings.probes }, downloadPlans: normalizeDownloadPlans(pkg.settings.downloadPlans) },
  }
}

export function sourceList(value: unknown): SourceTemplate[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is SourceTemplate => {
    if (!item || typeof item !== 'object') return false
    const source = item as Partial<SourceTemplate>
    return typeof source.title === 'string' && typeof source.url === 'string'
  })
}

/** 读偏好：只读脚本存储（GM），键名 hutolu-<slug>-state-v1。 */
function readStored(slug: string): Record<string, unknown> | null {
  const stored = readValue<unknown>(stateKey(slug), null)
  if (stored && typeof stored === 'object' && !Array.isArray(stored)) return stored as Record<string, unknown>
  if (typeof stored === 'string') {
    try {
      return JSON.parse(stored) as Record<string, unknown>
    } catch {
      /* 内容坏了就按无数据处理 */
    }
  }
  return null
}

export function loadPrefs(pkg: PrefsPackage): Prefs {
  const prefs = defaultPrefs(pkg)
  const data = readStored(pkg.slug)
  if (data && typeof data === 'object') {
    prefs.custom = sourceList(data.custom)
    prefs.removed = Array.isArray(data.removed) ? data.removed.filter((item): item is string => typeof item === 'string') : []
    prefs.disabled = Array.isArray(data.disabled) ? data.disabled.filter((item): item is string => typeof item === 'string') : []
    prefs.tags = data.tags && typeof data.tags === 'object' ? (data.tags as Record<string, string[]>) : {}
    prefs.modes = data.modes && typeof data.modes === 'object' ? (data.modes as Record<string, SourceMode>) : {}
    prefs.titles = data.titles && typeof data.titles === 'object' ? (data.titles as Record<string, string>) : {}
    prefs.urls = data.urls && typeof data.urls === 'object' ? (data.urls as Record<string, string>) : {}
    prefs.channel = typeof data.channel === 'string' ? data.channel : ''
    prefs.seeded = data.seeded === true
    if (data.settings && typeof data.settings === 'object') {
      const settings = data.settings as { probes?: Record<string, string>; downloadPlans?: unknown }
      prefs.settings.probes = { ...prefs.settings.probes, ...(settings.probes || {}) }
      prefs.settings.downloadPlans = normalizeDownloadPlans(settings.downloadPlans)
    }
  }
  if (!prefs.seeded) {
    pkg.sources.forEach((source) => {
      if (source.disabled && !prefs.disabled.includes(source.url)) prefs.disabled.push(source.url)
    })
    prefs.seeded = true
  }
  return prefs
}

export function savePrefs(slug: string, prefs: Prefs): void {
  writeValue(stateKey(slug), prefs)
}

export function sourceItems(pkg: { sources: SourceTemplate[] }, prefs: Prefs): SourceItem[] {
  const items = new Map<string, SourceItem>()
  const add = (source: SourceTemplate, custom: boolean) => {
    // host 覆盖只作用于内置源：自定义源与内置源同 host 时不得继承其 URL 覆盖，
    // 否则自定义源会被劫持成内置模板（或因模板相同被去重静默吞掉）
    const template = (!custom && prefs.urls[source.host]) || source.url
    if (items.has(template)) return
    const removed = !custom && prefs.removed.includes(template)
    const disabled = !removed && prefs.disabled.includes(template)
    const tags = (prefs.tags[template] || source.type).filter((tag) => LINK_TYPES.includes(tag))
    items.set(template, {
      ...source,
      title: prefs.titles[template] || source.title,
      url: template,
      template,
      mode: prefs.modes[template] || source.mode || 'download',
      tags: tags.length ? tags : ['release'],
      custom,
      removed,
      disabled,
    })
  }
  pkg.sources.forEach((source) => add(source, false))
  prefs.custom.forEach((source) => add(source, true))
  return [...items.values()]
}

export function normalizeTags(list: string[]): string[] {
  const set = new Set(list.filter((tag) => LINK_TYPES.includes(tag)))
  return LINK_TYPES.filter((tag) => set.has(tag))
}
