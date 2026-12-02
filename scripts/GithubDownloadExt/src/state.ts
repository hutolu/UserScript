import { computed, reactive, ref, watch } from 'vue'
import {
  META,
  beginProgress,
  compareVersion,
  endProgress,
  gm,
  gmRequest,
  latency as latencyApi,
  panel,
  platform,
  showToast,
  updateProgress,
} from '@hutolu/core'
import type { DownloadMode } from '@hutolu/core'
import { compatibleAssets, recommendedAsset } from './core/asset'
import { loadCommitInfo } from './core/commit'
import { downloadSource, measureLatency } from './core/download'
import { defaultPrefs, loadPrefs, normalizeDownloadPlans, normalizeTags, savePrefs, sourceItems, sourceList } from './core/prefs'
import { loadReleaseAssets, loadReleases } from './core/release'
import { CANONICAL_ORIGIN, parseTarget, releaseAssetTarget, sourceUsable } from './core/target'
import { PACKAGE } from './package'
import { bundle } from './config'
import type { AssetType, CommitInfo, LatencyValue, Prefs, ReleaseAsset, ReleaseInfo, SourceItem, SourceMode, Target } from './core/types'

const LATENCY_KEY = 'hutolu-GithubDownloadExt-latency-v1'
let latencyTimer = 0

function readLatency() {
  const raw = gm.getValue<unknown>(LATENCY_KEY, null)
  const out: Record<string, LatencyValue> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof key !== 'string' || !key) continue
    if (value === 'ok' || value === 'error' || value === 'timeout') out[key] = value
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value
  }
  return out
}

export function saveLatency() {
  window.clearTimeout(latencyTimer)
  latencyTimer = window.setTimeout(() => gm.setValue(LATENCY_KEY, { ...latency }), 400)
}

export function clearLatency() {
  Object.keys(latency).forEach((key) => delete latency[key])
  window.clearTimeout(latencyTimer)
  latencyTimer = 0
  gm.setValue(LATENCY_KEY, {})
}

export function setLatency(template: string, value: LatencyValue) {
  latency[template] = value
  saveLatency()
}

export const prefs = reactive<Prefs>(loadPrefs(PACKAGE))
export const target = ref<Target | null>(parseTarget(location.href))
export const sources = computed(() => sourceItems(bundle, prefs))
export const latency = reactive<Record<string, LatencyValue>>(readLatency())
export const testingMap = reactive<Record<string, boolean>>({})
export const busy = ref(false)
export const testing = ref(false)
export const started = ref(false)
export const accelMode = ref<SourceMode>('download')
export const accelQuery = ref('')

/** 按文件类型分开的下载计划：顺序最多两项，第一项主要、第二项兜底，机制在核心包里。 */
export const downloadPlans = computed<Record<AssetType, DownloadMode[]>>(() =>
  normalizeDownloadPlans(prefs.settings.downloadPlans),
)

/** 取某个类型的下载计划；目录目标（repo + dirPath）与目录内单文件都用 dir。 */
export function planOf(type: AssetType): DownloadMode[] {
  return downloadPlans.value[type] || downloadPlans.value.file
}

/**
 * 点选某类型的下载方式：未选中→按选择顺序追加，已选中→取消（至少保留一项）。
 * 已有两项时再点新的：最早的一项被替换，第二项升为主要、新的成为兜底（[A,B]+C → [B,C]）。
 * 目录压缩包固定走 GM_download（见 core/download.ts），该计划不可编辑，直接忽略。
 */
export function toggleDownloadMode(type: AssetType, mode: DownloadMode) {
  if (type === 'dir') return
  const plans = normalizeDownloadPlans(prefs.settings.downloadPlans)
  const plan = plans[type]
  const index = plan.indexOf(mode)
  if (index >= 0) {
    if (plan.length <= 1) return
    plan.splice(index, 1)
  } else {
    plan.push(mode)
    if (plan.length > 2) plan.shift()
  }
  prefs.settings.downloadPlans = plans
  save()
}

export const assetProfile = reactive({ os: platform.profile.os, arch: platform.profile.arch })
platform.refine().then((profile) => {
  assetProfile.os = profile.os
  assetProfile.arch = profile.arch
})

export const releases = ref<ReleaseInfo[]>([])
export const releasePhase = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
let releaseToken = 0
let releaseKey = ''

function releaseTarget(value: Target | null): boolean {
  if (!value) return false
  if (value.type === 'release') return true
  return /\/releases\/(tag|latest)\//.test(value.pageUrl || '') || /\/releases\/(tag|latest)$/.test(value.pageUrl || '')
}

export const isReleaseContext = computed(() => releaseTarget(target.value))
export const isReleaseAsset = computed(() => /\/releases\/(?:latest\/)?download\//.test(target.value?.url || ''))
export const latestRelease = computed<ReleaseInfo | null>(
  () => releases.value.find((item) => item.latest) || releases.value[0] || null,
)
export const currentRelease = computed<ReleaseInfo | null>(() => {
  if (!isReleaseContext.value) return null
  const list = releases.value
  if (!list.length) return null
  const tag = target.value?.tag || ''
  if (tag) return list.find((item) => item.tag === tag) || null
  return latestRelease.value
})
export const recommendedOf = computed<ReleaseAsset | null>(() => {
  const release = currentRelease.value
  return release ? recommendedAsset(release.assets, assetProfile) : null
})
export const compatibleOf = computed<ReleaseAsset[]>(() => {
  const release = currentRelease.value
  return release ? compatibleAssets(release.assets, assetProfile) : []
})
export const isLatest = computed(
  () =>
    !!currentRelease.value &&
    !!latestRelease.value &&
    currentRelease.value.tag === latestRelease.value.tag,
)
export const activeAssetName = computed(() => target.value?.filename || '')

/** 当前所选资产是否处于兼容范围（推荐项或兼容集内）；非资产目标视为兼容。 */
export const selectedCompatible = computed(() => {
  if (!isReleaseAsset.value) return true
  const name = activeAssetName.value
  if (!name) return false
  if (recommendedOf.value?.name === name) return true
  return compatibleOf.value.some((item) => item.name === name)
})

/** 加速页推荐卡：「不是最新版」「所选资产不在兼容范围」或「存在兼容资产」时显示，固定在吸顶区内。 */
export const accelRecommendVisible = computed(
  () =>
    !!currentRelease.value &&
    (!isLatest.value || !selectedCompatible.value || compatibleOf.value.length > 0),
)

async function ensureAssets(owner: string, repo: string, release: ReleaseInfo): Promise<ReleaseInfo> {
  if (release.assets.length && release.assets.length < 30) return release
  try {
    const assets = await loadReleaseAssets(owner, repo, release.tag)
    const index = releases.value.findIndex((item) => item.tag === release.tag)
    if (index >= 0) {
      releases.value[index] = { ...releases.value[index], assets }
      return releases.value[index]
    }
    return { ...release, assets }
  } catch {
    return release
  }
}

export function useAsset(asset: ReleaseAsset, release: ReleaseInfo | null = currentRelease.value) {
  const value = target.value
  if (!value || !value.owner || !value.repo || !release) return
  target.value = releaseAssetTarget(value.owner, value.repo, release.tag, asset)
}

export async function loadReleaseList() {
  const value = target.value
  if (!value || !releaseTarget(value) || !value.owner || !value.repo) return
  const key = value.owner + '/' + value.repo
  if (key !== releaseKey) {
    releaseKey = key
    releases.value = []
    releasePhase.value = 'idle'
  }
  const token = ++releaseToken
  releasePhase.value = 'loading'
  try {
    const list = await loadReleases(value.owner, value.repo)
    if (token !== releaseToken) return
    releases.value = list
    releasePhase.value = 'ready'
    if (!list.length) return
    let release = currentRelease.value || latestRelease.value
    if (!release) return
    release = await ensureAssets(value.owner, value.repo, release)
    if (token !== releaseToken) return
    if (isReleaseAsset.value) return
    // 自动选择只落在推荐范围内；没有兼容项时保持源码归档目标，绝不回落到不兼容资产。
    const pick = recommendedAsset(release.assets, assetProfile)
    if (pick) useAsset(pick, release)
  } catch {
    if (token !== releaseToken) return
    releases.value = []
    releasePhase.value = 'error'
  }
}

export async function selectRelease(tag: string) {
  const value = target.value
  const owner = value?.owner || ''
  const repo = value?.repo || ''
  if (!owner || !repo) return
  const release = releases.value.find((item) => item.tag === tag)
  if (!release) {
    showToast('未找到该发行版', 'warning')
    return
  }
  const full = await ensureAssets(owner, repo, release)
  // 只在推荐范围内自动选择；没有兼容项时回退源码归档，不选不兼容资产。
  const pick = recommendedAsset(full.assets, assetProfile)
  if (!pick) {
    const fallback = parseTarget(release.pageUrl)
    if (fallback) target.value = fallback
    showToast('该发行版没有可下载资产，已回退源码归档', 'warning')
    return
  }
  useAsset(pick, full)
}


export function save() {
  savePrefs(PACKAGE.slug, prefs)
}

export function start() {
  started.value = true
}

export function openTarget(href: string) {
  const next = parseTarget(href)
  if (next) {
    target.value = next
    return true
  }
  showToast('无法识别该 GitHub 链接', 'warning')
  return false
}

export function refreshFromLocation() {
  target.value = parseTarget(location.href)
}

export function toggleSource(item: SourceItem, enabled: boolean) {
  const template = item.template
  if (enabled) {
    prefs.disabled = prefs.disabled.filter((value) => value !== template)
    prefs.removed = prefs.removed.filter((value) => value !== template)
  } else if (!prefs.disabled.includes(template)) {
    prefs.disabled.push(template)
  }
  save()
}

export function removeSource(item: SourceItem) {
  if (item.custom) prefs.custom = prefs.custom.filter((source) => source.url !== item.template)
  else if (!prefs.removed.includes(item.template)) prefs.removed.push(item.template)
  prefs.disabled = prefs.disabled.filter((value) => value !== item.template)
  delete latency[item.template]
  save()
  saveLatency()
}

export function restoreSource(item: SourceItem) {
  prefs.removed = prefs.removed.filter((value) => value !== item.template)
  prefs.disabled = prefs.disabled.filter((value) => value !== item.template)
  save()
}

export function setMode(item: SourceItem, mode: SourceMode) {
  prefs.modes[item.template] = mode
  save()
}

export function toggleTag(item: SourceItem, tag: string) {
  const set = new Set(item.tags)
  if (set.has(tag)) set.delete(tag)
  else set.add(tag)
  const tags = ['release', 'file', 'dir', 'repo'].filter((key) => set.has(key))
  prefs.tags[item.template] = tags
  save()
}

export function setTitle(item: SourceItem, title: string) {
  const value = title.trim()
  if (!value) delete prefs.titles[item.template]
  else prefs.titles[item.template] = value
  save()
}

export function updateSource(
  item: SourceItem,
  input: { title: string; url: string; mode?: SourceMode; tags?: string[] },
): boolean {
  const nextUrl = input.url.trim()
  const title = input.title.trim() || item.title
  if (!/^https?:\/\//i.test(nextUrl)) {
    showToast('地址需要以 http(s):// 开头', 'warning')
    return false
  }
  let host = item.host
  try {
    host = new URL(nextUrl.replace(/<[^>]+>/g, 'x')).hostname
  } catch {
    showToast('地址格式不正确', 'warning')
    return false
  }
  const oldTemplate = item.template
  if (item.custom) {
    const source = prefs.custom.find((entry) => entry.url === oldTemplate)
    if (source) {
      source.title = title
      source.url = nextUrl
      source.host = host
    }
  } else if (nextUrl !== oldTemplate) {
    prefs.urls[item.host] = nextUrl
  }
  prefs.titles[nextUrl] = title
  if (input.mode) prefs.modes[nextUrl] = input.mode
  if (input.tags) prefs.tags[nextUrl] = normalizeTags(input.tags)
  if (oldTemplate !== nextUrl) {
    const migrate = (list: string[]) => {
      const index = list.indexOf(oldTemplate)
      if (index >= 0) list[index] = nextUrl
    }
    migrate(prefs.disabled)
    migrate(prefs.removed)
    if (!input.tags && prefs.tags[oldTemplate]) {
      prefs.tags[nextUrl] = prefs.tags[oldTemplate]
    }
    if (!input.mode && prefs.modes[oldTemplate]) {
      prefs.modes[nextUrl] = prefs.modes[oldTemplate]
    }
    delete prefs.tags[oldTemplate]
    delete prefs.modes[oldTemplate]
    delete prefs.titles[oldTemplate]
    prefs.titles[nextUrl] = title
  }
  save()
  return true
}

export function addCustomSource(input: { title: string; url: string; type: string[]; mode?: SourceMode }) {
  const title = input.title.trim()
  const url = input.url.trim()
  if (!title || !/^https?:\/\//i.test(url)) {
    showToast('请填写名称与 http(s) 地址', 'warning')
    return false
  }
  if (prefs.custom.some((source) => source.url === url)) {
    showToast('该地址已存在', 'warning')
    return false
  }
  let host = ''
  try {
    host = new URL(url.replace(/<[^>]+>/g, 'x')).hostname
  } catch {
    showToast('地址格式不正确', 'warning')
    return false
  }
  prefs.custom.push({ title, host, url, disabled: false, type: input.type })
  prefs.disabled = prefs.disabled.filter((value) => value !== url)
  prefs.modes[url] = input.mode || 'download'
  prefs.tags[url] = normalizeTags(input.type)
  save()
  return true
}

export function setProbe(key: string, value: string) {
  const next = value.trim()
  // 允许清空（回退默认），否则必须是 http(s) 地址，坏探针只会静默测速失败
  if (next && !/^https?:\/\//i.test(next)) {
    showToast('探针地址需要以 http(s):// 开头', 'warning')
    return
  }
  prefs.settings.probes[key] = next
  save()
}

export function resetPrefs() {
  const defaults = defaultPrefs(PACKAGE)
  Object.assign(prefs, defaults)
  clearLatency()
  save()
}

export function exportConfig(): string {
  return JSON.stringify(
    {
      custom: prefs.custom,
      removed: prefs.removed,
      disabled: prefs.disabled,
      tags: prefs.tags,
      modes: prefs.modes,
      titles: prefs.titles,
      urls: prefs.urls,
      channel: prefs.channel,
      settings: prefs.settings,
    },
    null,
    2,
  )
}

export function importConfig(text: string): boolean {
  try {
    const data = JSON.parse(text) as Partial<Prefs>
    const defaults = defaultPrefs(PACKAGE)
    // custom 逐项过滤（title/url 必须是字符串），畸形条目直接丢弃，不能整包赋值
    prefs.custom = Array.isArray(data.custom) ? sourceList(data.custom) : defaults.custom
    prefs.removed = Array.isArray(data.removed) ? data.removed.filter((item): item is string => typeof item === 'string') : defaults.removed
    prefs.disabled = Array.isArray(data.disabled) ? data.disabled.filter((item): item is string => typeof item === 'string') : defaults.disabled
    prefs.tags = data.tags && typeof data.tags === 'object' ? data.tags : defaults.tags
    prefs.modes = data.modes && typeof data.modes === 'object' ? data.modes : defaults.modes
    prefs.titles = data.titles && typeof data.titles === 'object' ? data.titles : defaults.titles
    prefs.urls = data.urls && typeof data.urls === 'object' ? data.urls : defaults.urls
    prefs.channel = typeof data.channel === 'string' ? data.channel : defaults.channel
    // probes 以内置默认为底、导入值只收字符串，防止脏数据混进测速配置；下载计划按类型收敛
    const imported = data.settings as { probes?: Record<string, unknown>; downloadPlans?: unknown } | undefined
    const probes = imported && imported.probes && typeof imported.probes === 'object'
      ? Object.fromEntries(Object.entries(imported.probes).filter(([, value]) => typeof value === 'string'))
      : {}
    prefs.settings = {
      probes: { ...PACKAGE.settings.probes, ...(probes as Record<string, string>) },
      downloadPlans: normalizeDownloadPlans(imported?.downloadPlans),
    }
    save()
    showToast('配置已导入', 'success')
    return true
  } catch {
    showToast('配置文件格式不正确', 'error')
    return false
  }
}

export function availableSources(type: string, value: Target | null = target.value): SourceItem[] {
  // 目录目标（repo + dirPath）按 dir 类型取源：dir 标记 = 参与逐文件分流下载，不是源直接支持下载目录。
  const effective = value && value.type === 'repo' && value.dirPath ? 'dir' : type
  return sources.value.filter(
    (item) => !item.disabled && !item.removed && item.tags.includes(effective) && sourceUsable(item.url, value),
  )
}

export function anySources(type: string): SourceItem[] {
  return sources.value.filter((item) => !item.removed && (item.tags.includes(type) || item.tags.includes('repo')))
}

export async function download(item: SourceItem) {
  const value = target.value
  if (!value) {
    showToast('先选择一个下载目标', 'warning')
    return
  }
  if (busy.value) return
  busy.value = true
  try {
    // 下载过程按对应类型的计划落地（主要 → 兜底）；GM_download / 内存下载有面板内进度弹窗，可「停止下载」中止并清空。
    const planType: AssetType = value.type === 'repo' && value.dirPath ? 'dir' : value.type
    const result = await downloadSource(item, value, planOf(planType))
    if (result === 'opened') showToast('已在新标签页打开', 'success')
    else if (result === 'cancelled') showToast('已停止下载', 'info')
    else showToast('已开始下载 ' + (value.filename || '文件'), 'success')
  } catch (error) {
    showToast('下载失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    busy.value = false
  }
}

/** 按目标类型取设置页的延迟探针；探针缺失或解析失败时回退当前目标。 */
function probeTarget(type: AssetType): Target | null {
  const href = String(prefs.settings.probes[type] || PACKAGE.settings.probes[type] || '').trim()
  return href ? parseTarget(href) : null
}

export async function testSource(item: SourceItem) {
  if (!target.value || testingMap[item.template]) return
  const probe = probeTarget(target.value.type) || target.value
  testingMap[item.template] = true
  try {
    const value = await measureLatency(item, probe)
    setLatency(item.template, value)
    return value
  } finally {
    delete testingMap[item.template]
  }
}

const TEST_CONCURRENCY = 16

export async function testAll(mode?: SourceMode) {
  if (!target.value || testing.value) return
  const currentTarget = target.value
  const probe = probeTarget(currentTarget.type) || currentTarget
  // 目录目标要按 dir 取源（tag 判定看第二个参数），探针只用来判「能不能拼出地址」。
  const sourceType = currentTarget.type === 'repo' && currentTarget.dirPath ? 'dir' : currentTarget.type
  const list = availableSources(sourceType, probe).filter((item) => !mode || item.mode === mode)
  if (!list.length) return
  let cancelled = false
  let done = 0
  let nextIndex = 0
  const handles = new Set<{ abort?: () => void }>()
  testing.value = true
  beginProgress({
    title: '正在测试加速源…',
    total: list.length,
    cancelable: true,
    cancelText: '停止测速',
    onCancel: () => {
      cancelled = true
      handles.forEach((handle) => {
        try {
          handle.abort?.()
        } catch {
          /* ignore */
        }
      })
      handles.clear()
    },
  })

  const worker = async () => {
    while (!cancelled) {
      const index = nextIndex++
      if (index >= list.length) return
      const item = list[index]
      testingMap[item.template] = true
      let handle: { abort?: () => void } | null = null
      try {
        const value = await measureLatency(item, probe, (itemHandle) => {
          handle = itemHandle
          handles.add(itemHandle)
        })
        if (!cancelled) setLatency(item.template, value)
      } catch {
        if (!cancelled) setLatency(item.template, 'error')
      } finally {
        if (handle) handles.delete(handle)
        delete testingMap[item.template]
        done++
        updateProgress(done)
      }
    }
  }

  try {
    // 并发探测错开启动：16 行同时切入“正在测速”会一次性重渲染 16 行 Vuetify 结构，主线程直接卡住上百毫秒。
    await Promise.all(
      Array.from({ length: Math.min(TEST_CONCURRENCY, list.length) }, (_, index) => {
        return new Promise<void>((resolve) => {
          window.setTimeout(() => {
            worker().then(resolve)
          }, index * 20)
        })
      }),
    )
  } finally {
    list.forEach((item) => {
      delete testingMap[item.template]
    })
    testing.value = false
    endProgress()
  }
}

function latencyScore(value: LatencyValue | undefined) {
  if (typeof value === 'number') return value
  if (value === 'ok') return 0
  return Number.POSITIVE_INFINITY
}

export function sortByLatency(list: SourceItem[]): SourceItem[] {
  return [...list].sort((left, right) => {
    const leftValue = latency[left.template]
    const rightValue = latency[right.template]
    const a = latencyApi.rank(leftValue)
    const b = latencyApi.rank(rightValue)
    if (a !== b) return a - b
    if (a === 0) {
      const diff = latencyScore(leftValue) - latencyScore(rightValue)
      if (diff) return diff
    }
    if (left.custom !== right.custom) return left.custom ? -1 : 1
    return left.title.localeCompare(right.title)
  })
}

export async function checkUpdate(channel?: string): Promise<{ kind: 'latest' | 'newer' | 'older'; text: string; href?: string; action?: string; remote?: string } | null> {
  const url = (channel && META.channels[channel]) || META.updateUrl
  if (!url) return null
  try {
    const response = await gmRequest({ method: 'GET', url, timeout: 15000 })
    const text = String(response.responseText || '')
    const remote = /\/\/\s*@version\s+(\S+)/.exec(text)?.[1] || ''
    const current = '（当前 v' + META.version + '）'
    if (!remote) return { kind: 'latest', text: 'v' + META.version }
    const compared = compareVersion(remote, META.version)
    if (compared > 0) return { kind: 'newer', text: 'v' + remote + current, href: url, remote }
    if (compared < 0) return { kind: 'older', text: '该通道 v' + remote + current, href: url, remote }
    return { kind: 'latest', text: 'v' + META.version, remote }
  } catch {
    return null
  }
}

function resetReleaseState() {
  releaseToken++
  releaseKey = ''
  releases.value = []
  releasePhase.value = 'idle'
}

export const commitInfo = ref<CommitInfo | null>(null)
export const commitPhase = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
export const commitError = ref('')
let commitToken = 0

/** 目录浏览作用域：进入 tree 页后建立；在其下选中子文件（blob 目标）时保持，离开仓库/ref 才清空。 */
export type DirScope = { owner: string; repo: string; ref: string; dirPath: string }
export const dirScope = ref<DirScope | null>(null)

/** 目标变化时同步目录作用域：tree 页建立/切换作用域，作用域内的子文件选中不清空。 */
function syncDirScope(value: Target | null) {
  const scope = dirScope.value
  const sameRepo =
    !!value &&
    !!scope &&
    value.type !== 'release' &&
    value.owner === scope.owner &&
    value.repo === scope.repo &&
    (value.ref || 'HEAD') === (scope.ref || 'HEAD')
  let next = sameRepo ? scope : null
  if (value && value.type === 'repo' && !!value.dirPath && value.pageUrl.includes('/tree/')) {
    if (!next || next.dirPath !== value.dirPath) {
      next = { owner: value.owner, repo: value.repo, ref: value.ref, dirPath: value.dirPath }
    }
  } else if (next && value && value.type === 'file' && (value.dirPath || '') !== next.dirPath) {
    // 作用域外的独立文件（如直接粘贴的 blob 链接）：脱离目录作用域
    next = null
  }
  dirScope.value = next
}

/** 当前目标是否是目录作用域内选中的子文件。 */
export function inDirScope(value: Target | null): boolean {
  const scope = dirScope.value
  return (
    !!value &&
    !!scope &&
    value.owner === scope.owner &&
    value.repo === scope.repo &&
    (value.ref || 'HEAD') === (scope.ref || 'HEAD') &&
    (value.dirPath || '') === scope.dirPath
  )
}

/** 提交信息跟随作用域：目录内选中的子文件沿用目录的提交（与发行版资产沿用 tag 一致）。 */
function commitQueryTarget(value: Target): Target {
  if (value.type === 'file' && inDirScope(value)) {
    const scope = dirScope.value!
    const dir = scope.dirPath
      ? '/' + scope.dirPath.split('/').filter(Boolean).map(encodeURIComponent).join('/')
      : ''
    const scoped = parseTarget(
      CANONICAL_ORIGIN + '/' + scope.owner + '/' + scope.repo + '/tree/' + encodeURIComponent(scope.ref || 'HEAD') + dir,
    )
    if (scoped) return scoped
  }
  return value
}

/** 与当前目标相关的最新提交：单文件/目录 = 该内容路径，整仓 = ref，发行版 = tag；无 owner/repo 的目标不查询。 */
async function loadCommit() {
  const value = target.value
  const token = ++commitToken
  if (!value || !value.owner || !value.repo || value.requiresUrlTemplate) {
    commitInfo.value = null
    commitPhase.value = 'idle'
    commitError.value = ''
    return
  }
  commitPhase.value = 'loading'
  commitError.value = ''
  try {
    const info = await loadCommitInfo(commitQueryTarget(value))
    if (token !== commitToken) return
    commitInfo.value = info
    commitPhase.value = 'ready'
  } catch (error) {
    if (token !== commitToken) return
    commitInfo.value = null
    commitError.value = String((error as Error)?.message || error)
    commitPhase.value = 'error'
  }
}

watch(
  [() => panel.open, target],
  ([open]) => {
    if (!open) return
    if (isReleaseContext.value) {
      void loadReleaseList()
    } else {
      resetReleaseState()
    }
    syncDirScope(target.value)
    void loadCommit()
  },
  { immediate: true },
)
