/**
 * fixtures - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 夹具契约（脚本侧 `scripts/<Name>/src/fixture.mjs`）：
 *   - 只允许纯 JSON 值（对象/数组/字符串/数字/布尔/null），禁止函数、RegExp 实例、undefined。
 *   - 动态能力用模板占位符（{{url}} {{host}} …）与 `statusFrom`/`delayFrom`（window 全局名）表达。
 *   - 本文件负责校验、占位符解析、页面渲染与运行时夹具载荷组装，不含任何脚本名或站点域名。
 */
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

export const FIXTURE_SCHEMA = 1

const TOP_KEYS = new Set([
  'schema', 'entry', 'sampleUrls', 'hosts', 'output',
  'observe', 'passThrough', 'banner', 'pages', 'network', 'note',
])
const PAGE_KEYS = new Set(['id', 'when', 'title', 'state', 'body', 'payloadMatch', 'note'])
/** scope：'page'（默认，只在夹具页生效）/ 'any'（真实代理页也生效，如广告位配置）。 */
const RULE_SCOPES = new Set(['page', 'any'])
const RULE_KEYS = new Set(['id', 'when', 'respond', 'note', 'scope'])
const WHEN_KEYS = new Set(['url', 'host', 'path', 'method', 'responseType'])
/** 网络规则额外支持按请求头匹配：同一地址的「测速探针（Range）」与「真正的下载」只能靠头区分。 */
const RULE_WHEN_KEYS = new Set([...WHEN_KEYS, 'headers'])
const RESPOND_KEYS = new Set([
  'type', 'status', 'statusFrom', 'delay', 'delayFrom', 'body', 'bodyWhenFailed',
  'bytes', 'fill', 'contentType', 'headers',
])
const RESPOND_TYPES = new Set(['json', 'text', 'html', 'binary', 'empty'])

/* ---------- 转义 ---------- */

export function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

export function escapeHtml(value) {
  return escapeAttr(value).replace(/>/g, '&gt;')
}

export function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 安全内联 JSON：避免 `</script>` 提前闭合。 */
export function jsonScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/* ---------- 校验 ---------- */

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function assertPure(value, at) {
  if (value === null) return
  const type = typeof value
  if (type === 'string' || type === 'boolean') return
  if (type === 'number') {
    if (!Number.isFinite(value)) throw new Error(at + ' 数值非法')
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertPure(item, at + '[' + index + ']'))
    return
  }
  if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) assertPure(item, at + '.' + key)
    return
  }
  throw new Error(at + ' 只允许 JSON 值，发现 ' + type)
}

function assertKeys(value, allowed, at, warnings) {
  for (const key of Object.keys(value)) {
    if (allowed.has(key)) continue
    warnings.push(at + '.' + key + ' 不是契约字段，已忽略')
  }
}

function checkRegExp(source, at) {
  if (typeof source !== 'string' || !source) throw new Error(at + ' 必须是非空正则源字符串')
  try {
    new RegExp(source, 'i')
  } catch (error) {
    throw new Error(at + ' 不是合法正则：' + source + '（' + error.message + '）')
  }
}

function checkUrl(value, at) {
  if (typeof value !== 'string' || !value) throw new Error(at + ' 必须是非空字符串')
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error(at + ' 不是合法地址：' + value)
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error(at + ' 仅支持 http/https')
}

function checkUnique(list, at, label) {
  const seen = new Set()
  list.forEach((item, index) => {
    const id = item && item.id
    if (typeof id !== 'string' || !id) throw new Error(at + '[' + index + '].id 必须是非空字符串')
    if (seen.has(id)) throw new Error(at + ' 的 id 重复：' + id)
    seen.add(id)
  })
  return seen
}

/**
 * 校验并归一化夹具。返回 { fixture, warnings }；非法直接抛错（调用方降级该站点）。
 */
export function validateFixture(input, options = {}) {
  const warnings = []
  const at = options.label || 'fixture'
  if (!isPlainObject(input)) throw new Error(at + ' 必须导出对象')
  assertPure(input, at)
  if (JSON.stringify(input) !== JSON.stringify(JSON.parse(JSON.stringify(input)))) {
    throw new Error(at + ' 不能 JSON 往返（含函数、undefined 或非纯对象）')
  }
  if (input.schema !== FIXTURE_SCHEMA) {
    throw new Error(at + '.schema 必须为 ' + FIXTURE_SCHEMA + '，实际 ' + String(input.schema))
  }
  assertKeys(input, TOP_KEYS, at, warnings)

  const fixture = {
    schema: FIXTURE_SCHEMA,
    entry: '',
    sampleUrls: [],
    hosts: [],
    output: {},
    observe: { downloads: false, opens: false, requests: false },
    passThrough: { allow: [], deny: [] },
    banner: null,
    pages: [],
    network: [],
    note: '',
  }

  if (input.entry != null) {
    checkUrl(input.entry, at + '.entry')
    fixture.entry = input.entry
  }
  if (input.note != null) {
    if (typeof input.note !== 'string') throw new Error(at + '.note 必须是字符串')
    fixture.note = input.note
  }

  if (input.sampleUrls != null) {
    if (!Array.isArray(input.sampleUrls)) throw new Error(at + '.sampleUrls 必须是数组')
    input.sampleUrls.forEach((url, index) => checkUrl(url, at + '.sampleUrls[' + index + ']'))
    fixture.sampleUrls = [...input.sampleUrls]
  }

  if (input.hosts != null) {
    if (!Array.isArray(input.hosts)) throw new Error(at + '.hosts 必须是数组')
    input.hosts.forEach((host, index) => {
      if (typeof host !== 'string' || !host || host.includes('/')) {
        throw new Error(at + '.hosts[' + index + '] 必须是裸主机名（不带协议/路径）')
      }
    })
    fixture.hosts = [...input.hosts]
  }

  if (input.output != null) {
    if (!isPlainObject(input.output)) throw new Error(at + '.output 必须是对象')
    for (const key of Object.keys(input.output)) {
      if (!['stage', 'dev', 'release'].includes(key)) throw new Error(at + '.output.' + key + ' 未知字段')
    }
    for (const key of ['stage', 'release']) {
      const value = input.output[key]
      if (value != null && (typeof value !== 'string' || !value)) throw new Error(at + '.output.' + key + ' 必须是非空字符串')
    }
    const dev = input.output.dev
    if (dev != null) {
      const list = Array.isArray(dev) ? dev : [dev]
      if (list.some((item) => typeof item !== 'string' || !item)) {
        throw new Error(at + '.output.dev 必须是字符串或字符串数组')
      }
    }
    fixture.output = JSON.parse(JSON.stringify(input.output))
  }

  if (input.observe != null) {
    if (!isPlainObject(input.observe)) throw new Error(at + '.observe 必须是对象')
    for (const [key, value] of Object.entries(input.observe)) {
      if (!['downloads', 'opens', 'requests'].includes(key)) throw new Error(at + '.observe.' + key + ' 未知字段')
      if (typeof value !== 'boolean') throw new Error(at + '.observe.' + key + ' 必须是布尔值')
      fixture.observe[key] = value
    }
  }

  if (input.passThrough != null) {
    if (!isPlainObject(input.passThrough)) throw new Error(at + '.passThrough 必须是对象')
    for (const key of ['allow', 'deny']) {
      const value = input.passThrough[key]
      if (value == null) continue
      if (!Array.isArray(value)) throw new Error(at + '.passThrough.' + key + ' 必须是数组')
      value.forEach((source, index) => checkRegExp(source, at + '.passThrough.' + key + '[' + index + ']'))
      fixture.passThrough[key] = [...value]
    }
  }

  if (input.banner != null) {
    if (!isPlainObject(input.banner)) throw new Error(at + '.banner 必须是对象')
    for (const key of Object.keys(input.banner)) {
      if (!['match', 'payload'].includes(key)) throw new Error(at + '.banner.' + key + ' 未知字段')
    }
    checkRegExp(input.banner.match, at + '.banner.match')
    fixture.banner = { match: input.banner.match, payload: input.banner.payload ?? null }
  }

  if (input.pages != null) {
    if (!Array.isArray(input.pages)) throw new Error(at + '.pages 必须是数组')
    input.pages.forEach((page, index) => {
      const pageAt = at + '.pages[' + index + ']'
      if (!isPlainObject(page)) throw new Error(pageAt + ' 必须是对象')
      assertKeys(page, PAGE_KEYS, pageAt, warnings)
      if (typeof page.id !== 'string' || !page.id) throw new Error(pageAt + '.id 必须是非空字符串')
      if (!isPlainObject(page.when)) throw new Error(pageAt + '.when 必须是对象')
      assertKeys(page.when, WHEN_KEYS, pageAt + '.when', warnings)
      const clauses = ['host', 'path', 'url'].filter((key) => page.when[key] != null)
      if (!clauses.length) throw new Error(pageAt + '.when 至少需要 host/path/url 之一')
      for (const key of clauses) checkRegExp(page.when[key], pageAt + '.when.' + key)
      if (page.title != null && typeof page.title !== 'string') throw new Error(pageAt + '.title 必须是字符串')
      if (page.body != null && typeof page.body !== 'string') throw new Error(pageAt + '.body 必须是字符串')
      if (page.payloadMatch != null) checkRegExp(page.payloadMatch, pageAt + '.payloadMatch')
      fixture.pages.push({
        id: page.id,
        when: { ...page.when },
        title: page.title || '',
        state: page.state === undefined ? null : page.state,
        body: page.body || '',
        payloadMatch: page.payloadMatch || '',
        note: page.note || '',
      })
    })
    checkUnique(fixture.pages, at + '.pages', 'page')
  }

  if (input.network != null) {
    if (!Array.isArray(input.network)) throw new Error(at + '.network 必须是数组')
    input.network.forEach((rule, index) => {
      const ruleAt = at + '.network[' + index + ']'
      if (!isPlainObject(rule)) throw new Error(ruleAt + ' 必须是对象')
      assertKeys(rule, RULE_KEYS, ruleAt, warnings)
      if (typeof rule.id !== 'string' || !rule.id) throw new Error(ruleAt + '.id 必须是非空字符串')
      if (!isPlainObject(rule.when) || rule.when.url == null) throw new Error(ruleAt + '.when.url 必填')
      if (rule.scope != null && !RULE_SCOPES.has(rule.scope)) {
        throw new Error(ruleAt + '.scope 必须是 ' + [...RULE_SCOPES].join('/'))
      }
      assertKeys(rule.when, RULE_WHEN_KEYS, ruleAt + '.when', warnings)
      checkRegExp(rule.when.url, ruleAt + '.when.url')
      if (rule.when.method != null && typeof rule.when.method !== 'string') throw new Error(ruleAt + '.when.method 必须是字符串')
      if (rule.when.responseType != null && typeof rule.when.responseType !== 'string') {
        throw new Error(ruleAt + '.when.responseType 必须是字符串')
      }
      if (rule.when.headers != null) {
        if (!isPlainObject(rule.when.headers)) throw new Error(ruleAt + '.when.headers 必须是对象')
        for (const [name, source] of Object.entries(rule.when.headers)) {
          checkRegExp(source, ruleAt + '.when.headers.' + name)
        }
      }
      if (!isPlainObject(rule.respond)) throw new Error(ruleAt + '.respond 必须是对象')
      assertKeys(rule.respond, RESPOND_KEYS, ruleAt + '.respond', warnings)
      if (!RESPOND_TYPES.has(rule.respond.type)) {
        throw new Error(ruleAt + '.respond.type 必须是 ' + [...RESPOND_TYPES].join('/'))
      }
      if (rule.respond.type === 'binary') {
        if (!Number.isFinite(rule.respond.bytes) || rule.respond.bytes <= 0) {
          throw new Error(ruleAt + '.respond.bytes 必须是正数')
        }
      }
      if (['text', 'html'].includes(rule.respond.type) && rule.respond.body != null && typeof rule.respond.body !== 'string') {
        throw new Error(ruleAt + '.respond.body 必须是字符串')
      }
      fixture.network.push(JSON.parse(JSON.stringify(rule)))
    })
    checkUnique(fixture.network, at + '.network', 'rule')
  }

  return { fixture, warnings }
}

/** 以 mtime 作为 query 绕过 Bun 的 ESM 缓存，改夹具无需重启进程。 */
export async function loadFixtureFile(file) {
  const stat = fs.statSync(file)
  const module = await import(pathToFileURL(file).href + '?v=' + stat.mtimeMs)
  return module.default
}

/* ---------- 占位符 ---------- */

export function placeholderContext(target, page) {
  const url = target instanceof URL ? target : new URL(String(target))
  return {
    url: url.href,
    urlHtml: escapeAttr(url.href),
    origin: url.origin,
    host: url.host,
    hostname: url.hostname,
    path: url.pathname,
    search: url.search,
    hash: url.hash,
    title: (page && page.title) || '',
  }
}

export function resolvePlaceholders(text, context) {
  if (typeof text !== 'string' || !text.includes('{{')) return text || ''
  return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key) => {
    const value = context[key]
    return value == null ? match : String(value)
  })
}

/* ---------- 页面匹配与渲染 ---------- */

export function matchWhen(when, target) {
  if (!when) return false
  if (when.url != null && !new RegExp(when.url, 'i').test(target.href)) return false
  if (when.host != null && !new RegExp(when.host, 'i').test(target.hostname)) return false
  if (when.path != null && !new RegExp(when.path, 'i').test(target.pathname)) return false
  return true
}

export function matchFixturePage(fixture, target) {
  for (const page of (fixture && fixture.pages) || []) {
    if (matchWhen(page.when, target)) return page
  }
  return null
}

/**
 * ?htlFixture=<脚本目录名|页面 id|目录名:页面 id>
 * 返回 { site, page }；page 为 null 时由 matchFixturePage 决定。
 */
export function resolveFixtureKey(sites, key) {
  const raw = String(key || '').trim()
  if (!raw) return null
  const value = raw.toLowerCase()
  const pageOf = (site, pageId) => {
    const id = String(pageId || '').toLowerCase()
    return ((site.fixture && site.fixture.pages) || []).find((page) => page.id.toLowerCase() === id) || null
  }

  if (value.includes(':')) {
    const [siteKey, pageKey] = value.split(':')
    const site = sites.find((item) => item.id.toLowerCase() === siteKey)
    if (site) return { site, page: pageOf(site, pageKey) }
  }

  const site = sites.find((item) => item.id.toLowerCase() === value)
  if (site) return { site, page: null }

  for (const item of sites) {
    const page = pageOf(item, value)
    if (page) return { site: item, page }
  }
  return null
}

function buildPayload(page, context) {
  const title = resolvePlaceholders(page.title || 'fixture', context)
  const body = resolvePlaceholders(page.body || '', context)
  const state = page.state == null ? '' : '<script>window.__INITIAL_STATE__=' + jsonScript(page.state) + '</script>'
  return '<html><head><meta charset="utf-8"><meta property="og:title" content="' + escapeAttr(title) +
    '"><meta name="description" content="fixture page"></head><body>' + state + body + '</body></html>'
}

/**
 * 组装注入页面的 `__HTL_FIXTURE__`：网络规则（含 banner 与页面 payload）、观察器开关、透传白名单。
 */
export function buildFixtureRuntime(options) {
  const { site, fixture, banner, page, target } = options
  const network = []
  if (banner && banner.match) {
    network.push({
      id: 'banner',
      // 广告位配置在真实页面上也要给，规则作用域放开到所有页面
      scope: 'any',
      when: { url: banner.match },
      respond: { type: 'json', status: 200, delay: 15, body: banner.payload || {} },
    })
  }
  for (const rule of (fixture && fixture.network) || []) network.push(rule)
  if (page) {
    const context = placeholderContext(target, page)
    network.push({
      id: 'page',
      when: { url: page.payloadMatch || '^' + escapeRegExp((target instanceof URL ? target.href : String(target))) + '$' },
      respond: { type: 'html', status: 200, delay: 10, body: buildPayload(page, context) },
    })
  }

  return {
    site: site.id,
    page: page ? page.id : null,
    observe: (fixture && fixture.observe) || { downloads: false, opens: false, requests: false },
    passThrough: (fixture && fixture.passThrough) || { allow: [], deny: [] },
    banner: banner ? { match: banner.match } : null,
    network,
  }
}

/** 只渲染页面骨架，harness 的载荷与脚本注入统一由 inject.mjs 负责。 */
export function renderFixturePage(options) {
  const { site, page, target } = options
  const url = target instanceof URL ? target : new URL(String(target))
  const context = placeholderContext(url, page)
  const title = resolvePlaceholders(page.title || site.name, context)

  return '<!doctype html><html><head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title>' +
    '<style>body{margin:0;padding:24px;font:14px/1.6 system-ui;background:#f5f6f8;color:#1f2328}' +
    '.spacer{height:1600px}</style></head><body><h1>' + escapeHtml(title) + '</h1>' +
    '<p>' + context.urlHtml + '</p><div data-htl-fixture-page="' + escapeAttr(page.id) + '">' +
    (page.body || '') + '</div><div class="spacer"></div></body></html>'
}
