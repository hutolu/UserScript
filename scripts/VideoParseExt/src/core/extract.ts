import { cleanShareUrl, firstLink, normalizeUrl, type LinkHit } from './link'
import { platformOf, type PlatformHit } from './registry'
import { runRemoteSources, usableRemoteSources, type RemoteAttempt, type RemoteSourceOption } from './remote'
import { resolveShortLink } from './shortlink'
import { normalizeMediaInfo } from './media'
import { createHttp } from './http'
import { enrichWorkPage, parsePageHtml, parsePlatformPage } from '../platforms/pages'
import {
  errorOf,
  ParseError,
  type MediaInfo,
  type PlatformAdapter,
  type PlatformId,
} from './types'

export type ParseStage = 'idle' | 'link' | 'resolve' | 'fetch' | 'parse' | 'remote' | 'media' | 'done' | 'error'

export type ExtractInput = string | LinkHit | { url: string }

export type RemoteFallbackOptions = {
  enabled?: boolean
  sources: RemoteSourceOption[]
  budget?: number
}

export type ExtractOptions = {
  adapters: PlatformAdapter[] | Partial<Record<PlatformId, PlatformAdapter>>
  /** null / enabled:false / 没有可用源都表示不配置解析源。 */
  remote?: RemoteFallbackOptions | null
  /** 用户粘贴的原始分享文本，供 {page.share} 使用。 */
  share?: string
  signal?: AbortSignal
  http?: import('./http').HttpClient
  onStage?: (stage: ParseStage) => void
  expandShort?: boolean
}

export type ExtractResult = {
  ok: boolean
  info: MediaInfo | null
  error: ParseError | null
  /** 本地适配器的原始错误；成功降级时也保留，便于 UI 说明。 */
  localError: ParseError | null
  remoteError: ParseError | null
  /** 每个解析源的尝试记录，只给 UI 展示。 */
  remoteAttempts?: RemoteAttempt[]
  stage: 'done' | 'error'
  /** expired 由调用层决定是否重解析一次，本函数不内部重试。 */
  retryable: boolean
}

function emit(options: ExtractOptions, stage: ParseStage): void {
  try {
    options.onStage?.(stage)
  } catch {
    /* 进度回调不能影响解析结果 */
  }
}

function throwIfCanceled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new ParseError('canceled', '已取消')
}

function linkOf(input: ExtractInput): LinkHit {
  if (typeof input !== 'string') {
    const url = normalizeUrl(input.url) || ''
    const hit = platformOf(url)
    return hit
      ? { raw: input.url, url, supported: true, platform: hit.platform.id }
      : { raw: input.url, url, supported: false }
  }
  const hit = firstLink(input)
  if (!hit) throw new ParseError('unsupported', '没有识别到可用链接')
  return hit
}

function adapterOf(
  adapters: ExtractOptions['adapters'],
  id: PlatformId,
): PlatformAdapter | undefined {
  return Array.isArray(adapters) ? adapters.find((item) => item.id === id) : adapters[id]
}

function normalizeLocal(info: MediaInfo, hit: PlatformHit): MediaInfo {
  const normalized = normalizeMediaInfo({
    ...info,
    platform: hit.platform.id,
    platformName: info.platformName || hit.platform.name,
    category: info.category || hit.platform.category,
    pageUrl: info.pageUrl || hit.pageUrl,
    canonicalUrl: info.canonicalUrl || hit.canonical,
    pageKind: info.pageKind || hit.pageKind,
    fetchedBy: 'local',
  }, {
    platform: hit.platform.id,
    platformName: hit.platform.name,
    category: hit.platform.category,
    id: hit.id,
    pageUrl: hit.pageUrl,
    canonicalUrl: hit.canonical,
    fetchedBy: 'local',
  })
  if (hit.pageKind === 'work' && !normalized.tracks.length) throw new ParseError('notfound', '本地解析没有返回可用媒体直链')

  const now = Date.now()
  if (normalized.tracks.every((track) => !!track.expiresAt && track.expiresAt <= now)) {
    throw new ParseError('expired', '直链已过期')
  }
  return normalized
}

function overseasError(error: ParseError, hit: PlatformHit): ParseError {
  if (!hit.platform.overseas || error.code !== 'network') return error
  return new ParseError('offline', error.message, { status: error.status, hint: error.hint })
}

async function fetchText(
  http: import('./http').HttpClient,
  url: string,
  options: { signal?: AbortSignal; referer?: string },
): Promise<string> {
  const result = await http.request({
    method: 'GET',
    url,
    responseType: 'text',
    signal: options.signal,
    referer: options.referer,
    cacheTtl: 0,
  })
  if (result.status >= 200 && result.status < 300) return result.text
  const code = result.status === 401 || result.status === 403
    ? 'login'
    : result.status === 404
      ? 'notfound'
      : 'network'
  const message = code === 'login'
    ? '需要登录或触发了风控'
    : code === 'notfound'
      ? '内容不存在或已删除'
      : '请求失败（HTTP ' + result.status + '）'
  throw new ParseError(code, message, { status: result.status })
}

function withRemoteFailure(local: ParseError, remote: ParseError): ParseError {
  const hint = [local.hint, '解析源也失败：' + remote.message].filter(Boolean).join('；')
  return new ParseError(local.code, local.message, { status: local.status, hint })
}

async function enrichLocalWork(
  info: MediaInfo,
  hit: PlatformHit,
  http: import('./http').HttpClient,
  signal?: AbortSignal,
): Promise<MediaInfo> {
  const pageUrl = /^cv\d+$/i.test(hit.id) || hit.id.includes(':') ? '' : hit.pageUrl
  if (!pageUrl || (info.user && info.playerUrl && info.collection)) return info
  let html = ''
  try {
    html = await fetchText(http, pageUrl, { signal, referer: hit.pageUrl })
  } catch (error) {
    if (signal?.aborted || errorOf(error).code === 'canceled') throw error
    return info
  }
  return enrichWorkPage(info, hit, html)
}

function failure(
  error: unknown,
  stage: 'error',
  options: ExtractOptions,
  localError: ParseError | null = null,
  remoteError: ParseError | null = null,
  remoteAttempts: RemoteAttempt[] = [],
): ExtractResult {
  const parsed = errorOf(error)
  const local = localError || parsed
  const finalError = remoteError && parsed.code !== 'canceled' && parsed.code !== 'drm'
    ? withRemoteFailure(local, remoteError)
    : parsed
  emit(options, 'error')
  return {
    ok: false,
    info: null,
    error: finalError,
    localError: local,
    remoteError,
    remoteAttempts,
    stage,
    retryable: finalError.code === 'expired',
  }
}

/**
 * 注入式解析主流水线：识别 → 展开 → 读取 → 本地解析 → 可选远程兜底 → 整理。
 * 所有网络能力都由 http/adapters 注入，core 不依赖平台实现或全局 GM API。
 */
export async function extractMedia(input: ExtractInput, options: ExtractOptions): Promise<ExtractResult> {
  let hit: PlatformHit | null = null
  let localError: ParseError | null = null
  try {
    throwIfCanceled(options.signal)
    emit(options, 'link')
    const link = linkOf(input)
    if (!link.supported || !link.platform) throw new ParseError('unsupported', '暂不支持该链接')
    hit = platformOf(cleanShareUrl(link.url))
    if (!hit) throw new ParseError('unsupported', '暂不支持该链接')

    emit(options, 'resolve')
    if (hit.short && options.expandShort !== false) {
      const resolved = await resolveShortLink(hit.pageUrl, { http: options.http, signal: options.signal })
      throwIfCanceled(options.signal)
      hit = platformOf(cleanShareUrl(resolved.url))
      if (!hit) throw new ParseError('unsupported', '短链展开后不在支持范围')
    }

    const http = options.http || createHttp()
    throwIfCanceled(options.signal)
    emit(options, 'fetch')

    if (hit.pageKind !== 'work') {
      emit(options, 'parse')
      const info = await parsePlatformPage(hit, { http, signal: options.signal, onStage: options.onStage })
      emit(options, 'media')
      throwIfCanceled(options.signal)
      emit(options, 'done')
      return {
        ok: true,
        info,
        error: null,
        localError: null,
        remoteError: null,
        stage: 'done',
        retryable: false,
      }
    }

    if (hit.platform.mode === 'info-only') {
      const html = await fetchText(http, hit.canonical || hit.pageUrl, {
        signal: options.signal,
        referer: hit.pageUrl,
      })
      throwIfCanceled(options.signal)
      emit(options, 'parse')
      const info = parsePageHtml(hit, html)
      emit(options, 'media')
      throwIfCanceled(options.signal)
      emit(options, 'done')
      return {
        ok: true,
        info,
        error: null,
        localError: null,
        remoteError: null,
        stage: 'done',
        retryable: false,
      }
    }

    emit(options, 'parse')
    const adapter = adapterOf(options.adapters, hit.platform.id)
    if (!adapter) throw new ParseError('unsupported', '该平台尚未接入本地解析器')
    const parsed = await adapter.parse(
      {
        url: hit.pageUrl,
        id: hit.id,
        canonical: hit.canonical,
        pageKind: hit.pageKind,
        ...(hit.userId ? { userId: hit.userId } : {}),
        ...(hit.userUrl ? { userUrl: hit.userUrl } : {}),
        ...(hit.collectionId ? { collectionId: hit.collectionId } : {}),
        ...(hit.collectionUrl ? { collectionUrl: hit.collectionUrl } : {}),
      },
      { http, signal: options.signal, onStage: options.onStage },
    )
    throwIfCanceled(options.signal)
    const normalized = normalizeLocal(parsed, hit)
    const info = await enrichLocalWork(normalized, hit, http, options.signal)
    emit(options, 'media')
    throwIfCanceled(options.signal)
    emit(options, 'done')
    return {
      ok: true,
      info,
      error: null,
      localError: null,
      remoteError: null,
      stage: 'done',
      retryable: false,
    }
  } catch (error) {
    if (options.signal?.aborted) {
      return failure(new ParseError('canceled', '已取消'), 'error', options, localError)
    }
    let parsed = errorOf(error)
    if (parsed.code === 'canceled' || parsed.code === 'drm' || !hit) {
      if (parsed.code === 'network' && hit) parsed = overseasError(parsed, hit)
      return failure(parsed, 'error', options, localError)
    }
    if (hit.pageKind !== 'work' || hit.platform.mode === 'info-only') {
      parsed = overseasError(parsed, hit)
      return failure(parsed, 'error', options, localError)
    }

    localError = overseasError(parsed, hit)
    const remote = options.remote
    if (!remote || remote.enabled === false || options.signal?.aborted) {
      return failure(localError, 'error', options, localError)
    }
    if (!usableRemoteSources(hit, remote.sources).length) {
      return failure(localError, 'error', options, localError)
    }

    emit(options, 'remote')
    try {
      const run = await runRemoteSources(hit, {
        sources: remote.sources,
        budget: remote.budget,
        share: options.share,
        http: options.http,
        signal: options.signal,
      })
      if (!run.ok) return failure(localError, 'error', options, localError, run.error, run.attempts)
      throwIfCanceled(options.signal)
      const enriched = await enrichLocalWork(run.info, hit, options.http || createHttp(), options.signal)
      emit(options, 'media')
      throwIfCanceled(options.signal)
      emit(options, 'done')
      return {
        ok: true,
        info: enriched,
        error: null,
        localError,
        remoteError: null,
        remoteAttempts: run.attempts,
        stage: 'done',
        retryable: false,
      }
    } catch (remoteFailure) {
      const remoteError = errorOf(remoteFailure)
      if (remoteError.code === 'canceled' || options.signal?.aborted) {
        return failure(remoteError, 'error', options, localError, remoteError)
      }
      return failure(localError, 'error', options, localError, remoteError)
    }
  }
}
