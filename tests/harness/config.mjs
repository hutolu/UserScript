/**
 * config - 2026/11/27 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 配置来源：`.env.toml` 的 [configs] 段（core / script × local / remote）。
 *   <part>.remote —— 线上真实配置（script 里的 <id> 替换为脚本目录名）
 *   <part>.local  —— 仓库内的模拟配置（默认即 configs/*）
 * 旧的 [remote] / [local] 两段写法仍可读，作为回退。
 * 核心配置全局、独立脚本配置按脚本各自在面板里选本地/远程，只存在进程内，重启复位为 local。
 *
 * 两段配置**完全分开**、各自取数、各自报错：
 *   core   —— 全站共用（广告位 + 门槛），取不到就整份配置不可用；
 *   script —— 每个脚本独立的一份，只覆盖该脚本的字段，缺失是正常状态。
 * 所以这里不做「合在一起再报一个错」，而是给出 `parts`，面板逐条显示是哪一个地址、
 * 什么状态、为什么失败（HTTP 状态 / 是否返回 HTML / JSON 解析位置 / 超时）。
 * 核心不写死任何域名：匹配规则仍优先取配置自己的 bannerMatch。
 */
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './sites.mjs'
import { configsConfig, legacyConfigs } from '../../tooling/lib/env.mjs'

export const SOURCES = ['local', 'remote']
export const PARTS = ['core', 'script']

/** 两份配置的名字，面板与日志共用一处，避免各写各的。 */
export const PART_LABEL = { core: '核心配置', script: '独立脚本配置' }

/** `.env.toml` 缺失时 local 回退到仓库内置路径，remote 视为未配置。 */
const FALLBACK = {
  local: {
    core: 'configs/data.json',
    script: 'configs/scripts/<id>.json',
  },
  remote: { core: '', script: '' },
}

const REMOTE_TTL = 15_000
const REMOTE_TIMEOUT = 6000

const localCache = new Map()
const remoteCache = new Map()

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** 把响应体压成一行片段，报错里带上一点点内容，够判断是不是打到了错误页。 */
function brief(value, max = 80) {
  const line = String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
  return line.length > max ? line.slice(0, max) + '…' : line
}

/** 解析 [configs]（core/script × local/remote）；旧的 [remote]/[local] 两段写法作为回退。 */
export function configEndpoints() {
  let configs = {}
  let legacy = {}
  try {
    configs = configsConfig()
    legacy = legacyConfigs()
  } catch (error) {
    console.warn('[harness] 读取 .env.toml 失败：' + ((error && error.message) || error))
  }
  const pick = (part, source, fallback) =>
    text(configs[part] && configs[part][source]) || text(legacy[source] && legacy[source][part]) || fallback
  return {
    local: {
      core: pick('core', 'local', FALLBACK.local.core),
      script: pick('script', 'local', FALLBACK.local.script),
    },
    remote: {
      core: pick('core', 'remote', FALLBACK.remote.core),
      script: pick('script', 'remote', FALLBACK.remote.script),
    },
  }
}

/**
 * 核心配置一份来源（全局），独立脚本配置按脚本 id 各一份；只存在进程内，重启复位。
 * `script` 只保存显式切换过的脚本，未切换的跟随 `scriptDefault`。
 */
export function createConfigSourceStore(initial = 'local') {
  const fallback = SOURCES.includes(initial) ? initial : 'local'
  const state = { core: fallback, scriptDefault: fallback, script: new Map() }
  const sourceOf = (part, id) =>
    part === 'core' ? state.core : state.script.get(String(id || '')) || state.scriptDefault
  return {
    sourceOf,
    get() {
      return { core: state.core, scriptDefault: state.scriptDefault, script: Object.fromEntries(state.script) }
    },
    set(part, next, id) {
      if (!PARTS.includes(part)) throw new Error('未知配置段 ' + (part || '(空)') + '，可用：' + PARTS.join('/'))
      if (!SOURCES.includes(next)) throw new Error('未知配置来源 ' + (next || '(空)') + '，可用：' + SOURCES.join('/'))
      if (part === 'core') {
        state.core = next
        clearWarnings()
        return
      }
      const key = String(id || '').trim()
      if (!key) throw new Error('独立脚本配置需要指定脚本 id')
      state.script.set(key, next)
      clearWarnings()
    },
    snapshot() {
      return { sources: { core: state.core, script: Object.fromEntries(state.script) } }
    },
  }
}

function coreSourceOf(sources) {
  return sources && SOURCES.includes(sources.core) ? sources.core : 'local'
}

function scriptSourceOf(sources, id) {
  if (!sources) return 'local'
  const map = sources.script
  if (typeof map === 'string') return SOURCES.includes(map) ? map : 'local'
  if (map && typeof map === 'object' && SOURCES.includes(map[id])) return map[id]
  return SOURCES.includes(sources.scriptDefault) ? sources.scriptDefault : 'local'
}

/* ---------- 告警去重：同一段/同一原因只打印一次 ---------- */

const warned = new Set()

function warnOnce(key, message) {
  if (warned.has(key)) return
  warned.add(key)
  console.warn('[harness] ' + message)
}

function clearWarnings() {
  warned.clear()
}

function scriptUrlOf(template, id) {
  return template ? template.split('<id>').join(id) : ''
}

function statKey(file) {
  try {
    const stat = fs.statSync(file)
    return stat.mtimeMs + ':' + stat.size
  } catch {
    return 'missing'
  }
}

/**
 * 单份配置的状态 —— 两段配置的唯一形状（不含 value，面板注入不会带上整份配置）。
 * state: ok | missing | empty | error | off
 *   missing / empty / off 对可选配置降级为 missing（脚本没有独立配置是正常状态），
 *   对核心配置一律升级为 error（没有核心配置整份都不可用）。
 */
function toPart(part, source, url, fetched, optional) {
  let state = fetched.state
  if (optional && (state === 'missing' || state === 'empty' || state === 'off')) state = 'missing'
  if (!optional && (state === 'missing' || state === 'empty' || state === 'off')) state = 'error'
  return {
    part,
    label: PART_LABEL[part],
    source,
    url,
    state,
    status: fetched.status || 0,
    ok: state === 'ok',
    error: state === 'ok' ? '' : fetched.error,
  }
}

/* ---------- 本地模拟配置 ---------- */

function readLocalJson(file, optional) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/')
  if (!fs.existsSync(file)) {
    return {
      value: null,
      state: 'missing',
      status: 0,
      error: optional ? '文件不存在（该脚本没有独立配置，正常）' : '文件不存在',
    }
  }
  let body = ''
  try {
    body = fs.readFileSync(file, 'utf8').trim()
  } catch (error) {
    return { value: null, state: 'error', status: 0, error: '读取失败：' + error.message }
  }
  if (!body) return { value: null, state: 'empty', status: 0, error: '文件为空（没有覆盖字段）' }
  try {
    return { value: JSON.parse(body), state: 'ok', status: 0, error: '' }
  } catch (error) {
    console.warn('[harness] 解析配置失败 ' + rel + '：' + error.message)
    return { value: null, state: 'error', status: 0, error: '不是合法 JSON：' + error.message }
  }
}

/** 本地模拟配置：按 mtime + size 失效，改文件不用重启。 */
function readLocalCached(file, optional) {
  const signature = statKey(file)
  const hit = localCache.get(file)
  if (hit && hit.signature === signature) return hit.fetched
  const fetched = readLocalJson(file, optional)
  localCache.set(file, { signature, fetched })
  return fetched
}

function readLocalPart(part, endpoints, siteId) {
  const template = endpoints.local[part]
  if (!template) {
    return { fetched: { value: null, state: 'off', status: 0, error: '未配置 [configs].' + part + '.local（.env.toml）' }, url: '' }
  }
  const file = path.resolve(ROOT, part === 'script' ? scriptUrlOf(template, siteId) : template)
  return {
    fetched: readLocalCached(file, part === 'script'),
    url: path.relative(ROOT, file).replace(/\\/g, '/'),
  }
}

/* ---------- 远程真实配置 ---------- */

/** 取一份 JSON：失败原因写清楚（HTTP 码、HTML 误命中、解析位置、超时），不吞掉细节。 */
async function fetchRemoteJson(url) {
  let response
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(REMOTE_TIMEOUT),
    })
  } catch (error) {
    const message = String((error && error.message) || error)
    const name = String((error && error.name) || '')
    const timeout = name === 'TimeoutError' || name === 'AbortError' || /timed?\s?out/i.test(message)
    return {
      value: null,
      state: 'error',
      status: 0,
      error: timeout ? '超时 ' + REMOTE_TIMEOUT + 'ms 没有响应' : '请求失败：' + message,
    }
  }

  const status = response.status
  const type = String(response.headers.get('content-type') || '').toLowerCase()
  let body = ''
  try {
    body = (await response.text()).trim()
  } catch (error) {
    body = ''
  }

  if (!response.ok) {
    const html = /html|xml/.test(type) || /^</.test(body)
    const notes = []
    if (html) notes.push('返回的是 HTML 页面，不是配置 JSON（路径多半写错或没部署）')
    if (body && !html) notes.push('响应片段：' + brief(body))
    return {
      value: null,
      state: status === 404 ? 'missing' : 'error',
      status,
      error: 'HTTP ' + status + (response.statusText ? ' ' + response.statusText : '') + (notes.length ? '；' + notes.join('；') : ''),
    }
  }
  if (!body) return { value: null, state: 'empty', status, error: 'HTTP ' + status + ' 但响应为空' }
  if (!/json/.test(type) && /^</.test(body)) {
    return { value: null, state: 'error', status, error: 'HTTP ' + status + ' 返回 HTML 而不是 JSON；响应片段：' + brief(body) }
  }
  try {
    return { value: JSON.parse(body), state: 'ok', status, error: '' }
  } catch (error) {
    return { value: null, state: 'error', status, error: '不是合法 JSON：' + error.message + '；响应片段：' + brief(body) }
  }
}

/** 远程真实配置：短 TTL 缓存，失败也缓存，避免每次打开页面都卡满超时。 */
async function readRemotePart(part, endpoints, siteId) {
  const template = endpoints.remote[part]
  const url = template ? (part === 'script' ? scriptUrlOf(template, encodeURIComponent(siteId)) : template) : ''
  if (!url) {
    return { fetched: { value: null, state: 'off', status: 0, error: '未配置 [configs].' + part + '.remote（.env.toml）' }, url: '' }
  }
  const hit = remoteCache.get(url)
  let fetched
  if (hit && Date.now() - hit.at < REMOTE_TTL) {
    fetched = hit.fetched
  } else {
    fetched = await fetchRemoteJson(url)
    remoteCache.set(url, { at: Date.now(), fetched })
  }
  return { fetched, url }
}

async function readPart(part, source, endpoints, siteId) {
  const result = source === 'remote'
    ? await readRemotePart(part, endpoints, siteId)
    : readLocalPart(part, endpoints, siteId)
  return {
    meta: toPart(part, source, result.url, result.fetched, part === 'script'),
    value: result.fetched.value,
  }
}

/**
 * 返回 `{ core, override, sources, error, parts, warnings }`。
 * sources 是两段各自生效的来源，parts 是两段各自的结果（不含配置内容）。
 */
export async function readConfigData(sources, siteId) {
  const endpoints = configEndpoints()
  const [core, script] = await Promise.all([
    readPart('core', coreSourceOf(sources), endpoints, siteId),
    readPart('script', scriptSourceOf(sources, siteId), endpoints, siteId),
  ])
  const parts = [core.meta, script.meta]
  const blocking = parts[0].ok ? '' : '核心配置不可用 · ' + parts[0].error
  const warnings = parts[1].state === 'error' ? ['独立脚本配置不可用 · ' + parts[1].error] : []
  if (blocking) {
    warnOnce(
      'core:' + parts[0].source + ':' + parts[0].url + ':' + parts[0].error,
      blocking + '（' + parts[0].source + ' · ' + (parts[0].url || '未配置') + '）',
    )
  }
  for (const warning of warnings) {
    warnOnce(
      'script:' + siteId + ':' + parts[1].source + ':' + parts[1].url + ':' + parts[1].error,
      warning + '（' + parts[1].source + ' · ' + (parts[1].url || '未配置') + '）',
    )
  }
  return {
    core: parts[0].ok ? core.value : null,
    override: parts[1].ok ? script.value : null,
    sources: { core: parts[0].source, script: parts[1].source },
    error: blocking,
    parts,
    warnings,
  }
}

/** 面板用：核心读一次 + 每个脚本各一份独立配置状态（含本地/远程地址与错误，不含配置内容）。 */
export async function readConfigParts(sources, ids) {
  const endpoints = configEndpoints()
  const list = [...new Set((ids || []).map((id) => String(id || '')).filter(Boolean))]
  const [core, ...scripts] = await Promise.all([
    readPart('core', coreSourceOf(sources), endpoints, list[0] || ''),
    ...list.map((id) => readPart('script', scriptSourceOf(sources, id), endpoints, id)),
  ])
  const parts = Object.fromEntries(list.map((id, index) => [id, scripts[index].meta]))
  if (!core.meta.ok) {
    warnOnce(
      'core:' + core.meta.source + ':' + core.meta.url + ':' + core.meta.error,
      '核心配置不可用 · ' + core.meta.error + '（' + core.meta.source + ' · ' + (core.meta.url || '未配置') + '）',
    )
  }
  for (const id of list) {
    const part = parts[id]
    if (part.state !== 'error') continue
    warnOnce(
      'script:' + id + ':' + part.source + ':' + part.url + ':' + part.error,
      '独立脚本配置不可用 · ' + part.error + '（' + part.source + ' · ' + (part.url || '未配置') + '）',
    )
  }
  return {
    core: core.meta,
    scripts: parts,
    sources: { core: core.meta.source, script: Object.fromEntries(list.map((id) => [id, parts[id].source])) },
  }
}
