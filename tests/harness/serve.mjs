/**
 * serve - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 本地多站点测试环境（通用）：
 *   /<协议>/<主机>/<路径>  如 /https/github.com/microsoft/vscode
 * 地址栏直接呈现被代理的原始网址；代理支持 http/https，WebSocket 支持 ws/wss。
 * 站点由 scripts/<Name>/src/data.js 的 meta.match 自动发现，夹具来自同目录 fixture.mjs。
 * 用法：bun tests/harness/serve.mjs --help
 */
import fs from 'node:fs'
import path from 'node:path'
import { DIST_PREFIX, DIST_ROOT, getSites, HARNESS_PREFIX, REPO_PREFIX, ROOT, VENDOR_PREFIX } from './sites.mjs'
import {
  buildFixtureRuntime,
  escapeAttr,
  escapeHtml,
  matchFixturePage,
  matchWhen,
  placeholderContext,
  renderFixturePage,
  resolveFixtureKey,
  resolvePlaceholders,
} from './fixtures.mjs'
import { createModeStore, injectHarness, scriptEntry, scriptsForUrl } from './inject.mjs'
import { buildRuntime, withMode } from './runtime.mjs'
import {
  PART_LABEL,
  configEndpoints,
  createConfigSourceStore,
  readConfigData,
  readConfigParts,
} from './config.mjs'
import { PLUGINS, pluginFor } from './plugins/index.mjs'
import { buildHealth, formatHealth } from './health.mjs'
import { createWatcher } from './watch.mjs'
import { serverConfig } from '../../tooling/lib/env.mjs'
import { createDevManager, fakeLocationRewrite } from './dev.mjs'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}
const REQUEST_HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122 Safari/537.36',
  accept: 'text/html,application/xhtml+xml',
  'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
}
/** `/__htl/repo/*` 的敏感路径：本地开发工具也不需要把仓库私货暴露给页面。 */
const DENY_REPO = [
  /(^|\/)\.git(\/|$)/i,
  /(^|\/)\.agents(\/|$)/i,
  /(^|\/)\.env(\.[^/]*)?$/i,
  /\.(pem|key)$/i,
]

/* ---------- 命令行 ---------- */

const VALUED = new Set(['port', 'host', 'script', 'url'])
const FLAGS = new Set(['open', 'list', 'check', 'help', 'no-watch'])

const DEFAULT_PORT = 8787

/** 端口优先级：--port > HTL_HARNESS_PORT > .env.toml [server].port > 8787。 */
function pickPort(cliValue, configValue) {
  if (cliValue != null) return Number(cliValue)
  const fromEnv = process.env.HTL_HARNESS_PORT
  if (fromEnv != null && fromEnv !== '') return Number(fromEnv)
  return configValue != null ? configValue : DEFAULT_PORT
}

function printUsage() {
  console.log(
    [
      '用法：bun tests/harness/serve.mjs [选项]',
      '',
      '  --port <n>      端口，默认 HTL_HARNESS_PORT / .env.toml [server].port / 8787（0 = 随机；被占用自动顺延避让）',
      '  --host <addr>   监听地址，默认 HTL_HARNESS_HOST / .env.toml [server].host / 127.0.0.1',
      '  --script <id>   只保留该脚本站点，并作为未知路径的兜底主机',
      '  --url <url>     启动后打开该地址（隐含打开浏览器）',
      '  --open          启动后打开落地页',
      '  --list          列出站点与夹具后退出',
      '  --check         冒烟自检（退出码 0 通过 / 1 失败）',
      '  --no-watch      不监听 lib（默认开启，改动后自动重建通用包）',
      '  --help          显示本说明',
      '',
      '页面地址：/<协议>/<主机>/<路径>，如 /https/github.com/microsoft/vscode',
      '查询参数：?gate=1 首次同意流程 · ?htlFixture=<目录名|页面> 夹具页 · ?fresh 清空会话',
      '面板：按路由实时取脚本列表；匹配且启用的脚本自动注入（启用状态存浏览器本地）',
      '面板顶部：地址输入框 + 注入方式/核心配置两组图标按钮；每脚本行内再各自切本地/远程',
      '注入方式与配置地址：HTL_HARNESS_MODE / HTL_HARNESS_CONFIG 设初值，地址取 .env.toml [configs]',
    ].join('\n'),
  )
}

function parseArgs(argv) {
  const options = { port: null, host: '', script: '', url: '', open: false, list: false, check: false, help: false, 'no-watch': false }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (!arg.startsWith('--')) throw new Error('无法识别的参数：' + arg)
    const equal = arg.indexOf('=')
    const name = equal >= 0 ? arg.slice(2, equal) : arg.slice(2)
    if (FLAGS.has(name)) {
      options[name] = true
      continue
    }
    if (!VALUED.has(name)) throw new Error('未知参数：--' + name)
    const value = equal >= 0 ? arg.slice(equal + 1) : argv[++index]
    if (value == null || value.startsWith('--')) throw new Error('--' + name + ' 需要一个值')
    options[name] = value
  }
  return options
}

function die(message) {
  console.error('[harness] ' + message)
  process.exit(2)
}

/* ---------- 核心配置（广告/门禁桩） ---------- */

/**
 * 数据来源由面板为两段配置各自选择的 `local` / `remote` 决定（见 config.mjs）：
 * core 与 script 各取各的 —— local 读仓库内模拟 JSON，remote 拉 `.env.toml [configs]` 的线上地址。
 * 匹配规则优先 fixture.banner.match，其次配置自己的 bannerMatch，最后回落到远程核心地址。
 */
async function bannerFor(site, config, endpoints) {
  const data = await readConfigData(config.get(), site.id)
  const base = data.core || {}
  const override = data.override || {}
  const custom = (site.fixture && site.fixture.banner) || {}
  const customPayload = custom.payload || {}
  // 夹具 payload 只是兜底：面板选了本地/远程后，配置给出的字段优先，测试广告不能盖掉真实数据。
  const payload = { ...customPayload, ...base, ...override }
  // 保留配置自己的门槛：gate 优先，其次旧的 passcode；都没有才落 none。
  const gate = { ...(customPayload.gate || {}), ...(base.gate || {}), ...(override.gate || {}) }
  const hasPasscode = base.passcode !== undefined || override.passcode !== undefined || customPayload.passcode !== undefined
  delete payload.gate
  if (Object.keys(gate).length) payload.gate = gate
  else if (!hasPasscode) payload.gate = { mode: 'none' }
  delete payload.bannerMatch
  // 取数失败且夹具没有自带 banner 时不注入规则：让脚本拿到空配置自行暴露失败，
  // 面板会同时显示 error，避免用「空广告 + 无门槛」静默掩盖远程故障。
  const match =
    data.error && !custom.match
      ? ''
      : custom.match ||
        base.bannerMatch ||
        (endpoints.remote.core ? escapeRegExp(endpoints.remote.core) : '')
  return {
    match,
    payload,
    sources: data.sources,
    error: data.error || '',
    parts: data.parts || [],
    warnings: data.warnings || [],
  }
}

/* ---------- cookies ---------- */

const cookieJars = new Map()

function jarFor(host) {
  if (!cookieJars.has(host)) cookieJars.set(host, new Map())
  return cookieJars.get(host)
}

function cookieHeader(host) {
  return [...jarFor(host)].map(([name, value]) => name + '=' + value).join('; ')
}

function rememberCookies(host, response) {
  const values =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : response.headers.get('set-cookie')
        ? [response.headers.get('set-cookie')]
        : []
  for (const line of values) {
    const pair = String(line || '').split(';')[0]
    const index = pair.indexOf('=')
    if (index > 0) jarFor(host).set(pair.slice(0, index).trim(), pair.slice(index + 1).trim())
  }
}

/* ---------- github 片段拉取（插件上下文） ---------- */

function fragmentRequestHeaders(pageUrl) {
  const page = new URL(pageUrl)
  const headers = {
    ...REQUEST_HEADERS,
    accept: 'text/fragment+html, text/html',
    'x-requested-with': 'XMLHttpRequest',
    referer: page.href,
  }
  const cookies = cookieHeader(page.hostname)
  if (cookies) headers.cookie = cookies
  return headers
}

async function fetchFragment(url, pageUrl) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        headers: fragmentRequestHeaders(pageUrl),
        signal: AbortSignal.timeout(4000),
      })
      rememberCookies(new URL(response.url || url).hostname, response)
      if (response.ok) return await response.text()
    } catch {
      /* retry once */
    }
  }
  return null
}

function fixtureFragment(fixture, value) {
  const target = new URL(value)
  const rule = ((fixture && fixture.network) || []).find((item) => {
    const when = item.when || {}
    return matchWhen(when, target) &&
      (!when.method || when.method === '*' || when.method.toUpperCase() === 'GET') &&
      (!when.responseType || when.responseType === '*' || when.responseType === 'text')
  })
  if (!rule) return null
  const respond = rule.respond || {}
  const status = respond.status || 200
  if (status < 200 || status >= 300 || !['html', 'text'].includes(respond.type)) return null
  return resolvePlaceholders(String(respond.body ?? ''), placeholderContext(target))
}

/* ---------- page-side guard（站点无关） ---------- */

function clientGuard() {
  const target = new URL(window.__HTL_FAKE_URL__)
  const targetHost = target.host
  const targetOrigin = target.origin
  const localPattern = /^\/(?:https?|wss?)\//i

  const isTarget = (url) => url.host === targetHost

  const toLocal = (value) => {
    if (!value) return value
    const raw = String(value)
    if (localPattern.test(raw)) return raw
    if (raw.startsWith('#') || /^(javascript|data|blob|mailto|tel|sms):/i.test(raw)) return value
    let url
    try {
      url =
        raw.startsWith('/') && !raw.startsWith('//')
          ? new URL(raw, targetOrigin)
          : new URL(raw, location.href)
    } catch {
      return value
    }
    if ((url.protocol === 'http:' || url.protocol === 'https:') && isTarget(url)) {
      return '/' + url.protocol.slice(0, -1) + '/' + url.host + url.pathname + url.search + url.hash
    }
    return value
  }

  const nativeFetch = window.fetch
  if (nativeFetch) {
    window.fetch = function (input, init) {
      if (typeof input === 'string' || input instanceof URL) {
        return nativeFetch.call(this, toLocal(String(input)), init)
      }
      return nativeFetch.call(this, input, init)
    }
  }

  const nativeOpen = XMLHttpRequest.prototype.open
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    return nativeOpen.call(this, method, toLocal(url), ...rest)
  }

  const nativeWindowOpen = window.open
  window.open = function (url, ...rest) {
    return nativeWindowOpen.call(this, typeof url === 'string' ? toLocal(url) : url, ...rest)
  }

  for (const name of ['pushState', 'replaceState']) {
    const native = history[name]
    history[name] = function (state, title, url) {
      if (url == null) return native.apply(this, arguments)
      return native.call(this, state, title, toLocal(url))
    }
  }

  for (const name of ['assign', 'replace']) {
    const native = Location.prototype[name]
    if (!native) continue
    Location.prototype[name] = function (url) {
      return native.call(this, toLocal(url))
    }
  }

  const NativeWebSocket = window.WebSocket
  const wsLocal = (value) => {
    let url
    try {
      url = new URL(String(value), targetOrigin)
    } catch {
      return value
    }
    if (url.protocol !== 'ws:' && url.protocol !== 'wss:') return value
    if (url.host !== targetHost) return value
    const scheme = url.protocol === 'wss:' ? 'wss' : 'ws'
    const localScheme = location.protocol === 'https:' ? 'wss:' : 'ws:'
    return localScheme + '//' + location.host + '/' + scheme + '/' + url.host + url.pathname + url.search
  }
  function GuardedWebSocket(url, protocols) {
    const mapped = wsLocal(url)
    return protocols === undefined ? new NativeWebSocket(mapped) : new NativeWebSocket(mapped, protocols)
  }
  GuardedWebSocket.prototype = NativeWebSocket.prototype
  Object.setPrototypeOf(GuardedWebSocket, NativeWebSocket)
  for (const key of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) {
    try {
      GuardedWebSocket[key] = NativeWebSocket[key]
    } catch {
      /* ignore */
    }
  }
  window.WebSocket = GuardedWebSocket

  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return
      const node = event.target instanceof Element ? event.target : null
      const link = node && node.closest('a[href]')
      if (!link) return
      const raw = link.getAttribute('href')
      if (!raw || raw.startsWith('#') || /^(javascript|mailto|tel|sms):/i.test(raw)) return
      let local = raw
      if (!localPattern.test(raw)) {
        let url
        try {
          url =
            raw.startsWith('/') && !raw.startsWith('//')
              ? new URL(raw, targetOrigin)
              : new URL(link.href, location.href)
        } catch {
          return
        }
        if (!((url.protocol === 'http:' || url.protocol === 'https:') && isTarget(url))) return
        local = toLocal(url.href)
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        window.open(local, '_blank', 'noopener')
      } else {
        location.assign(local)
      }
    },
    true,
  )
}

/* ---------- document rewriting ---------- */

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function hostAlternatives(target) {
  const hostname = String(target.hostname || '').toLowerCase()
  const bare = hostname.replace(/^www\./, '')
  const list = [hostname, bare, 'www.' + bare]
  // 非默认端口的目标：绝对 URL 里会带 :port，也得能匹配上
  const port = target.port
  const defaultPort = target.protocol === 'https:' ? '443' : '80'
  if (port && port !== defaultPort) {
    list.push(hostname + ':' + port, bare + ':' + port, 'www.' + bare + ':' + port)
  }
  return [...new Set(list)]
}

export function rewriteDocument(html, target) {
  const protocol = target.protocol.slice(0, -1)
  const host = target.host
  const hostRe = hostAlternatives(target).map(escapeRegExp).join('|')
  // 路径段可选但分隔符必须存在：`https://host?x=1` / `https://host#f` 也要改写，
  // 否则浏览器导航会逃出代理
  const sameHost = new RegExp('^(https?):\\/\\/(' + hostRe + ')((?:[/?#][^"\'\\s>]*)?)$', 'i')
  const protocolRelative = new RegExp('^\\/\\/(' + hostRe + ')((?:[/?#][^"\'\\s>]*)?)$', 'i')
  const restOf = (rest) => (rest ? (rest.startsWith('/') ? rest : '/' + rest) : '/')
  const local = (value) => {
    if (value.startsWith('/') && !value.startsWith('//')) return '/' + protocol + '/' + host + value
    const absolute = sameHost.exec(value)
    if (absolute) return '/' + absolute[1].toLowerCase() + '/' + absolute[2] + restOf(absolute[3])
    const relative = protocolRelative.exec(value)
    if (relative) return '/' + protocol + '/' + relative[1] + restOf(relative[2])
    return value
  }
  const skipValue = (value) => /^(?:#|data:|mailto:|tel:|sms:|javascript:|blob:)/i.test(value || '')
  // 带引号的属性值允许空格（如 src="/a b.webp"）；srcset 逐个候选改写
  return html
    .replace(/<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi, '')
    .replace(/<meta[^>]+http-equiv=["']?refresh["']?[^>]*>/gi, '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(
      /(\b(?:href|src|action|poster|formaction|data-src|srcset)\s*=\s*)("([^"]*)"|'([^']*)'|[^\s>]+)/gi,
      (match, pre, raw, dq, sq) => {
        const quote = dq !== undefined ? '"' : sq !== undefined ? "'" : ''
        const value = dq !== undefined ? dq : sq !== undefined ? sq : raw
        if (skipValue(value)) return match
        if (/srcset\s*=\s*$/i.test(pre)) {
          const parts = value.split(',').map((part) => {
            const item = part.trim()
            if (!item) return item
            const space = item.search(/\s/)
            const url = space === -1 ? item : item.slice(0, space)
            const desc = space === -1 ? '' : item.slice(space)
            return local(url) + desc
          })
          const joined = parts.join(', ')
          return joined === value ? match : pre + quote + joined + quote
        }
        const next = local(value)
        return next === value ? match : pre + quote + next + quote
      },
    )
    .replace(/url\((['"]?)\/(?!\/)/gi, (_match, quote) => {
      return 'url(' + quote + '/' + protocol + '/' + host + '/'
    })
}

export function rewriteCss(css, target) {
  const protocol = target.protocol.slice(0, -1)
  const host = target.host
  const hostRe = hostAlternatives(target).map(escapeRegExp).join('|')
  return css
    .replace(/url\((['"]?)\/(?!\/)/gi, (_match, quote) => {
      return 'url(' + quote + '/' + protocol + '/' + host + '/'
    })
    .replace(
      new RegExp('(https?):\\/\\/(' + hostRe + ')((?:[?#][^\\s"\')]*)?)', 'gi'),
      (_match, proto, h, rest) => '/' + proto.toLowerCase() + '/' + h + rest,
    )
    .replace(new RegExp('\\/\\/(' + hostRe + ')((?:[?#][^\\s"\')]*)?)', 'gi'), (_match, h, rest) => {
      return '/' + protocol + '/' + h + rest
    })
    .replace(/(@import\s+["'])\/(?!\/)/gi, (_match, pre) => {
      return pre + '/' + protocol + '/' + host + '/'
    })
}

/* ---------- proxy ---------- */

function normalizeTarget(raw) {
  const url = new URL(String(raw || '').trim())
  if (!/^https?:$/.test(url.protocol)) throw new Error('仅支持 http/https 目标')
  return url
}

function upstreamHeaders(url, documentUrl) {
  const headers = new Headers({
    'user-agent': REQUEST_HEADERS['user-agent'],
    'accept-language': REQUEST_HEADERS['accept-language'],
    referer: documentUrl || url.href,
  })
  const cookies = cookieHeader(url.hostname)
  if (cookies) headers.set('cookie', cookies)
  return headers
}

function isDocumentRequest(request) {
  const dest = String(request.headers.get('sec-fetch-dest') || '')
  const mode = String(request.headers.get('sec-fetch-mode') || '')
  if (dest !== 'document' && dest !== 'iframe') return false
  if (mode && mode !== 'navigate') return false
  if (request.headers.get('turbo-frame') || request.headers.get('x-requested-with')) return false
  return true
}

function htmlResponse(html, status = 200) {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/** 请求维度的本地资源基址：origin 随端口/主机变，核心包取 runtime 已解析的候选首位。 */
function assetsOf(url, runtime) {
  return {
    origin: url.origin,
    core: {
      js: (runtime.common && runtime.common.js[0]) || '',
      css: (runtime.common && runtime.common.css[0]) || '',
    },
  }
}

async function proxy(request, target, context) {
  const { sites, runtime } = context
  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.delete('cookie')
  headers.delete('origin')
  headers.delete('referer')
  for (const name of [...headers.keys()]) {
    if (name.startsWith('sec-fetch-') || name.startsWith('sec-ch-')) headers.delete(name)
  }
  headers.set('user-agent', request.headers.get('x-htl-upstream-ua') || REQUEST_HEADERS['user-agent'])
  headers.set('accept-language', REQUEST_HEADERS['accept-language'])
  headers.set('referer', request.headers.get('x-htl-upstream-referer') || target.href)
  headers.delete('x-htl-upstream-ua')
  headers.delete('x-htl-upstream-referer')
  const cookies = cookieHeader(target.hostname)
  if (cookies) headers.set('cookie', cookies)
  if (!['GET', 'HEAD'].includes(request.method)) headers.set('origin', target.origin)

  const init = { method: request.method, headers, redirect: 'follow' }
  if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.arrayBuffer()

  // 上游挂起时不能悬挂到 Bun idleTimeout（120s），60s 超时返回 502
  let response
  try {
    response = await fetch(target, { ...init, signal: AbortSignal.timeout(60000) })
  } catch (error) {
    if (String((error && error.name) || '') === 'TimeoutError') {
      return htmlResponse('[htl] 上游超时（60s）：' + target.href, 502)
    }
    throw error
  }
  const finalTarget = new URL(response.url || target.href)
  rememberCookies(finalTarget.hostname, response)
  const type = String(response.headers.get('content-type') || '')

  if (type.includes('text/html') && isDocumentRequest(request)) {
    if ((request.method === 'GET' || request.method === 'HEAD') && finalTarget.href !== target.href) {
      return Response.redirect(new URL(localPathOf(finalTarget), request.url).toString(), 302)
    }

    const plugin = pluginFor(finalTarget.hostname)
    let html = await response.text()
    if (plugin && plugin.expandDocument) {
      html = await plugin.expandDocument(html, { pageUrl: finalTarget, fetchFragment })
    }
    html = rewriteDocument(html, finalTarget)

    const matched = scriptsForUrl(sites, finalTarget)
    const owner = matched[0] || null
    const config = owner ? await bannerFor(owner, context.config, context.endpoints) : null
    html = injectHarness(html, {
      fakeUrl: finalTarget.href,
      runtime: withMode(runtime, context.modes.get()),
      fixtureRuntime: owner
        ? buildFixtureRuntime({
            site: owner,
            fixture: owner.fixture || {},
            banner: config,
            page: null,
            target: finalTarget,
          })
        : null,
      guard: clientGuard,
      plugin,
      version: harnessVersion(),
    })

    return htmlResponse(html, response.status)
  }

  if (type.includes('text/css')) {
    const css = await response.text()
    return new Response(rewriteCss(css, finalTarget), {
      status: response.status,
      headers: { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  }

  const outHeaders = new Headers()
  outHeaders.set('Content-Type', type || 'application/octet-stream')
  const disposition = response.headers.get('content-disposition')
  if (disposition) outHeaders.set('Content-Disposition', disposition)
  const location = response.headers.get('location')
  if (location) {
    try {
      const redirect = new URL(location, finalTarget)
      if (redirect.host === finalTarget.host) outHeaders.set('Location', localPathOf(redirect))
    } catch {
      /* 保持原始 Location */
    }
  }
  outHeaders.set('Cache-Control', 'no-store')
  outHeaders.set('X-HTL-Final-Url', finalTarget.href)
  return new Response(response.body, { status: response.status, headers: outHeaders })
}

/* ---------- static ---------- */

function staticFile(pathname) {
  if (pathname.startsWith(HARNESS_PREFIX)) {
    return { file: path.join(ROOT, 'tests/harness', pathname.slice(HARNESS_PREFIX.length)) }
  }
  // 页面直接 import 的 npm 文件（截图库）：只按前缀映射到 node_modules，别的一概不放
  if (pathname.startsWith(VENDOR_PREFIX)) {
    return { file: path.join(ROOT, 'node_modules', pathname.slice(VENDOR_PREFIX.length)) }
  }
  if (pathname.startsWith(DIST_PREFIX)) {
    return { file: path.join(DIST_ROOT, pathname.slice(DIST_PREFIX.length)) }
  }
  if (pathname.startsWith(REPO_PREFIX)) {
    const relative = pathname.slice(REPO_PREFIX.length)
    if (DENY_REPO.some((rule) => rule.test(relative))) return { status: 403 }
    return { file: path.join(ROOT, relative) }
  }
  if (pathname.startsWith('/tests/harness/')) return { file: path.join(ROOT, pathname) }
  return null
}

async function serveStatic(entry) {
  if (entry.status) return new Response('forbidden', { status: entry.status })
  const resolved = path.resolve(entry.file)
  // 前缀校验必须带路径分隔符，否则 htl.userscript2 之类的同级目录也能命中
  if (!resolved.startsWith(ROOT + path.sep) && !resolved.startsWith(DIST_ROOT + path.sep)) {
    return new Response('forbidden', { status: 403 })
  }
  const file = Bun.file(resolved)
  if (!(await file.exists())) return new Response('not found', { status: 404 })
  const base = path.basename(resolved).toLowerCase()
  // 核心包 JS 以原文 <script> 注入真实 window（loader executeRequire），必须先做假
  // location 改写，否则验证模式下核心读到 127.0.0.1，与实时模式行为不一致
  if (base === 'core.min.js') {
    return new Response(fakeLocationRewrite(await file.text()), {
      headers: {
        'Content-Type': TYPES['.js'],
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      },
    })
  }
  return new Response(file, {
    headers: {
      'Content-Type': TYPES[path.extname(resolved).toLowerCase()] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  })
}

function harnessVersion() {
  let version = 0
  for (const name of ['loader.js', 'gm-mocks.js', 'shot.mjs']) {
    try {
      version = Math.max(version, fs.statSync(path.join(ROOT, 'tests/harness', name)).mtimeMs)
    } catch {
      /* 文件缺失时保持 0 */
    }
  }
  return String(Math.round(version))
}

/* ---------- routing ---------- */

const HARNESS_QUERY_KEYS = ['htlFixture', 'fresh', 'gate']

function localPathOf(url) {
  return '/' + url.protocol.slice(0, -1).toLowerCase() + '/' + url.host + url.pathname + url.search + url.hash
}

function pageSearch(url) {
  const params = new URLSearchParams(url.search)
  for (const key of HARNESS_QUERY_KEYS) params.delete(key)
  return params.toString()
}

function parseLocalTarget(pathname, search = '') {
  const match = /^\/(https?|wss?)\/([^/?#]+)(\/[^?#]*)?$/i.exec(pathname)
  if (!match) return null
  try {
    // pageSearch 返回的参数串不含前导 ?，必须补上，否则查询会被并进路径导致上游 404
    const query = search ? '?' + search : ''
    return new URL(match[1].toLowerCase() + '://' + match[2] + (match[3] || '/') + query)
  } catch {
    return null
  }
}

function badRequest(message) {
  return new Response(JSON.stringify({ error: message }, null, 2), {
    status: 400,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

function fixtureKeys(sites) {
  const keys = []
  for (const site of sites) {
    if (!site.hasFixture) continue
    keys.push(site.id)
    for (const page of site.fixture.pages) keys.push(site.id + ':' + page.id)
  }
  return keys
}

async function fixtureRoute(url, pathname, context) {
  const key = url.searchParams.get('htlFixture') || ''
  const target = parseLocalTarget(pathname, pageSearch(url))
  if (!target) return badRequest('夹具地址需要 /<协议>/<主机>/<路径>')

  const hit = resolveFixtureKey(context.sites, key)
  if (!hit) {
    const scope = context.scriptFilter ? '（当前只加载 ' + context.scriptFilter + '，--script 过滤）' : ''
    return badRequest('未知夹具 ' + key + scope + '，可用：' + fixtureKeys(context.sites).join(', '))
  }
  if (!hit.site.fixture) return badRequest(hit.site.id + ' 没有 fixture.mjs')

  const page = hit.page || matchFixturePage(hit.site.fixture, target)
  if (!page) {
    return badRequest(
      hit.site.id + ' 没有匹配 ' + target.href + ' 的页面，可用：' +
        hit.site.fixture.pages.map((item) => hit.site.id + ':' + item.id).join(', '),
    )
  }

  const plugin = pluginFor(target.hostname)
  let body = resolvePlaceholders(page.body || '', placeholderContext(target, page))
  if (plugin && plugin.expandDocument) {
    body = await plugin.expandDocument(body, {
      pageUrl: target,
      fetchFragment: (fragmentUrl) => fixtureFragment(hit.site.fixture, fragmentUrl),
    })
  }
  const pageWithBody = { ...page, body }
  const config = await bannerFor(hit.site, context.config, context.endpoints)
  const html = injectHarness(
    renderFixturePage({
      site: hit.site,
      page: pageWithBody,
      target,
    }),
    {
      fakeUrl: target.href,
      runtime: withMode(context.runtime, context.modes.get()),
      fixtureRuntime: buildFixtureRuntime({
        site: hit.site,
        fixture: hit.site.fixture || {},
        banner: config,
        page: pageWithBody,
        target,
      }),
      guard: clientGuard,
      plugin,
      version: harnessVersion(),
    },
  )
  return htmlResponse(html)
}

function landingPage(origin, sites) {
  const rows = sites
    .map((site) => {
      const entries = site.entries
        .map((entry) => {
          try {
            return '<a href="' + escapeAttr(localPathOf(new URL(entry))) + '">' + escapeHtml(entry) + '</a>'
          } catch {
            return ''
          }
        })
        .filter(Boolean)
        .join('')
      const pages = site.hasFixture
        ? site.fixture.pages
            .map((page) => {
              const key = site.id + ':' + page.id
              let href = '#'
              try {
                href = localPathOf(new URL(site.entry || 'https://' + site.primaryHost + '/')) +
                  '?htlFixture=' + encodeURIComponent(key)
              } catch {
                /* entry 非法时留空链接 */
              }
              return '<a href="' + escapeAttr(href) + '">夹具 ' + escapeHtml(page.id) + '</a>'
            })
            .join('')
        : ''
      const hosts = site.hosts.map((rule) => rule.host || rule.suffix || '*').filter(Boolean).join(', ')
      return (
        '<li><strong>' + escapeHtml(site.name) + '</strong> <code>' + escapeHtml(site.version) + '</code>' +
        (site.hasFixture ? ' <em>fixture</em>' : '') +
        '<div class="hosts">' + escapeHtml(hosts) + '</div>' +
        '<div class="entries">' + entries + pages + '</div></li>'
      )
    })
    .join('')

  return `<!doctype html><meta charset="utf-8"><title>htl harness</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; padding: 32px; font: 14px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  p.note { margin: 0 0 20px; opacity: .7; }
  form { display: flex; gap: 8px; max-width: 760px; margin-bottom: 24px; }
  input { flex: 1; height: 34px; padding: 0 10px; border: 1px solid rgba(128,128,128,.4); border-radius: 6px; background: transparent; color: inherit; font: inherit; }
  button { height: 34px; padding: 0 14px; border: 0; border-radius: 6px; background: #1f6feb; color: #fff; font: inherit; cursor: pointer; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; max-width: 760px; }
  li { padding: 12px 14px; border: 1px solid rgba(128,128,128,.28); border-radius: 8px; }
  li .hosts { opacity: .65; font-size: 12px; }
  li .entries { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  a { color: #1f6feb; }
  footer { margin-top: 24px; opacity: .7; font-size: 12px; }
</style>
<h1>htl harness</h1>
<p class="note">地址格式：<code>${escapeHtml(origin)}/&lt;协议&gt;/&lt;主机&gt;/&lt;路径&gt;</code>，支持 http/https 页面与 ws/wss。</p>
<form id="go"><input name="url" placeholder="https://github.com/microsoft/vscode" spellcheck="false" autocomplete="off"><button>打开</button></form>
<ul>${rows || '<li>没有发现带 meta.match 的脚本</li>'}</ul>
<footer><a href="/__htl/health">健康检查</a> · 查询参数：<code>?gate=1</code> 首次同意流程 · <code>?fresh</code> 清空会话 · 面板按路由自动注入启用脚本，顶部图标切换 实时/产物 与 本地/远程</footer>
<script>
document.getElementById('go').addEventListener('submit', (event) => {
  event.preventDefault();
  let url;
  try { url = new URL(event.target.url.value.trim()); } catch { alert('地址格式不正确'); return; }
  if (!/^(https?|wss?):$/.test(url.protocol)) { alert('仅支持 http/https/ws/wss'); return; }
  location.href = '/' + url.protocol.slice(0, -1) + '/' + url.host + url.pathname + url.search + url.hash;
});
</script>`
}

/* ---------- websocket relay ---------- */

const upstreams = new Map()

/* ---------- 启动 ---------- */

async function main() {
  let options
  try {
    options = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error('[harness] ' + error.message)
    printUsage()
    process.exit(2)
  }
  if (options.help) {
    printUsage()
    return
  }

  const allSites = await getSites()
  const selected = options.script
    ? allSites.filter((site) => site.id.toLowerCase() === options.script.toLowerCase())
    : allSites
  if (options.script && !selected.length) {
    die('未知脚本 ' + options.script + '，可用：' + (allSites.map((site) => site.id).join(', ') || '(无)'))
  }

  const runtime = buildRuntime()
  // watch 重建 .build/common 后候选要能跟上：请求期用的 runtime 走 2s TTL 现查，
  // 只做存在性 statSync（4 个文件），开销可忽略
  let runtimeCache = { at: 0, value: runtime }
  function currentRuntime() {
    const now = Date.now()
    if (now - runtimeCache.at > 2000) {
      runtimeCache = { at: now, value: buildRuntime() }
    }
    return runtimeCache.value
  }

  if (options.list) {
    for (const site of selected) {
      const pages = site.fixture ? site.fixture.pages.map((page) => page.id).join(',') : '-'
      console.log(
        site.id + '\t' + site.version + '\t' +
          (site.hasFixture ? 'fixture(' + pages + ')' : 'no-fixture') + '\t' + (site.entry || '-'),
      )
    }
    return
  }

  if (options.check) {
    const health = buildHealth({
      sites: selected,
      plugins: PLUGINS,
      runtime,
      root: ROOT,
      strictSites: options.script ? selected.map((site) => site.id) : [],
    })
    console.log(formatHealth(health))
    process.exit(health.ok ? 0 : 1)
  }

  const dev = createDevManager({ root: ROOT })
  const modes = createModeStore(process.env.HTL_HARNESS_MODE || 'source')
  const config = createConfigSourceStore(process.env.HTL_HARNESS_CONFIG || 'local')
  const endpoints = configEndpoints()
  // 监听地址优先级：命令行 > 环境变量 > .env.toml [server] > 内置默认
  const serverDefaults = serverConfig()
  const port = pickPort(options.port, serverDefaults.port)
  if (!Number.isInteger(port) || port < 0) die('--port 必须是 0 或正整数')
  const hostname = options.host || process.env.HTL_HARNESS_HOST || serverDefaults.host || '127.0.0.1'

  // 服务配置只随绑定端口变化；端口被占用时按候选序列自动避让（见下方循环）。
  const buildServeOptions = (bindPort) => ({
    port: bindPort,
    hostname,
    // 代理 GitHub 等慢页面时默认 10s 会误杀，放宽到 120s
    idleTimeout: 120,
    websocket: {
      open(ws) {
        const { id, target } = ws.data
        let upstream
        try {
          upstream = new WebSocket(target, {
            headers: {
              ...Object.fromEntries(upstreamHeaders(new URL(target)).entries()),
              origin: new URL(target).origin,
            },
          })
        } catch {
          try {
            upstream = new WebSocket(target)
          } catch (error) {
            console.error('[ws] 无法连接 ' + target + '：' + error.message)
            ws.close(1011, 'ws upstream failed')
            return
          }
        }
        upstream.addEventListener('error', (event) => {
          console.error('[ws] upstream error ' + target + '：' + (event.message || ''))
        })
        upstreams.set(id, upstream)
        upstream.addEventListener('message', (event) => {
          try {
            if (ws.readyState === 1) ws.send(event.data)
          } catch {
            /* ignore */
          }
        })
        upstream.addEventListener('close', (event) => {
          upstreams.delete(id)
          try {
            ws.close(event.code, event.reason)
          } catch {
            /* ignore */
          }
        })
        upstream.addEventListener('error', () => {
          try {
            ws.close(1011, 'ws upstream error')
          } catch {
            /* ignore */
          }
        })
      },
      message(ws, message) {
        const upstream = upstreams.get(ws.data.id)
        if (upstream && upstream.readyState === 1) upstream.send(message)
      },
      close(ws) {
        const upstream = upstreams.get(ws.data.id)
        upstreams.delete(ws.data.id)
        if (upstream && upstream.readyState <= 1) upstream.close()
      },
    },
    async fetch(request, srv) {
      const url = new URL(request.url)
      const pathname = url.pathname

      if (request.method === 'OPTIONS') {
        return new Response(null, {
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': '*',
          },
        })
      }

      const sites = options.script
        ? (await getSites()).filter((site) => site.id.toLowerCase() === options.script.toLowerCase())
        : await getSites()

      if (pathname === '/__htl/health') {
        const health = buildHealth({
          sites: allSites,
          plugins: PLUGINS,
          runtime: currentRuntime(),
          root: ROOT,
          strictSites: options.script ? selected.map((site) => site.id) : [],
        })
        return new Response(JSON.stringify(health, null, 2), {
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      }

      if (pathname === '/__htl/mode') {
        if (request.method === 'GET') return jsonResponse({ mode: modes.get() })
        if (request.method !== 'POST') return jsonResponse({ error: '只支持 GET / POST' }, 405)
        let payload
        try {
          payload = await request.json()
        } catch {
          return badRequest('请求体必须是 JSON，例如 {"mode":"packaged"}')
        }
        try {
          modes.set(String((payload && payload.mode) || ''))
        } catch (error) {
          return badRequest(error.message)
        }
        console.log('[harness] 注入方式切换为 ' + (modes.get() === 'packaged' ? '产物' : '实时'))
        return jsonResponse({ ok: true, mode: modes.get() })
      }

      if (pathname === '/__htl/config') {
        if (request.method === 'GET') {
          return jsonResponse({ ...config.snapshot(), endpoints: configEndpoints() })
        }
        if (request.method !== 'POST') return jsonResponse({ error: '只支持 GET / POST' }, 405)
        let payload
        try {
          payload = await request.json()
        } catch {
          return badRequest('请求体必须是 JSON，例如 {"part":"core","source":"remote"}')
        }
        const part = String((payload && payload.part) || '')
        const source = String((payload && payload.source) || '')
        const id = String((payload && payload.id) || '')
        if (part === 'script' && !sites.some((item) => item.id === id)) {
          return badRequest('未知脚本 ' + (id || '(空)'))
        }
        try {
          config.set(part, source, id)
        } catch (error) {
          return badRequest(error.message)
        }
        console.log(
          '[harness] ' + (PART_LABEL[part] || part) + (part === 'script' ? '（' + id + '）' : '') +
            '来源切换为 ' + source,
        )
        return jsonResponse({
          ok: true,
          part,
          id: part === 'script' ? id : '',
          source,
          ...config.snapshot(),
          endpoints: configEndpoints(),
        })
      }

      if (pathname === '/__htl/scripts') {
        if (request.method !== 'GET') return jsonResponse({ error: '只支持 GET' }, 405)
        let target
        try {
          target = normalizeTarget(url.searchParams.get('target'))
        } catch (error) {
          return badRequest('target 需要完整的 http/https 地址：' + ((error && error.message) || error))
        }
        const matched = scriptsForUrl(sites, target)
        const assets = assetsOf(new URL(request.url), currentRuntime())
        const mode = modes.get()
        const scripts = matched.map((site) => scriptEntry(site, mode, assets))
        const parts = await readConfigParts(config.get(), scripts.map((entry) => entry.id))
        for (const entry of scripts) entry.config = parts.scripts[entry.id]
        return jsonResponse({
          target: target.href,
          mode,
          scripts,
          config: { core: parts.core, sources: parts.sources },
        })
      }

      if (pathname === '/__htl/source') {
        if (request.method !== 'GET') return jsonResponse({ error: '只支持 GET' }, 405)
        const id = String(url.searchParams.get('id') || '')
        const site = sites.find((item) => item.id === id)
        if (!site) return badRequest('未知脚本 ' + (id || '(空)'))
        try {
          const source = await dev.ensure(site)
          return jsonResponse({ id, ...source })
        } catch (error) {
          return jsonResponse({ error: String((error && error.message) || error) }, 502)
        }
      }

      const file = staticFile(pathname)
      if (file) return serveStatic(file)
      if (pathname === '/') {
        const raw = url.searchParams.get('url')
        if (!raw) return htmlResponse(landingPage(url.origin, sites))
        try {
          const target = normalizeTarget(raw)
          const next = new URL(localPathOf(target), url.origin)
          for (const [key, value] of url.searchParams) {
            if (key !== 'url') next.searchParams.set(key, value)
          }
          return Response.redirect(next.toString(), 302)
        } catch (error) {
          return new Response(String((error && error.message) || error), { status: 400 })
        }
      }

      const context = {
        sites,
        // getter：请求期实时取候选，watch 重建核心包后无需重启即生效
        get runtime() {
          return currentRuntime()
        },
        dev,
        modes,
        config,
        endpoints,
        scriptFilter: options.script || '',
      }

      const fresh = url.searchParams.has('fresh')
      const target = parseLocalTarget(pathname, pageSearch(url))
      if (!target) return new Response('not found', { status: 404 })

      if (url.searchParams.has('htlFixture')) {
        return fixtureRoute(url, pathname, context)
      }

      if (fresh) cookieJars.delete(target.hostname)

      if (target.protocol === 'ws:' || target.protocol === 'wss:') {
        if (srv.upgrade(request, { data: { id: crypto.randomUUID(), target: target.href } })) return
        return new Response('websocket upgrade failed', { status: 400 })
      }

      try {
        return await proxy(request, target, context)
      } catch (error) {
        return htmlResponse(
          '<!doctype html><meta charset="utf-8"><title>proxy error</title>' +
            '<body style="font:14px/1.6 system-ui;padding:24px"><h1>反向代理失败</h1><p>' +
            escapeHtml(String((error && error.message) || error)) +
            '</p><p>' + escapeHtml(target.href) + '</p></body>',
          502,
        )
      }
    },
  })

  // 端口被占用时自动避让：期望端口 → 顺延 3 个 → 最后交给系统分配（0 = 随机空闲端口）。
  let server = null
  for (const candidate of port > 0 ? [port, port + 1, port + 2, port + 3, 0] : [0]) {
    try {
      server = Bun.serve(buildServeOptions(candidate))
      if (candidate !== port) console.warn('[harness] 端口 ' + port + ' 被占用，自动改用 ' + server.port)
      break
    } catch {
      server = null
    }
  }
  if (!server) die('无法绑定监听端口' + (port ? ' ' + port : '') + '，请用 --port 换一个')

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      dev.closeAll().finally(() => process.exit(0))
    })
  }

  const origin = 'http://' + (hostname === '0.0.0.0' ? '127.0.0.1' : hostname) + ':' + server.port
  const sources = config.get()
  const sourceText = (value) => (value === 'remote' ? '远程' : '本地')
  // 启动摘要只有两段：首行是地址 / 注入方式 / 核心配置来源（watch 关才额外标注），下面每个脚本一行、
  // 带自己生效的独立配置来源（面板里切过的覆盖默认值）。
  console.log(
    '[harness] ' + origin + '  ·  ' + (modes.get() === 'packaged' ? '产物' : '实时') +
      '  ·  ' + sourceText(sources.core) +
      (options['no-watch'] ? '  ·  watch 关' : '') +
      (selected.length ? '' : '  ·  0 个脚本（纯反向代理）'),
  )
  if (selected.length) {
    const nameWidth = Math.max(...selected.map((site) => site.id.length))
    const versionWidth = Math.max(...selected.map((site) => ('v' + site.version).length))
    selected.forEach((site, index) => {
      const source = (sources.script || {})[site.id] || sources.scriptDefault
      console.log(
        '  ' + (index + 1) + '. ' + site.id.padEnd(nameWidth) + '  ' +
          ('v' + site.version).padEnd(versionWidth) + ' - ' + sourceText(source),
      )
    })
  }
  if (!options['no-watch']) {
    const watcher = createWatcher({ root: ROOT, sites: selected })
    watcher.start()
  }

  const open = options.url ? localPathOf(normalizeTarget(options.url)) : options.open ? '/' : ''
  if (open) {
    const target = origin + open
    try {
      const command = process.platform === 'win32' ? ['cmd', '/c', 'start', '', target] : process.platform === 'darwin' ? ['open', target] : ['xdg-open', target]
      Bun.spawn(command, { stdout: 'ignore', stderr: 'ignore' })
    } catch (error) {
      console.warn('[harness] 无法打开浏览器：' + error.message + '，请手动访问 ' + target)
    }
  }
}

if (import.meta.main) {
  main().catch((error) => {
    console.error('[harness] 启动失败：' + ((error && error.stack) || error))
    process.exit(1)
  })
}
