/**
 * gm-mocks - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 通用 GM_* 桩 + 夹具网络规则解释器。所有脚本知识来自页面注入的：
 *   window.__HTL_RUNTIME__  公共包路径、假最新版本号
 *   window.__HTL_FIXTURE__  network 规则、observe 开关、passThrough 白名单
 *   window.__HTL_CURRENT__  当前正在执行的脚本条目，由 loader 在每次执行前写入
 * 本文件不认识任何脚本或域名。
 *
 * 归属到单个脚本的：GM_info、菜单命令、@resource 文本（entry.resources）。
 * 仍然全局共享的：gm: 存储（键名自带脚本 id）、__HTL_FIXTURE__ 网络规则与透传白名单、
 * __accept* 观察器、__HTL_RUNTIME__、unsafeWindow。
 */
;(() => {
  const runtime = window.__HTL_RUNTIME__ || {}
  const fixture = window.__HTL_FIXTURE__ || {}
  // 注入方式：packaged = 验证线上产物（版本检查打真实渠道），source = 本地源码（固定假版本号）。
  const packaged = runtime.mode === 'packaged'

  let current = null
  Object.defineProperty(window, '__HTL_CURRENT__', {
    configurable: true,
    get: () => current,
    set: (entry) => {
      current = entry || null
    },
  })

  function fallbackMeta(entry) {
    return [
      '// ==UserScript==',
      '// @name ' + ((entry && entry.name) || 'htl harness'),
      '// @version ' + ((entry && entry.version) || '0.0.0'),
      '// ==/UserScript==',
    ].join('\n')
  }

  function infoFor(entry) {
    if (!entry) return { script: { version: '0.0.0', name: 'htl harness', scriptMetaStr: fallbackMeta(null) } }
    const release = entry.mode === 'packaged'
    const metaStr = (release ? entry.releaseMetaStr : entry.metaStr) || entry.metaStr || fallbackMeta(entry)
    return {
      script: {
        version: (release ? entry.releaseVersion : entry.version) || entry.version || '0.0.0',
        name: entry.name || 'htl harness',
        scriptMetaStr: metaStr,
      },
    }
  }

  Object.defineProperty(window, 'GM_info', { configurable: true, get: () => infoFor(current) })

  window.GM_getValue = (key, fallback) => {
    const value = localStorage.getItem('gm:' + key)
    if (value == null) return fallback
    try {
      return JSON.parse(value)
    } catch {
      // 脏数据（手改/半截写入）按缺失处理，别让整份脚本崩掉
      return fallback
    }
  }
  window.GM_setValue = (key, value) => localStorage.setItem('gm:' + key, JSON.stringify(value))

  window.GM_registerMenuCommand = (name, handler) => {
    if (!current) return name
    current.menus = current.menus || []
    current.menus.push({ name, handler })
    return name
  }

  window.GM_getResourceText = (name) => {
    const resources = (current && current.resources) || {}
    return typeof resources[name] === 'string' ? resources[name] : ''
  }

  /* ---------- 观察器 ---------- */

  const observed = { requests: [], downloads: [], opens: [] }
  const observe = fixture.observe || {}
  window.__acceptRequests = observed.requests
  window.__acceptDownloads = observed.downloads
  window.__acceptOpens = observed.opens

  if (observe.downloads) {
    const nativeClick = HTMLAnchorElement.prototype.click
    // 只记录、不拦截：手动在 harness 里点下载也要真的落文件；自动断言仍可读 __acceptDownloads。
    HTMLAnchorElement.prototype.click = function (...args) {
      if (this.download) {
        observed.downloads.push({ name: this.download, href: this.href })
      }
      return nativeClick.apply(this, args)
    }
  }

  const nativeOpen = window.open
  window.open = function (url, ...rest) {
    if (observe.opens) observed.opens.push(String(url || ''))
    return nativeOpen.call(this, url, ...rest)
  }
  window.GM_openInTab = (url) => {
    if (observe.opens) observed.opens.push(String(url || ''))
    // 记录之外真的开标签页：手动在 harness 里点重定向源要能看到落地页。
    const win = nativeOpen.call(window, String(url || ''), '_blank', 'noopener')
    return {
      closed: false,
      close() {
        try {
          win && win.close()
        } catch {
          /* ignore */
        }
      },
    }
  }

  // GM_download：目录 ZIP 等内存文件的保存通道；只记录不落盘，断言读 __acceptManagerDownloads。
  // localStorage['htl-no-manager-download']='1' 时模拟管理器不支持，走 Blob 回落。
  const managerDownloads = []
  window.__acceptManagerDownloads = managerDownloads
  window.GM_download = (options) => {
    if (localStorage.getItem('htl-no-manager-download') === '1') throw new Error('GM_download disabled')
    managerDownloads.push({
      name: String((options && options.name) || ''),
      url: String((options && options.url) || ''),
      via: 'GM_download',
    })
    setTimeout(() => {
      try {
        options && options.onload && options.onload()
      } catch {
        /* ignore */
      }
    }, 0)
    return {
      abort() {
        try {
          options && options.onabort && options.onabort()
        } catch {
          /* ignore */
        }
      },
    }
  }

  /* ---------- 网络规则解释器 ---------- */

  function compile(source, label) {
    try {
      return new RegExp(source, 'i')
    } catch (error) {
      console.warn('[harness] ' + label + ' 正则无效：' + source + '（' + error.message + '）')
      return null
    }
  }

  const rules = (fixture.network || [])
    .map((rule, index) => {
      const matcher = rule && rule.when && rule.when.url ? compile(rule.when.url, 'network[' + index + ']') : null
      return matcher ? { rule, matcher } : null
    })
    .filter(Boolean)
  const passAllow = (fixture.passThrough && fixture.passThrough.allow) || []
  const passDeny = (fixture.passThrough && fixture.passThrough.deny) || []
  // 夹具页（?htlFixture=）与真实代理页共用同一份 __HTL_FIXTURE__：
  // 规则的默认作用域是夹具页，真实页一律走真实网络——否则在真实路径上测下载，
  // 拿到的会是被规则伪造的字节，「下载失败」永远测不出来。
  // scope: 'any' 的规则（如广告位配置）两边都生效。
  const onFixturePage = !!fixture.page

  function number(value) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }

  function headerOf(options, name) {
    const headers = (options && options.headers) || {}
    for (const [key, value] of Object.entries(headers)) {
      if (String(key).toLowerCase() === name) return String(value == null ? '' : value)
    }
    return null
  }

  /** 规则上的 when.headers：按名字（大小写不敏感）取值，值按正则匹配；缺这个头直接不命中。 */
  function matchHeaders(when, options) {
    for (const [name, source] of Object.entries(when.headers || {})) {
      const value = headerOf(options, String(name).toLowerCase())
      if (value == null) return false
      if (!new RegExp(source, 'i').test(value)) return false
    }
    return true
  }

  function matchRule(url, options) {
    const method = String((options && options.method) || 'GET').toUpperCase()
    const responseType = (options && options.responseType) || 'text'
    for (const entry of rules) {
      if (!onFixturePage && entry.rule.scope !== 'any') continue
      if (!entry.matcher.test(url)) continue
      const when = entry.rule.when || {}
      if (when.method && when.method !== '*' && when.method.toUpperCase() !== method) continue
      if (when.responseType && when.responseType !== '*' && when.responseType !== responseType) continue
      if (when.headers && !matchHeaders(when, options)) continue
      return entry.rule
    }
    return null
  }

  function bodyText(respond, value) {
    if (respond.type === 'json') return JSON.stringify(value == null ? {} : value)
    if (respond.type === 'empty') return ''
    return String(value == null ? '' : value)
  }

  function binaryOf(respond, text) {
    const bytes = Math.max(1, Number(respond.bytes) || 0)
    if (respond.bytes) {
      const buffer = new Uint8Array(bytes)
      if (respond.fill !== 'zero') {
        for (let index = 0; index < bytes; index++) buffer[index] = index % 256
      }
      return buffer.buffer.slice(0)
    }
    const encoded = new TextEncoder().encode(text)
    return encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength)
  }

  function deliver(rule, url, options) {
    const respond = rule.respond || {}
    const status = (respond.statusFrom && number(window[respond.statusFrom])) || respond.status || 200
    const delay = (respond.delayFrom && number(window[respond.delayFrom])) ?? respond.delay ?? 30
    const ok = status >= 200 && status < 300
    const value = ok ? respond.body : (respond.bodyWhenFailed === undefined ? { error: 'fixture failure' } : respond.bodyWhenFailed)
    const text = bodyText(respond, value)
    const contentType = respond.contentType || (respond.type === 'json' ? 'application/json' : respond.type === 'html' ? 'text/html' : 'text/plain')
    const responseHeaders = Object.entries({ 'content-type': contentType, ...(respond.headers || {}) })
      .map(([name, headerValue]) => name + ': ' + headerValue)
      .join('\r\n')

    let timer = 0
    const handle = {
      abort() {
        clearTimeout(timer)
        options && options.onabort && options.onabort()
      },
    }
    timer = setTimeout(() => {
      try {
        if ((options && options.responseType) === 'arraybuffer') {
          const buffer = binaryOf(respond, text)
          options.onprogress && options.onprogress({ loaded: buffer.byteLength, total: buffer.byteLength })
          options.onload &&
            options.onload({ status, response: buffer, responseText: '', responseHeaders, finalUrl: url })
        } else {
          options.onload &&
            options.onload({ status, responseText: text, responseHeaders, finalUrl: url })
        }
      } catch (error) {
        options.onerror && options.onerror(error)
      }
    }, delay)
    return handle
  }

  /**
   * 真实网络开关：把 GM_xhr 转成同源代理请求（受夹具 allow/deny 约束）。
   * forced 由验证模式的版本检查使用——产物模式验证的就是线上那份，不能拿假数据顶替。
   */
  function passThrough(url, options, forced = false) {
    if (!forced && localStorage.getItem('htl-accept-real-platforms') !== '1') return null
    if (!/^https?:/i.test(url)) return null
    if (passDeny.some((source) => new RegExp(source, 'i').test(url))) return null
    if (passAllow.length && !passAllow.some((source) => new RegExp(source, 'i').test(url))) return null

    const target = new URL(url)
    const local = '/' + target.protocol.slice(0, -1) + '/' + target.host + target.pathname + target.search
    const headers = new Headers((options && options.headers) || {})
    const referer = headers.get('Referer') || headers.get('referer')
    const agent = headers.get('User-Agent') || headers.get('user-agent')
    headers.delete('Referer')
    headers.delete('referer')
    headers.delete('User-Agent')
    headers.delete('user-agent')
    if (referer) headers.set('x-htl-upstream-referer', referer)
    if (agent) headers.set('x-htl-upstream-ua', agent)

    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
      options && options.ontimeout && options.ontimeout()
    }, Number((options && options.timeout) || 12000))

    fetch(local, {
      method: (options && options.method) || 'GET',
      headers,
      body: options && options.data,
      signal: controller.signal,
      credentials: 'same-origin',
    })
      .then(async (response) => {
        const responseHeaders = [...response.headers.entries()].map(([name, value]) => name + ': ' + value).join('\r\n')
        const finalUrl = response.headers.get('x-htl-final-url') || url
        if (options && options.responseType === 'arraybuffer') {
          const buffer = await response.arrayBuffer()
          options.onprogress && options.onprogress({ loaded: buffer.byteLength, total: buffer.byteLength })
          options.onload && options.onload({ status: response.status, response: buffer, responseText: '', responseHeaders, finalUrl })
        } else {
          const text = await response.text()
          options.onload && options.onload({ status: response.status, responseText: text, responseHeaders, finalUrl })
        }
      })
      .catch((error) => {
        // 超时已经回调过 ontimeout，不能再补一发 onerror（脚本侧会重复报错/重复状态迁移）
        if (timedOut) return
        options && options.onerror && options.onerror(error)
      })
      .finally(() => clearTimeout(timer))

    return {
      abort() {
        clearTimeout(timer)
        controller.abort()
      },
    }
  }

  /**
   * 实时模式的假最新版本：显式配置（HTL_HARNESS_FAKE_LATEST）优先；
   * 否则按 localStorage 计数每次 +1，连点几次能看到版本号在变，一眼就知道不是线上真实版本。
   */
  function fakeLatest() {
    if (runtime.fakeLatestVersion) return runtime.fakeLatestVersion
    const key = 'htl-fake-latest-seq'
    const next = (parseInt(localStorage.getItem(key) || '0', 10) || 0) + 1
    localStorage.setItem(key, String(next))
    return '9.9.9.' + next
  }

  /**
   * 同源代理地址：代理页上跨域直连必被 CORS 拦截，任何 http(s) 请求都映射成
   * /proto/host/path?search 走 harness 的通用反向代理。非 http(s) 原样返回。
   */
  function proxiedUrl(url) {
    try {
      const target = new URL(url)
      if (target.protocol !== 'http:' && target.protocol !== 'https:') return url
      return '/' + target.protocol.slice(0, -1) + '/' + target.host + target.pathname + target.search
    } catch {
      return url
    }
  }

  window.GM_xmlhttpRequest = (options) => {
    const url = String((options && options.url) || '')
    if (observe.requests) {
      observed.requests.push({ url, method: (options && options.method) || 'GET', headers: { ...((options && options.headers) || {}) }, anonymous: !!(options && options.anonymous) })
    }

    const rule = matchRule(url, options)
    if (rule) return deliver(rule, url, options || {})

    const real = passThrough(url, options || {})
    if (real) return real

    if (url.endsWith('.user.js') || url.includes('user.js')) {
      // 验证模式：产物就是要发出去的那份，检查更新必须读线上真实版本（经同源代理，绕过 CORS）。
      // 真实请求失败就让它失败（脚本侧显示「检测失败」），绝不偷偷拿假版本号顶替。
      // 只有压根走不了真实网络（非 http 地址、夹具 deny）时才回落，并留一条 warn。
      if (packaged) {
        const real = passThrough(url, options || {}, true)
        if (real) return real
        console.warn('[harness] 验证模式的版本地址无法走真实网络，退回假版本号：' + url)
      }
      // 实时模式：源码没有线上对应物，给一个每次都不同的假版本号，保证「发现更新」分支可测且一眼看出是假数据。
      const version = fakeLatest()
      return deliver(
        { respond: { type: 'text', delay: 20, body: '// ==UserScript==\n// @version ' + version + '\n// ==/UserScript==\n' } },
        url,
        options || {},
      )
    }

    if (options && options.responseType === 'arraybuffer') {
      let timer = 0
      const handle = {
        abort() {
          clearTimeout(timer)
          options.onabort && options.onabort()
        },
      }
      fetch(proxiedUrl(url), { cache: 'no-store' })
        .then(async (response) => {
          const buffer = await response.arrayBuffer()
          // 真实下载也要带上真实响应头：脚本靠 content-type / content-length 判断「200 的错误页」。
          const responseHeaders = [...response.headers.entries()].map(([name, value]) => name + ': ' + value).join('\r\n')
          options.onprogress && options.onprogress({ loaded: buffer.byteLength, total: buffer.byteLength })
          options.onload && options.onload({ status: response.status, response: buffer, responseText: '', responseHeaders, finalUrl: url })
        })
        .catch((error) => options.onerror && options.onerror(error))
      return handle
    }

    // 真实代理页（非夹具页）：未匹配的请求走真实网络，脚本的 API 兜底等链路保持可用；
    // 夹具页维持离线假数据（{}），保证夹具自洽。
    if (!onFixturePage) {
      let timer = 0
      const handle = {
        abort() {
          clearTimeout(timer)
          options.onabort && options.onabort()
        },
      }
      timer = setTimeout(() => options.ontimeout && options.ontimeout(), 15000)
      // 跨域地址不能直连（代理页上必被 CORS 拦截），统一映射成同源 /proto/host/path 代理地址
      fetch(proxiedUrl(url), { cache: 'no-store' })
        .then(async (response) => {
          const text = await response.text()
          options.onload && options.onload({ status: response.status, responseText: text, responseHeaders: '', finalUrl: url })
        })
        .catch((error) => options.onerror && options.onerror(error))
        .finally(() => clearTimeout(timer))
      return handle
    }

    return deliver({ respond: { type: 'json', delay: 30, body: {} } }, url, options || {})
  }

  window.GM = {
    getValue: window.GM_getValue,
    setValue: window.GM_setValue,
    registerMenuCommand: window.GM_registerMenuCommand,
    getResourceText: window.GM_getResourceText,
    xmlHttpRequest: window.GM_xmlhttpRequest,
  }
  Object.defineProperty(window.GM, 'info', { enumerable: true, get: () => infoFor(current) })

  window.unsafeWindow = window
})()
