import { computed, reactive, ref } from 'vue'
import {
  META,
  beginProgress,
  compareVersion,
  copyText,
  endProgress,
  gmRequest,
  showToast,
  updateProgress,
} from '@hutolu/core'
import { ADAPTERS } from './platforms'
import { downloadTrack, copyLink, isStreamPlaylist, openExternal } from './core/download'
import { extractMedia, type ParseStage } from './core/extract'
import { createHttp } from './core/http'
import { firstLink, selectCurrentPageInfo } from './core/link'
import { pickBest, type FileNameInfo } from './core/media'
import {
  defaultPrefs,
  exportPrefs as serializePrefs,
  importPrefs as parsePrefs,
  loadPrefs,
  savePrefs,
  type Prefs,
  type RemoteSource,
} from './core/prefs'
import { platformOf, type PlatformHit } from './core/registry'
import { testRemote, type RemoteTarget, type RemoteTestResult } from './core/remote'
import {
  createParseVariables,
  directMediaInfo,
  expandParseTemplate,
  readPlaybackUrl,
  type ParseVariables,
} from './core/target'
import {
  ERROR_TEXT,
  ParseError,
  errorOf,
  type MediaInfo,
  type MediaTrack,
  type ParseErrorCode,
  type PlatformCategory,
  type PlatformId,
} from './core/types'

export type ParsePhase = 'idle' | 'running' | 'done' | 'error'
type DownloadSource = FileNameInfo & {
  pageUrl?: string
  canonicalUrl?: string
  tracks?: MediaTrack[]
}
export type ParseFailure = {
  code: ParseErrorCode
  title: string
  action: string
  hint: string
}

export const prefs = reactive<Prefs>(loadPrefs())
export const input = ref('<page.url>')
export const category = ref<PlatformCategory | 'auto'>('auto')
export const platform = ref<PlatformId | null>(null)
export const phase = ref<ParsePhase>('idle')
export const stage = ref<ParseStage>('idle')
export const failureStage = ref<ParseStage>('idle')
export const result = ref<MediaInfo | null>(null)
export const failure = ref<ParseFailure | null>(null)
export const started = ref(false)

export const failureUrl = ref('')
export const parsedUrl = ref('')
export const parseDuration = ref(0)
export const locationUrl = ref(location.href)
export const locationHit = ref<PlatformHit | null>(platformOf(location.href))
export const playerUrl = ref('')
export const running = computed(() => phase.value === 'running')
export const currentPageInfo = computed(() => selectCurrentPageInfo(result.value, locationHit.value))
const variableInfo = currentPageInfo
const variableTrack = computed(() => {
  const info = variableInfo.value
  return info?.tracks.length ? pickTrack(info.tracks) : null
})
export const parseVariables = computed<ParseVariables>(() => createParseVariables({
  pageUrl: locationUrl.value,
  hit: locationHit.value,
  playerUrl: playerUrl.value,
  track: variableTrack.value,
  info: variableInfo.value,
}))
export const sourceTesting = ref<Record<string, boolean>>({})
export const sourceResults = ref<Record<string, RemoteTestResult>>({})

let parseController: AbortController | null = null
let parseToken = 0
let downloadController: AbortController | null = null
let downloadToken = 0

const STAGE_PROGRESS: Record<ParseStage, number> = {
  idle: 0,
  link: 1,
  resolve: 2,
  fetch: 3,
  parse: 4,
  remote: 4,
  media: 5,
  done: 5,
  error: 4,
}

function setFailure(error: unknown, url: string): void {
  const parsed = errorOf(error)
  if (parsed.code === 'canceled') {
    phase.value = 'idle'
    stage.value = 'idle'
    failure.value = null
    return
  }
  const text = ERROR_TEXT[parsed.code]
  failureStage.value = stage.value === 'error' ? 'parse' : stage.value
  phase.value = 'error'
  stage.value = 'error'
  failureUrl.value = url
  failure.value = {
    code: parsed.code,
    title: text.title,
    action: text.action,
    hint: parsed.hint || parsed.message || text.title,
  }
}

function validateSelection(raw: string, respectSelection: boolean): void {
  const link = firstLink(raw)
  if (!link?.supported || !link.platform) throw new ParseError('unsupported', '没有识别到支持平台的链接')
  const hit = platformOf(link.url)
  if (!hit) throw new ParseError('unsupported', '暂不支持该链接')
  if (prefs.enabled[hit.platform.id] === false) {
    throw new ParseError('unsupported', '该平台已在设置中关闭', { hint: '可在设置页重新启用此平台。' })
  }
  if (!respectSelection) return
  if (category.value !== 'auto' && hit.platform.category !== category.value) {
    throw new ParseError('unsupported', '链接与所选分类不一致', { hint: '请切换分类或选择自动识别。' })
  }
  if (platform.value && platform.value !== hit.platform.id) {
    throw new ParseError('unsupported', '链接与所选平台不一致', { hint: '请切换平台或选择自动识别。' })
  }
}

function acceptResult(info: MediaInfo, startedAt: number): void {
  result.value = info
  stage.value = 'done'
  phase.value = 'done'
  failure.value = null
  parseDuration.value = Date.now() - startedAt
  updateProgress(5)
}

async function executeParse(raw: string, respectSelection: boolean): Promise<void> {
  parseController?.abort()
  parseToken += 1
  const token = parseToken
  const controller = new AbortController()
  parseController = controller
  const startedAt = Date.now()

  phase.value = 'running'
  stage.value = 'link'
  failureStage.value = 'link'
  result.value = null
  failure.value = null
  failureUrl.value = firstLink(raw)?.url || raw
  parseDuration.value = 0
  beginProgress({
    title: '解析视频…',
    total: 5,
    cancelable: true,
    cancelText: '停止解析',
    onCancel: cancelParse,
  })
  updateProgress(1)

  try {
    detectLocation()
    const expanded = expandParseTemplate(raw, parseVariables.value)
    const link = firstLink(expanded)
    failureUrl.value = link?.url || expanded
    parsedUrl.value = expanded
    if (!link || !platformOf(link.url)) {
      const direct = directMediaInfo(expanded, {
        pageUrl: locationUrl.value,
        hit: locationHit.value,
        playerUrl: playerUrl.value,
        track: variableTrack.value,
        info: variableInfo.value,
        title: document.title,
      })
      if (!direct) throw new ParseError('unsupported', '没有识别到支持平台的链接或媒体直链')
      stage.value = 'media'
      updateProgress(5)
      acceptResult(direct, startedAt)
      return
    }
    validateSelection(expanded, respectSelection)
    const http = createHttp({ timeout: prefs.timeout, retry: prefs.retry })
    let extracted = await extractMedia(link, {
      adapters: ADAPTERS,
      http,
      signal: controller.signal,
      expandShort: prefs.expandShort,
      remote: {
        enabled: prefs.remoteEnabled,
        sources: prefs.remoteSources,
      },
      share: raw,
      onStage: (value) => {
        if (token !== parseToken) return
        stage.value = value
        updateProgress(STAGE_PROGRESS[value])
      },
    })

    // 直链过期时自动重解析一次；仍失败则把错误交给页面处理。
    if (!extracted.ok && extracted.retryable && !controller.signal.aborted) {
      extracted = await extractMedia(link, {
        adapters: ADAPTERS,
        http,
        signal: controller.signal,
        expandShort: prefs.expandShort,
        remote: {
          enabled: prefs.remoteEnabled,
          sources: prefs.remoteSources,
        },
        share: raw,
        onStage: (value) => {
          if (token !== parseToken) return
          stage.value = value
          updateProgress(STAGE_PROGRESS[value])
        },
      })
    }

    if (token !== parseToken || controller.signal.aborted) return
    if (!extracted.ok || !extracted.info) throw extracted.error || new ParseError('parse', '解析失败')
    if (extracted.localError && extracted.info.fetchedBy === 'remote') {
      const used = extracted.remoteAttempts?.find((item) => item.ok)?.name
      extracted.info.notice = [
        extracted.info.notice,
        '本地解析失败，已使用解析源' + (used ? '「' + used + '」' : '') + '：' + extracted.localError.message,
      ].filter(Boolean).join('；')
    }
    acceptResult(extracted.info, startedAt)
  } catch (error) {
    if (token !== parseToken) return
    setFailure(error, failureUrl.value)
    const code = errorOf(error).code
    if (!prefs.remoteEnabled && !controller.signal.aborted && ['notfound', 'network', 'offline', 'parse'].includes(code)) {
      showToast('本地解析失败，可在整理页添加解析源', 'warning')
    }
  } finally {
    if (token === parseToken) {
      parseController = null
      endProgress()
    }
  }
}

export async function runParse(text?: string): Promise<void> {
  if (typeof text === 'string') input.value = text
  const raw = input.value.trim()
  if (!raw) {
    showToast('请粘贴分享文本、口令或链接', 'warning')
    return
  }
  await executeParse(raw, true)
}

export function cancelParse(): void {
  if (!parseController && phase.value !== 'running') return
  parseToken += 1
  parseController?.abort()
  parseController = null
  phase.value = 'idle'
  stage.value = 'idle'
  failureStage.value = 'idle'
  failure.value = null
  parseDuration.value = 0
  endProgress()
}

export function detectLocation(): void {
  locationUrl.value = location.href
  locationHit.value = platformOf(location.href)
  playerUrl.value = readPlaybackUrl()
}

export function startLocationWatch(): () => void {
  let seen = location.href
  let timer = 0
  const check = () => {
    if (location.href === seen) return
    seen = location.href
    detectLocation()
  }
  const schedule = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(check, 0)
  }
  const interval = window.setInterval(check, 500)
  window.addEventListener('popstate', schedule)
  window.addEventListener('hashchange', schedule)
  return () => {
    window.clearTimeout(timer)
    window.clearInterval(interval)
    window.removeEventListener('popstate', schedule)
    window.removeEventListener('hashchange', schedule)
  }
}

export async function refreshFromLocation(): Promise<void> {
  detectLocation()
  await executeParse(location.href, false)
}

async function downloadList(tracks: MediaTrack[], title: string, source?: DownloadSource): Promise<void> {
  const usable = tracks.filter((track) => track.url && !isStreamPlaylist(track))
  if (!usable.length) {
    showToast('没有可直接下载的媒体', 'warning')
    return
  }
  downloadController?.abort()
  downloadToken += 1
  const token = downloadToken
  const controller = new AbortController()
  downloadController = controller
  let completed = 0
  let failed = 0
  let firstError = ''
  beginProgress({
    title,
    total: usable.length,
    cancelable: true,
    cancelText: '停止下载',
    onCancel: () => {
      downloadToken += 1
      controller.abort()
      downloadController = null
    },
  })

  const current = source || result.value
  const info = current && usable.some((track) => !current.tracks || current.tracks.some((item) => item.url === track.url)) ? current : undefined
  try {
    for (const track of usable) {
      if (token !== downloadToken || controller.signal.aborted) break
      try {
        await downloadTrack(track, {
          info,
          mode: prefs.downloadMode,
          template: prefs.fileName,
          timeout: 180000,
          retry: 0,
          signal: controller.signal,
        })
        completed += 1
      } catch (error) {
        if (controller.signal.aborted || token !== downloadToken) break
        failed += 1
        firstError ||= (error as Error)?.message || String(error)
      } finally {
        updateProgress(completed + failed)
      }
    }
  } finally {
    if (token === downloadToken) {
      downloadController = null
      endProgress()
    }
  }

  if (controller.signal.aborted || token !== downloadToken) return
  if (failed && !completed) showToast(firstError || '下载失败', 'error')
  else if (failed) showToast(`已完成 ${completed} 项，${failed} 项失败`, 'warning')
  else showToast(prefs.downloadMode === 'tab' ? `已打开 ${completed} 个链接` : `已下载 ${completed} 个文件`, 'success')
}

export async function doDownload(track: MediaTrack, source?: DownloadSource): Promise<void> {
  if (isStreamPlaylist(track)) {
    showToast('播放列表请复制或打开链接', 'warning')
    return
  }
  let target = track
  let info = source || result.value
  if (track.expiresAt && track.expiresAt <= Date.now()) {
    // 解析进行中不得被重解析打断：executeParse 会 abort 现有会话并清空结果
    if (phase.value === 'running') {
      showToast('正在解析中，请等待完成后再下载', 'warning')
      return
    }
    const url = info?.pageUrl || info?.canonicalUrl
    if (!url) {
      showToast('直链已过期，请重新解析', 'warning')
      return
    }
    await executeParse(url, false)
    const fresh = result.value?.tracks.find((item) => item.id === track.id
      && item.kind === track.kind
      && item.group?.id === track.group?.id)
      || result.value?.tracks.find((item) => item.url === track.url)
    if (!fresh) {
      showToast('重新解析后未找到对应直链', 'error')
      return
    }
    target = fresh
    info = result.value || info
  }
  await downloadList([target], '正在下载…', info || undefined)
}

export async function doCopy(track: MediaTrack): Promise<void> {
  try {
    await copyLink(track)
    showToast('直链已复制', 'success')
  } catch (error) {
    showToast('复制失败：' + String((error as Error)?.message || error), 'error')
  }
}

export async function copyMany(tracks: MediaTrack[]): Promise<void> {
  const urls = [...new Set(tracks.map((track) => track.url).filter(Boolean))]
  if (!urls.length) {
    showToast('没有可复制的直链', 'warning')
    return
  }
  try {
    await copyText(urls.join('\n'))
    showToast(`已复制 ${urls.length} 条直链`, 'success')
  } catch (error) {
    showToast('复制失败：' + String((error as Error)?.message || error), 'error')
  }
}

export async function downloadMany(tracks: MediaTrack[]): Promise<void> {
  await downloadList(tracks, '正在批量下载…')
}

export function openPage(url: string): void {
  if (!url) return
  try {
    openExternal(url)
  } catch (error) {
    showToast('打开失败：' + String((error as Error)?.message || error), 'error')
  }
}

export function pickTrack(tracks: MediaTrack[]): MediaTrack | null {
  return pickBest(tracks, { quality: prefs.quality, preferNoWatermark: prefs.preferNoWatermark })
    || tracks.find((track) => !isStreamPlaylist(track))
    || tracks[0]
    || null
}

export function save(): void {
  savePrefs(prefs)
}

export type RemoteSourceDraft = Omit<RemoteSource, 'id'>

function newSourceId(): string {
  const uuid = globalThis.crypto && 'randomUUID' in globalThis.crypto
    ? globalThis.crypto.randomUUID()
    : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
  return 'rs-' + uuid
}

export function addSource(draft: RemoteSourceDraft): RemoteSource {
  const source: RemoteSource = { ...draft, id: newSourceId() }
  prefs.remoteSources.push(source)
  save()
  return source
}

export function updateSource(id: string, draft: RemoteSourceDraft): boolean {
  const index = prefs.remoteSources.findIndex((item) => item.id === id)
  if (index < 0) return false
  prefs.remoteSources.splice(index, 1, { ...draft, id })
  save()
  return true
}

export function duplicateSource(id: string): RemoteSource | null {
  const index = prefs.remoteSources.findIndex((item) => item.id === id)
  if (index < 0) return null
  const source = prefs.remoteSources[index]
  const copy: RemoteSource = {
    ...source,
    id: newSourceId(),
    name: source.name + ' 副本',
    platforms: source.platforms ? [...source.platforms] : null,
    codes: { ...source.codes },
  }
  prefs.remoteSources.splice(index + 1, 0, copy)
  save()
  return copy
}

export function removeSource(id: string): void {
  const index = prefs.remoteSources.findIndex((item) => item.id === id)
  if (index < 0) return
  prefs.remoteSources.splice(index, 1)
  const { [id]: _result, ...restResults } = sourceResults.value
  const { [id]: _testing, ...restTesting } = sourceTesting.value
  sourceResults.value = restResults
  sourceTesting.value = restTesting
  save()
}

export function toggleSource(id: string, enabled: boolean): void {
  const source = prefs.remoteSources.find((item) => item.id === id)
  if (!source) return
  source.enabled = enabled
  save()
}

export function moveSource(id: string, delta: number): void {
  const list = prefs.remoteSources
  const index = list.findIndex((item) => item.id === id)
  const target = index + delta
  if (index < 0 || target < 0 || target >= list.length) return
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item)
  save()
}

function testLink(): string {
  return firstLink(input.value)?.url || 'https://www.bilibili.com/video/BV1GJ411x7h7'
}

function sourceTarget(url: string, source: RemoteSourceDraft): RemoteTarget {
  const hit = platformOf(url)
  if (!hit) return { url }
  return {
    url,
    id: hit.id,
    platform: hit.platform.id,
    platformName: hit.platform.name,
    category: hit.platform.category,
    canonical: hit.canonical,
    platformCode: source.codes[hit.platform.id] || hit.platform.id,
    ...(hit.userId ? { userId: hit.userId } : {}),
    ...(hit.userUrl ? { userUrl: hit.userUrl } : {}),
    ...(hit.collectionId ? { collectionId: hit.collectionId } : {}),
    ...(hit.collectionUrl ? { collectionUrl: hit.collectionUrl } : {}),
  }
}

export async function testSource(source: RemoteSourceDraft & { id?: string }): Promise<RemoteTestResult> {
  const key = source.id || '__draft__'
  sourceTesting.value = { ...sourceTesting.value, [key]: true }
  try {
    const result = await testRemote(sourceTarget(testLink(), source), {
      template: source.template,
      headers: source.headers,
      timeout: source.timeout,
      http: createHttp({ retry: 0 }),
    })
    sourceResults.value = { ...sourceResults.value, [key]: result }
    return result
  } finally {
    sourceTesting.value = { ...sourceTesting.value, [key]: false }
  }
}

export async function testAllSources(): Promise<void> {
  for (const source of prefs.remoteSources) {
    if (!source.enabled || !source.template.trim()) continue
    await testSource(source)
  }
}

export function exportPrefs(): string {
  return serializePrefs(prefs)
}

export function importPrefs(json: string): boolean {
  try {
    const next = parsePrefs(json)
    Object.assign(prefs, next)
    save()
    showToast('配置已导入', 'success')
    return true
  } catch (error) {
    showToast('导入失败：' + String((error as Error)?.message || error), 'error')
    return false
  }
}

export function resetPrefs(): void {
  Object.assign(prefs, defaultPrefs())
  save()
  showToast('已恢复默认配置', 'success')
}

export async function checkUpdate(channel?: string): Promise<{
  kind: 'latest' | 'newer' | 'older'
  text: string
  href?: string
  action?: string
  remote?: string
} | null> {
  const url = (channel && META.channels[channel]) || META.updateUrl
  if (!url) return null
  try {
    const response = await gmRequest({ method: 'GET', url, timeout: 15000 })
    const remote = /\/\/\s*@version\s+(\S+)/.exec(String(response.responseText || ''))?.[1] || ''
    const current = `（当前 v${META.version}）`
    if (!remote) return { kind: 'latest', text: `v${META.version}` }
    const compared = compareVersion(remote, META.version)
    if (compared > 0) return { kind: 'newer', text: `v${remote}${current}`, href: url, remote }
    if (compared < 0) return { kind: 'older', text: `该通道 v${remote}${current}`, href: url, remote }
    return { kind: 'latest', text: `v${META.version}`, remote }
  } catch {
    return null
  }
}
