(() => {
  const LOCAL = location.origin
  const params = new URLSearchParams(location.search)
  const RUNTIME = window.__HTL_RUNTIME__ || {}
  const FIXTURE = window.__HTL_FIXTURE__ || {}
  const DISABLED_KEY = 'htl-harness-disabled'
  const menusById = new Map()
  const ICONS = {
    local:
      '<svg viewBox="0 0 24 24"><path d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm0 2v8h16V8H4M1 19h22v2H1v-2Z"/></svg>',
    remote:
      '<svg viewBox="0 0 24 24"><path d="M6.5 19a4.5 4.5 0 0 1-.42-8.98A6 6 0 0 1 17.9 8.5a5 5 0 0 1-.4 10H6.5Zm0-2h11a3 3 0 0 0 0-6h-1.2l-.28-1.4A4 4 0 0 0 12.2 6.5a4 4 0 0 0-3.9 3.1L8 10.8l-1.5.1a2.5 2.5 0 0 0 .1 5Z"/></svg>',
  }
  let entries = []
  let targetHref = window.__HTL_FAKE_URL__

  function disabledSet() {
    try {
      const list = JSON.parse(localStorage.getItem(DISABLED_KEY) || '[]')
      return new Set(Array.isArray(list) ? list.map(String) : [])
    } catch {
      return new Set()
    }
  }

  function saveDisabled(set) {
    try {
      localStorage.setItem(DISABLED_KEY, JSON.stringify([...set]))
    } catch {
      /* 存储不可用时仅本页生效 */
    }
  }

  /**
   * 统一请求 harness 自己的接口：失败时把方法、路径、HTTP 状态和响应片段一起带上。
   * 只报 `response.statusText`（如 "Not Found"）等于什么都没说 —— 面板的错误必须是能直接定位的。
   */
  async function callHarness(path, options = {}) {
    const method = options.method || 'GET'
    const url = LOCAL + path
    let response
    try {
      response = await fetch(url, { cache: 'no-store', ...options })
    } catch (failure) {
      throw new Error(
        method + ' ' + path + ' 连接失败：' + String((failure && failure.message) || failure) +
          '（' + url + '，服务可能已停止，重启 bun run dev 后再试）',
      )
    }
    const raw = await response.text().catch(() => '')
    let detail = null
    if (raw) {
      try {
        detail = JSON.parse(raw)
      } catch {
        detail = null
      }
    }
    if (!response.ok) {
      const head = method + ' ' + path + ' → HTTP ' + response.status + (response.statusText ? ' ' + response.statusText : '')
      const plain = raw.replace(/\s+/g, ' ').trim()
      const body = !detail && plain && plain !== response.statusText ? '；响应：' + plain.slice(0, 120) : ''
      const hint =
        response.status === 404 && path.startsWith('/__htl/')
          ? '；当前服务没有这个接口，多半是旧的 bun run dev 进程，重启后重试'
          : detail && detail.error
            ? '；' + detail.error
            : ''
      throw new Error(head + body + hint)
    }
    return detail
  }
  // Qoder 的隐藏测试页不推进原生 rAF/CSS 过渡，需避免 Vue 离场过渡永久挂起。
  if (document.visibilityState === 'hidden') {
    const nativeAnimate = Element.prototype.animate
    if (nativeAnimate) {
      Element.prototype.animate = function (keyframes, options) {
        const animation = nativeAnimate.call(
          this,
          keyframes,
          typeof options === 'number' ? 0 : { ...options, duration: 0 },
        )
        animation.finish()
        return animation
      }
    }
    let frameId = 0
    const frames = new Map()
    window.requestAnimationFrame = (callback) => {
      const id = ++frameId
      frames.set(id, callback)
      queueMicrotask(() => {
        const frame = frames.get(id)
        if (!frame) return
        frames.delete(id)
        frame(performance.now())
      })
      return id
    }
    window.cancelAnimationFrame = (id) => frames.delete(id)
    const finishTransitions = (root) => {
      root
        .querySelectorAll(
          '.htl-page-leave-active,.htl-page-enter-active,' +
            '.expand-transition-enter-active,.expand-transition-leave-active,' +
            '.htl-list-enter-active,.htl-list-leave-active,.htl-list-move,' +
            '.v-fade-transition-enter-active,.v-fade-transition-leave-active,' +
            '.v-overlay--active .v-overlay__content',
        )
        .forEach((element) => {
          element.getAnimations?.().forEach((animation) => animation.finish())
          const styles = window.getComputedStyle(element)
          const count = Math.max(
            1,
            styles.transitionDuration.split(',').length,
            styles.animationDuration.split(',').length,
          )
          for (let index = 0; index < count; index += 1) {
            element.dispatchEvent(new Event('transitionend', { bubbles: true }))
            element.dispatchEvent(new Event('animationend', { bubbles: true }))
          }
        })
    }
    const attachShadow = Element.prototype.attachShadow
    Element.prototype.attachShadow = function (...args) {
      const root = attachShadow.apply(this, args)
      if (!this.localName.startsWith('htl-')) return root
      let finishQueued = false
      const finishChannel = new MessageChannel()
      finishChannel.port1.onmessage = () => {
        finishQueued = false
        finishTransitions(root)
      }
      const finish = () => {
        if (finishQueued) return
        finishQueued = true
        finishChannel.port2.postMessage(null)
      }
      new MutationObserver(finish).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
      return root
    }
  }
  if (!targetHref) {
    console.error('[harness] missing fake URL')
    return
  }

  /* ---------- 会话重置与自动化 API ---------- */

  function clearSession() {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('gm:') || key === 'htl-harness-console-pos') localStorage.removeItem(key)
      }
    } catch {
      /* 存储不可用时忽略 */
    }
  }

  const initialTarget = (() => {
    try {
      return new URL(targetHref)
    } catch {
      return null
    }
  })()

  // ?fresh 清空会话：以真实代理地址的 location.search 为准——serve 构造 fake URL 前已剥离
  // fresh（pageSearch），所以 initialTarget 里永远检测不到，必须看真实地址。
  if (new URLSearchParams(location.search).has('fresh')) {
    if (initialTarget && initialTarget.searchParams.has('fresh')) {
      initialTarget.searchParams.delete('fresh')
      targetHref = initialTarget.href
    }
    clearSession()
    try {
      const local = new URL(location.href)
      local.searchParams.delete('fresh')
      history.replaceState(null, '', local.pathname + local.search + local.hash)
    } catch {
      /* 忽略 replaceState 失败 */
    }
  }

  const harness = {
    version: 2,
    status: 'loading',
    host: '',
    fixture: { id: FIXTURE.page || null, network: (FIXTURE.network || []).length },
    sites: [],
    apps: [],
    error: '',
    observed() {
      return {
        requests: (window.__acceptRequests || []).slice(),
        downloads: (window.__acceptDownloads || []).slice(),
        opens: (window.__acceptOpens || []).slice(),
        managerDownloads: (window.__acceptManagerDownloads || []).slice(),
      }
    },
    clearStorage: clearSession,
    reset() {
      clearSession()
      location.reload()
    },
  }
  window.__htlHarness = harness

  const fakeLocation = (() => {
    const url = new URL(targetHref)
    const real = window.location
    return {
      href: url.href,
      origin: url.origin,
      protocol: url.protocol,
      host: url.host,
      hostname: url.hostname,
      port: url.port,
      pathname: url.pathname,
      search: url.search,
      hash: url.hash,
      ancestorOrigins: [],
      assign: (value) => real.assign(toLocalHref(value)),
      replace: (value) => real.replace(toLocalHref(value)),
      reload: () => real.reload(),
      toString: () => fakeLocation.href,
    }
  })()
  harness.host = fakeLocation.host

  const nativeFetch = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const href = input instanceof Request ? input.url : String(input)
    if (href === window.__HTL_FAKE_URL__) {
      const rule = window.__HTL_FIXTURE__?.network?.find((item) => item.id === 'page')
      if (rule?.respond?.body != null) {
        if (rule.respond.delay) await new Promise((resolve) => setTimeout(resolve, rule.respond.delay))
        return new Response(rule.respond.body, {
          status: rule.respond.status || 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      }
    }
    return nativeFetch(input, init)
  }

  function toLocalHref(value) {
    const raw = String(value || '')
    if (!raw) return raw
    if (/^\/(?:https?|wss?)\//i.test(raw)) return raw
    try {
      const url = new URL(raw, fakeLocation.href)
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        return (
          '/' +
          url.protocol.slice(0, -1) +
          '/' +
          url.host +
          url.pathname +
          url.search +
          url.hash
        )
      }
    } catch {
      /* ignore */
    }
    return raw
  }

  const fakeWindow = (() => {
    let proxy
    proxy = new Proxy(window, {
      get(target, prop) {
        if (prop === 'location') return fakeLocation
        if (prop === 'window' || prop === 'self' || prop === 'globalThis') return proxy
        const value = Reflect.get(target, prop, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
      set(target, prop, value) {
        if (prop === 'location') return true
        return Reflect.set(target, prop, value, target)
      },
    })
    return proxy
  })()

  async function fetchText(paths, hint) {
    const list = (paths || []).filter(Boolean)
    for (const path of list) {
      const response = await fetch(LOCAL + path, { cache: 'no-store' })
      if (response.ok) return { path, text: await response.text() }
    }
    throw new Error(
      '缺少文件：' + (list.join('、') || '(未配置)') + (hint ? '\n请先运行：' + hint : ''),
    )
  }

  /* ---------- 头部解析与依赖加载（验证模式：按管理器方式逐条执行） ---------- */

  function parseMeta(metaStr) {
    const text = String(metaStr || '')
    const requires = [...text.matchAll(/^\/\/\s*@require\s+(\S+)/gm)].map((match) => match[1])
    const resources = [...text.matchAll(/^\/\/\s*@resource\s+(\S+)\s+(\S+)/gm)].map((match) => ({
      name: match[1],
      url: match[2],
    }))
    return { requires, resources }
  }

  async function readText(url) {
    const href = /^https?:/i.test(url) ? url : LOCAL + url
    const response = await fetch(href, { cache: 'no-store' })
    if (!response.ok) throw new Error('加载失败：' + url + '（' + response.status + '）')
    return response.text()
  }

  async function executeRequire(url) {
    let code = ''
    if (url.startsWith('data:')) {
      code = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    } else if (url.startsWith('/') || url.startsWith(LOCAL)) {
      code = await readText(url)
    } else if (/\/core\.min\.js$/i.test(url)) {
      throw new Error('核心包未就绪：先运行 bun tools/build.mjs --common')
    } else {
      console.warn('[harness] 跳过未支持的 @require：' + url)
      return
    }
    const tag = document.createElement('script')
    tag.textContent = code
    document.head.appendChild(tag)
  }

  /* ---------- 控制台 ---------- */

  function createConsole() {
    const host = document.createElement('htl-test-console')
    host.setAttribute('popover', 'manual')
    host.style.cssText = [
      'position:fixed',
      'left:8px',
      'top:8px',
      'right:auto',
      'bottom:auto',
      'margin:0',
      'padding:0',
      'border:0',
      'background:transparent',
      'z-index:2147483647',
    ].join(';')
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = `
      <style>
        :host { all: initial; }
        .launcher, .panel, .head, .list, .script, .form, .field, textarea { box-sizing: border-box; }
        button, input, textarea { box-sizing: border-box; font-family: inherit; }
        .launcher {
          position: relative;
          display: grid;
          place-items: center;
          width: 40px;
          height: 40px;
          padding: 0;
          border: 0;
          border-radius: 10px;
          background: #24292f;
          color: #fff;
          box-shadow: 0 8px 24px rgba(0, 0, 0, .28);
          cursor: pointer;
          touch-action: none;
          font: 600 15px/1 system-ui, sans-serif;
        }
        .launcher:hover { background: #32383f; }
        .launcher[hidden] { display: none; }
        .dot {
          position: absolute;
          right: -2px;
          bottom: -2px;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #9e6a03;
          box-shadow: 0 0 0 2px #24292f;
        }
        .dot[data-tone="ready"] { background: #2ea043; }
        .dot[data-tone="error"] { background: #f85149; }
        .dot[data-tone="loading"] { background: #2ea043; animation: htl-pulse 1.2s ease-in-out infinite; }
        .panel[hidden] { display: none; }
        .panel {
          display: flex;
          flex-direction: column;
          width: 308px;
          max-width: calc(100vw - 16px);
          max-height: calc(100vh - 16px);
          overflow: hidden;
          border: 1px solid #d0d7de;
          border-radius: 12px;
          background: #fff;
          color: #1f2328;
          box-shadow: 0 16px 40px rgba(0, 0, 0, .24);
          font: 12px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
        }
        .head {
          flex: none;
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 10px 11px;
          background: #24292f;
          color: #fff;
          cursor: move;
          user-select: none;
          touch-action: none;
        }
        .title {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .head .name {
          overflow: hidden;
          font-size: 12.5px;
          font-weight: 600;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .head .sub { color: rgba(255, 255, 255, .6); font-size: 10.5px; }
        .collapse, .shot {
          flex: none;
          display: grid;
          place-items: center;
          width: 22px;
          height: 22px;
          padding: 0;
          border: 0;
          border-radius: 50%;
          background: rgba(255, 255, 255, .14);
          color: #fff;
          cursor: pointer;
        }
        .collapse:hover, .shot:hover { background: rgba(255, 255, 255, .26); }
        .shot[data-busy] { opacity: .45; cursor: progress; }
        .list {
          flex: 1;
          min-height: 0;
          overflow: auto;
        }
        .script { border-top: 1px solid #d8dee4; }
        .script:first-child { border-top: 0; }
        .script .row {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 9px 10px;
        }
        .mark {
          position: relative;
          flex: none;
          display: grid;
          place-items: center;
          width: 24px;
          height: 24px;
          overflow: hidden;
          border-radius: 6px;
          background: #eef1f4;
          box-shadow: inset 0 0 0 1px rgba(31, 35, 40, .1);
          font: 600 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #57606a;
        }
        .logo {
          position: absolute;
          inset: 0;
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .logo[hidden], .initial[hidden] { display: none; }
        .meta {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .meta .name {
          overflow: hidden;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .meta .sub {
          display: flex;
          gap: 6px;
          color: #8c959f;
          font-size: 10.5px;
        }
        .switch {
          position: relative;
          flex: none;
          width: 34px;
          height: 20px;
          padding: 0;
          border: 0;
          border-radius: 10px;
          background: #d0d7de;
          cursor: pointer;
          transition: background .15s ease;
        }
        .switch::after {
          content: "";
          position: absolute;
          top: 2px;
          left: 2px;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #fff;
          box-shadow: 0 1px 2px rgba(0, 0, 0, .2);
          transition: transform .15s ease;
        }
        .switch[aria-checked="true"] { background: #1a7f37; }
        .switch[aria-checked="true"]::after { transform: translateX(14px); }
        .switch:focus-visible { outline: 2px solid #0969da; outline-offset: 2px; }
        .script[data-enabled="false"] .row { opacity: .55; }
        .script[data-tone="loading"] .switch[aria-checked="true"] { animation: htl-pulse 1.2s ease-in-out infinite; }
        .row .part { flex: none; }
        .icon-btn {
          display: grid;
          place-items: center;
          width: 22px;
          height: 22px;
          padding: 0;
          border: 0;
          border-radius: 5px;
          background: transparent;
          color: #57606a;
          cursor: pointer;
        }
        .icon-btn:hover { background: #e6e9ec; color: #1f2328; }
        .icon-btn[aria-pressed="true"] { background: #1a7f37; color: #fff; }
        .icon-btn svg { width: 13px; height: 13px; fill: currentColor; }
        .lead { flex: none; display: grid; place-items: center; width: 22px; height: 22px; color: #8c959f; }
        .lead svg { width: 13px; height: 13px; fill: currentColor; }
        @keyframes htl-pulse { 50% { opacity: .35; } }
        .menu {
          display: flex;
          flex-direction: column;
          padding: 0 8px 8px 42px;
        }
        .menu:empty { display: none; }
        .menu-item {
          width: 100%;
          height: 28px;
          padding: 0 8px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: #1f2328;
          font: 11.5px/28px system-ui, sans-serif;
          text-align: left;
          cursor: pointer;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .menu-item:hover { background: #f3f4f6; }
        .error {
          display: none;
          padding: 0 10px 8px 42px;
          color: #cf222e;
          font-size: 11px;
          overflow-wrap: anywhere;
        }
        .error[data-show] { display: block; }
        .notice {
          display: none;
          padding: 0 10px 6px;
          color: #cf222e;
          font-size: 11px;
          overflow-wrap: anywhere;
        }
        .notice[data-show] { display: block; }
        .notice[data-tone="ok"] { color: #1a7f37; }
        .config {
          flex: none;
          display: flex;
          flex-direction: column;
          gap: 5px;
          padding: 7px 10px;
          border-bottom: 1px solid #d8dee4;
        }
        .config-row {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .config .part { flex: 1; min-width: 0; }
        .sources {
          flex: none;
          display: flex;
          gap: 2px;
          padding: 2px;
          border-radius: 7px;
          background: #f3f4f6;
        }
        .source-error {
          max-height: 128px;
          overflow: auto;
          color: #cf222e;
          font-size: 10.5px;
          line-height: 1.45;
          overflow-wrap: anywhere;
        }
        .source-error:empty { display: none; }
        .part {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          min-width: 0;
          color: #57606a;
          font-size: 10.5px;
        }
        .part::before {
          content: "";
          flex: none;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #afb8c1;
        }
        .part[data-tone="ok"]::before { background: #1a7f37; }
        .part[data-tone="warn"]::before { background: #bf8700; }
        .part[data-tone="error"]::before { background: #cf222e; }
        .part:empty { display: none; }
        .part-text {
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
          color: #cf222e;
        }
        .form {
          flex: none;
          display: flex;
          align-items: flex-start;
          gap: 6px;
          padding: 8px;
          border-bottom: 1px solid #d8dee4;
        }
        .field { position: relative; flex: 1; min-width: 0; }
        textarea {
          display: block;
          width: 100%;
          min-height: 32px;
          padding: 6px 30px 6px 9px;
          border: 1px solid #d0d7de;
          border-radius: 7px;
          background: #fff;
          color: #1f2328;
          font: 11.5px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace;
          resize: none;
          overflow: hidden;
          outline: 0;
        }
        textarea::placeholder { color: #8c959f; }
        textarea:focus { border-color: #0969da; box-shadow: 0 0 0 1px #0969da; }
        .go {
          position: absolute;
          top: 3px;
          right: 3px;
          display: grid;
          place-items: center;
          width: 24px;
          height: 24px;
          padding: 0;
          border: 0;
          border-radius: 5px;
          background: transparent;
          color: #57606a;
          cursor: pointer;
        }
        .go:hover { background: #eef1f4; color: #1f2328; }
      </style>
      <button class="launcher" type="button" aria-label="脚本面板">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"/>
        </svg>
        <span class="dot" data-tone="loading"></span>
      </button>
      <div class="panel" hidden>
        <div class="head" data-drag>
          <span class="title">
            <span class="name"></span>
            <span class="sub"></span>
          </span>
          <button class="shot" type="button" aria-label="截图面板并保存 SVG" title="截图当前已打开的面板，存 SVG（矢量）；按住 Shift 存高清 PNG">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z"/>
            </svg>
          </button>
          <button class="collapse" type="button" aria-label="关闭" aria-expanded="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
            </svg>
          </button>
        </div>
        <form class="form">
          <label class="field">
            <textarea rows="1" spellcheck="false" autocomplete="off" placeholder="https://"></textarea>
            <button class="go" type="submit" aria-label="访问">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/>
              </svg>
            </button>
          </label>
        </form>
        <div class="notice"></div>
        <div class="config">
          <div class="config-row">
            <span class="lead" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M11 15H6L13 1v8h5L11 23v-8Z"/></svg>
            </span>
            <span class="sources">
              <button class="icon-btn" type="button" data-mode="source" aria-label="注入方式：实时源码">
                <svg viewBox="0 0 24 24"><path d="M14.6 16.6 19.2 12l-4.6-4.6L16 6l6 6-6 6-1.4-1.4M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4Z"/></svg>
              </button>
              <button class="icon-btn" type="button" data-mode="packaged" aria-label="注入方式：打包产物">
                <svg viewBox="0 0 24 24"><path d="M12 2 3 6.5v11L12 22l9-4.5v-11L12 2Zm0 2.2 6.9 3.4L12 11 5.1 7.6 12 4.2ZM5 9.2l6 3v7L5 16V9.2Zm8 10v-7l6-3V16l-6 3Z"/></svg>
              </button>
            </span>
            <span class="part"></span>
            <span class="lead" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M3 17v2h6v-2H3M3 5v2h10V5H3m10 16v-2h8v-2h-8v-2h-2v6h2M7 9v2H3v2h4v2h2V9H7m14 4v-2H11v2h10m-4-6h2V5h4V3h-4V1h-2v6Z"/></svg>
            </span>
            <span class="sources">
              <button class="icon-btn" type="button" data-part="core" data-source="local" aria-label="核心配置使用本地">
                <svg viewBox="0 0 24 24"><path d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm0 2v8h16V8H4M1 19h22v2H1v-2Z"/></svg>
              </button>
              <button class="icon-btn" type="button" data-part="core" data-source="remote" aria-label="核心配置使用远程">
                <svg viewBox="0 0 24 24"><path d="M6.5 19a4.5 4.5 0 0 1-.42-8.98A6 6 0 0 1 17.9 8.5a5 5 0 0 1-.4 10H6.5Zm0-2h11a3 3 0 0 0 0-6h-1.2l-.28-1.4A4 4 0 0 0 12.2 6.5a4 4 0 0 0-3.9 3.1L8 10.8l-1.5.1a2.5 2.5 0 0 0 .1 5Z"/></svg>
              </button>
            </span>
          </div>
          <div class="source-error"></div>
        </div>
        <div class="list"></div>
      </div>
    `
    const launcher = root.querySelector('.launcher')
    const dot = root.querySelector('.dot')
    const panel = root.querySelector('.panel')
    const head = root.querySelector('.head')
    const headName = root.querySelector('.head .name')
    const headSub = root.querySelector('.head .sub')
    const list = root.querySelector('.list')
    const notice = root.querySelector('.notice')
    const input = root.querySelector('textarea')
    const form = root.querySelector('.form')
    const collapse = root.querySelector('.collapse')
    const shot = root.querySelector('.shot')
    const sourceButtons = [...root.querySelectorAll('.icon-btn[data-part]')]
    const modeButtons = [...root.querySelectorAll('[data-mode]')]
    const sourceError = root.querySelector('.source-error')
    const coreBox = root.querySelector('.config .part')
    let routeConfig = { core: null, sources: { core: 'local', script: {} } }
    let currentMode = 'source'
    let expanded = false

    headName.textContent = fakeLocation.host || 'harness'
    input.value = targetHref

    const resizeInput = () => {
      input.style.height = 'auto'
      input.style.height = input.scrollHeight + 'px'
    }
    input.addEventListener('input', resizeInput)

    const states = new Map()
    const rows = new Map()

    const refreshSummary = () => {
      const all = [...states.values()]
      const failed = all.filter((state) => state.status === 'error').length
      const loading = all.some((state) => state.status === 'pending' || state.status === 'loading')
      const enabled = [...rows.values()].filter((row) => row.enabled).length
      dot.dataset.tone = failed ? 'error' : loading ? 'loading' : 'ready'
      headSub.textContent =
        all.length + ' 个脚本' +
        (enabled !== all.length ? ' · ' + enabled + ' 启用' : '') +
        (failed ? ' · ' + failed + ' 失败' : '')
    }

    function updateHarnessStatus() {
      const all = [...states.values()]
      harness.status = all.some((item) => item.status === 'error')
        ? 'error'
        : all.some((item) => item.status === 'pending' || item.status === 'loading')
          ? 'loading'
          : 'ready'
      const failed = all.find((item) => item.status === 'error')
      harness.error = failed ? failed.error : ''
    }

    /** 行下的一行错误：脚本加载失败优先，其次独立配置拉取失败（约定：只有失败才显示文字）。 */
    const refreshErrorLine = (id) => {
      const row = rows.get(id)
      if (!row) return
      const state = states.get(id) || {}
      const entry = entries.find((item) => item.id === id)
      const config = entry && entry.config
      const configError =
        config && config.state === 'error' ? '独立配置不可用 · ' + (config.error || '原因未知') : ''
      const message = state.error || configError
      if (message) {
        row.error.textContent = message
        row.error.setAttribute('data-show', '')
        row.error.title = message
      } else {
        row.error.textContent = ''
        row.error.removeAttribute('data-show')
        row.error.removeAttribute('title')
      }
    }

    const setScriptState = (id, patch) => {
      const state = states.get(id)
      const row = rows.get(id)
      if (!state || !row) return
      Object.assign(state, patch)
      const section = row.section
      section.dataset.tone =
        state.status === 'ready' ? 'ready' : state.status === 'error' ? 'error'
          : state.status === 'idle' || state.status === 'disabled' ? 'idle' : 'loading'
      row.ms.textContent = state.durationMs ? state.durationMs + 'ms' : '—'
      row.version.textContent =
        (currentMode === 'packaged' ? state.releaseVersion : state.version) || state.version || ''
      row.version.title = state.path || ''
      refreshErrorLine(id)
      refreshSummary()
      const site = harness.sites.find((item) => item.id === id)
      if (site) Object.assign(site, patch)
      updateHarnessStatus()
    }

    const switchMode = async (mode) => {
      try {
        await callHarness('/__htl/mode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode }),
        })
        location.reload()
      } catch (failure) {
        setNotice('切换注入方式失败：' + String((failure && failure.message) || failure))
      }
    }

    const switchConfig = async (part, source, id) => {
      try {
        await callHarness('/__htl/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ part, source, ...(id ? { id } : {}) }),
        })
        location.reload()
      } catch (failure) {
        setNotice(
          '切换' + (part === 'script' ? '独立配置' : '核心配置') + '来源失败：' +
            String((failure && failure.message) || failure),
        )
      }
    }

    const setNotice = (message) => {
      sourceError.replaceChildren()
      const line = document.createElement('div')
      line.className = 'notice-line'
      line.textContent = message
      sourceError.append(line)
      sourceError.title = message
    }

    const PART_STATE_TEXT = { missing: '未提供', empty: '内容为空', off: '未配置', error: '不可用' }

    /** 用状态点表达来源是否可用，详情（地址 / 原因）放 tooltip；只有失败才直接显文字（text:false 时只留点）。 */
    const fillPart = (box, part, label, { text = true } = {}) => {
      if (!box) return
      box.replaceChildren()
      box.removeAttribute('data-tone')
      box.removeAttribute('title')
      if (!part) return
      const state = part.state || (part.ok ? 'ok' : 'error')
      const tone = state === 'ok' ? 'ok' : state === 'error' ? 'error' : ''
      if (tone) box.dataset.tone = tone
      const detail = [
        (part.source === 'remote' ? '远程' : '本地') + '配置',
        part.url,
        state === 'ok' ? '' : part.error || PART_STATE_TEXT[state] || '不可用',
      ]
        .filter(Boolean)
        .join('\n')
      box.title = label + '\n' + detail
      if (tone !== 'error' || !text) return
      const line = document.createElement('span')
      line.className = 'part-text'
      line.textContent = part.error || '不可用'
      box.append(line)
    }

    const renderConfig = () => {
      for (const button of sourceButtons) {
        const source = button.dataset.source
        button.setAttribute('aria-pressed', String((routeConfig.sources.core || 'local') === source))
        const part = routeConfig.core
        button.title =
          '核心配置 · ' + (source === 'remote' ? '远程' : '本地') +
          (part && part.source === source && part.url ? '\n' + part.url : '')
      }
      for (const button of modeButtons) {
        const mode = button.dataset.mode
        button.setAttribute('aria-pressed', String(currentMode === mode))
        button.title =
          mode === 'source' ? '注入方式 · 实时源码（Vite 现编译）' : '注入方式 · 打包产物（release.user.js）'
      }
      sourceError.replaceChildren()
      sourceError.title = ''
      fillPart(coreBox, routeConfig.core, '核心配置')
      for (const entry of entries) {
        const row = rows.get(entry.id)
        if (!row) continue
        fillPart(row.cfgPart, entry.config, '独立配置 · ' + (entry.name || entry.id), { text: false })
        refreshErrorLine(entry.id)
        const active = (entry.config && entry.config.source) || 'local'
        for (const button of row.cfgSources.querySelectorAll('.icon-btn')) {
          const source = button.dataset.source
          button.setAttribute('aria-pressed', String(active === source))
          button.title =
            '独立配置 · ' + (entry.name || entry.id) + ' · ' + (source === 'remote' ? '远程' : '本地') +
            (entry.config && entry.config.source === source && entry.config.url ? '\n' + entry.config.url : '')
        }
      }
    }

    const renderMenu = (id) => {
      const row = rows.get(id)
      const entry = entries.find((item) => item.id === id)
      if (!row || !entry) return
      const commands = entry.menus || []
      row.rendered = commands.length
      const site = harness.sites.find((item) => item.id === id)
      // 未启用的脚本不运行，也不显示它的 GM 菜单；重新启用时这里会重画。
      if (!row.enabled) {
        row.menu.replaceChildren()
        if (site) site.menus = 0
        return
      }
      row.menu.replaceChildren()
      for (const command of commands) {
        const item = document.createElement('button')
        item.type = 'button'
        item.className = 'menu-item'
        item.textContent = command.name
        item.addEventListener('click', () => {
          setExpanded(false)
          try {
            command.handler && command.handler()
          } catch (failure) {
            setScriptState(id, { error: '菜单命令失败：' + String((failure && failure.message) || failure) })
            setExpanded(true)
          }
        })
        row.menu.append(item)
      }
      if (site) site.menus = row.rendered
    }

    const createRow = (entry) => {
      const section = document.createElement('section')
      section.className = 'script'
      section.dataset.id = entry.id
      section.dataset.tone = 'loading'

      const row = document.createElement('div')
      row.className = 'row'

      const mark = document.createElement('span')
      mark.className = 'mark'
      const logo = document.createElement('img')
      logo.className = 'logo'
      logo.alt = ''
      logo.hidden = true
      const initial = document.createElement('span')
      initial.className = 'initial'
      initial.textContent = (entry.name || entry.id || '?').slice(0, 1)
      mark.append(logo, initial)
      if (entry.icon) {
        logo.addEventListener('load', () => {
          logo.hidden = false
          initial.hidden = true
        })
        logo.addEventListener('error', () => logo.remove())
        logo.src = entry.icon
      }

      const meta = document.createElement('span')
      meta.className = 'meta'
      const name = document.createElement('span')
      name.className = 'name'
      name.textContent = entry.name || entry.id
      name.title = entry.id
      const sub = document.createElement('span')
      sub.className = 'sub'
      const version = document.createElement('span')
      version.className = 'version'
      const ms = document.createElement('span')
      ms.className = 'ms'
      ms.textContent = '—'
      sub.append(version, ms)
      meta.append(name, sub)

      const toggle = document.createElement('button')
      toggle.type = 'button'
      toggle.className = 'switch'
      toggle.setAttribute('role', 'switch')
      toggle.setAttribute('aria-label', '启用脚本')
      toggle.addEventListener('click', () => toggleEnabled(entry.id))

      // 独立配置的本地/远程图标放启停开关左侧同一行；状态点只表达可用性，失败原因走行下错误行。
      const cfgSources = document.createElement('span')
      cfgSources.className = 'sources'
      for (const source of ['local', 'remote']) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'icon-btn'
        button.dataset.source = source
        button.innerHTML = ICONS[source]
        button.setAttribute('aria-label', source === 'local' ? '独立配置使用本地' : '独立配置使用远程')
        button.addEventListener('click', () => {
          const active = (entry.config && entry.config.source) || 'local'
          if (active === source) return
          switchConfig('script', source, entry.id)
        })
        cfgSources.append(button)
      }
      const cfgPart = document.createElement('span')
      cfgPart.className = 'part'

      row.append(mark, meta, cfgPart, cfgSources, toggle)

      const menu = document.createElement('div')
      menu.className = 'menu'
      const error = document.createElement('div')
      error.className = 'error'
      section.append(row, menu, error)
      list.append(section)

      const enabled = !disabledSet().has(entry.id)
      section.dataset.enabled = String(enabled)
      toggle.setAttribute('aria-checked', String(enabled))
      states.set(entry.id, {
        status: enabled ? 'idle' : 'disabled',
        mode: entry.mode,
        durationMs: 0,
        path: '',
        error: '',
        version: entry.version,
        releaseVersion: entry.releaseVersion,
      })
      rows.set(entry.id, { section, toggle, cfgSources, cfgPart, menu, error, version, ms, enabled, rendered: -1 })
      section.dataset.tone = 'idle'
      refreshSummary()
    }

    function toggleEnabled(id) {
      const row = rows.get(id)
      if (!row) return
      row.enabled = !row.enabled
      const disabled = disabledSet()
      if (row.enabled) disabled.delete(id)
      else disabled.add(id)
      saveDisabled(disabled)
      row.section.dataset.enabled = String(row.enabled)
      row.toggle.setAttribute('aria-checked', String(row.enabled))
      const state = states.get(id)
      if (state) {
        if (!row.enabled && state.status === 'idle') state.status = 'disabled'
        else if (row.enabled && state.status === 'disabled') state.status = 'idle'
        setScriptState(id, {})
      }
      const site = harness.sites.find((item) => item.id === id)
      if (site) site.enabled = row.enabled
      renderMenu(id)
      const entry = entries.find((item) => item.id === id)
      if (row.enabled && entry && state && state.status === 'idle') scheduleRun(entry)
    }

    function reconcile(data, options = {}) {
      const next = Array.isArray(data.scripts) ? data.scripts : []
      const previous = new Map(entries.map((item) => [item.id, item]))
      entries = next.map((item) => {
        const old = previous.get(item.id)
        if (old) {
          Object.assign(old, item)
          old.menus = menusById.get(item.id) || old.menus || []
          return old
        }
        item.menus = menusById.get(item.id) || item.menus || []
        return item
      })
      currentMode = data.mode || 'source'
      routeConfig = {
        core: (data.config && data.config.core) || null,
        sources: (data.config && data.config.sources) || { core: 'local', script: {} },
      }
      const nextIds = new Set(next.map((entryItem) => entryItem.id))
      for (const entryItem of next) {
        const row = rows.get(entryItem.id)
        if (!row) {
          createRow(entryItem)
          continue
        }
        const state = states.get(entryItem.id)
        if (!state) continue
        state.version = entryItem.version
        state.releaseVersion = entryItem.releaseVersion
        if (state.status === 'idle' || state.status === 'disabled') {
          state.mode = entryItem.mode
          state.status = row.enabled ? 'idle' : 'disabled'
        }
        row.version.textContent =
          (currentMode === 'packaged' ? entryItem.releaseVersion : entryItem.version) ||
          entryItem.version || ''
      }
      for (const [id, row] of [...rows]) {
        if (nextIds.has(id)) continue
        const status = (states.get(id) || {}).status
        if (status === 'loading' || status === 'ready' || status === 'error') continue
        row.section.remove()
        rows.delete(id)
        states.delete(id)
      }
      harness.sites = next.map((entryItem) => {
        const state = states.get(entryItem.id) || {}
        const row = rows.get(entryItem.id) || {}
        return {
          id: entryItem.id,
          mode: entryItem.mode,
          status: state.status || 'idle',
          durationMs: state.durationMs || 0,
          path: state.path || '',
          error: state.error || '',
          menus: 0,
          enabled: !!row.enabled,
        }
      })
      renderConfig()
      refreshSummary()
      updateHarnessStatus()
      if (options.autorun !== false) {
        for (const entryItem of next) scheduleRun(entryItem)
      }
    }

    refreshSummary()
    renderConfig()

    for (const button of sourceButtons) {
      button.addEventListener('click', () => {
        if (button.dataset.source === (routeConfig.sources.core || 'local')) return
        switchConfig('core', button.dataset.source)
      })
    }
    for (const button of modeButtons) {
      button.addEventListener('click', () => {
        if (button.dataset.mode === currentMode) return
        switchMode(button.dataset.mode)
      })
    }

    const setExpanded = (value) => {
      expanded = value
      launcher.hidden = value
      panel.hidden = !value
      collapse.setAttribute('aria-expanded', String(value))
      if (value) {
        requestAnimationFrame(resizeInput)
        scheduleRefresh()
      }
    }

    /** 面板顶部的一行提示：错误常驻到下次操作，成功 4 秒后自己收起。 */
    let noticeTimer = 0
    const flash = (message, tone = 'error') => {
      window.clearTimeout(noticeTimer)
      notice.textContent = message
      notice.dataset.tone = tone
      notice.setAttribute('data-show', '')
      if (tone === 'ok') {
        noticeTimer = window.setTimeout(() => notice.removeAttribute('data-show'), 4000)
      }
    }

    /**
     * 截图：识别当前已打开的面板（脚本抽屉优先，其次本面板）。
     * 默认存 SVG（矢量）；按住 Shift 存高清 PNG。SVG 出不来时 shot.mjs 自己回落到 PNG。
     */
    shot.addEventListener('click', async (event) => {
      if (shot.dataset.busy) return
      shot.dataset.busy = '1'
      shot.setAttribute('aria-busy', 'true')
      try {
        const module = await import(LOCAL + '/__htl/harness/shot.mjs')
        const result = await module.captureAndSave({ format: event.shiftKey ? 'png' : 'svg' })
        const kb = Math.max(1, Math.round(result.blob.size / 1024))
        flash(
          '已保存 ' + result.name + '（' + result.width + '×' + result.height + '，' + kb + ' KB）',
          'ok',
        )
      } catch (error) {
        flash('截图失败：' + String((error && error.message) || error))
      } finally {
        delete shot.dataset.busy
        shot.removeAttribute('aria-busy')
      }
    })

    const applyTarget = () => {
      const value = input.value.trim()
      const fail = flash
      window.clearTimeout(noticeTimer)
      notice.removeAttribute('data-show')
      if (!value) {
        location.assign('/')
        return
      }
      let target
      try {
        target = new URL(value)
      } catch {
        fail('地址格式不正确')
        return
      }
      if (!/^(https?|wss?):$/.test(target.protocol)) {
        fail('仅支持 http/https/ws/wss')
        return
      }
      const next = new URL(
        '/' +
          target.protocol.slice(0, -1) +
          '/' +
          target.host +
          target.pathname +
          target.search,
        location.origin,
      )
      if (params.has('gate')) next.searchParams.set('gate', params.get('gate'))
      location.assign(next.pathname + next.search + target.hash)
    }

    const savePos = () => {
      try {
        localStorage.setItem(
          'htl-harness-console-pos',
          JSON.stringify({ left: host.style.left, top: host.style.top }),
        )
      } catch {
        /* 忽略存储失败 */
      }
    }

    const moveBy = (dragState, event) => {
      const box = (expanded ? panel : launcher).getBoundingClientRect()
      const left = Math.min(
        Math.max(4, dragState.left + event.clientX - dragState.x),
        innerWidth - box.width - 4,
      )
      const top = Math.min(
        Math.max(4, dragState.top + event.clientY - dragState.y),
        innerHeight - box.height - 4,
      )
      host.style.left = left + 'px'
      host.style.top = top + 'px'
    }

    const attachDrag = (element, onTap) => {
      let dragState = null
      element.addEventListener('pointerdown', (event) => {
        // 指针捕获会把后续 pointerup / click 重定向到捕获元素，头部里的每个按钮都会被吞掉。
        const control = event.target.closest('button, a, input, textarea, select, label')
        if (control && control !== element) return
        const box = host.getBoundingClientRect()
        dragState = {
          x: event.clientX,
          y: event.clientY,
          left: box.left,
          top: box.top,
          moved: false,
        }
        try {
          element.setPointerCapture(event.pointerId)
        } catch {
          /* ignore */
        }
      })
      element.addEventListener('pointermove', (event) => {
        if (!dragState) return
        if (Math.abs(event.clientX - dragState.x) + Math.abs(event.clientY - dragState.y) > 4) {
          dragState.moved = true
        }
        if (dragState.moved) moveBy(dragState, event)
      })
      element.addEventListener('pointerup', () => {
        if (!dragState) return
        const moved = dragState.moved
        dragState = null
        if (moved) savePos()
        else if (onTap) onTap()
      })
      element.addEventListener('pointercancel', () => {
        dragState = null
      })
    }

    attachDrag(launcher, () => setExpanded(true))
    attachDrag(head)
    launcher.addEventListener('click', () => setExpanded(true))
    launcher.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setExpanded(true)
      }
    })
    collapse.addEventListener('click', () => setExpanded(false))
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      applyTarget()
    })
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        applyTarget()
      }
    })

    try {
      const saved = JSON.parse(localStorage.getItem('htl-harness-console-pos') || 'null')
      if (saved && saved.left && saved.top) {
        host.style.left = saved.left
        host.style.top = saved.top
      }
    } catch {
      /* ignore */
    }

    setExpanded(false)

    setInterval(() => {
      for (const entry of entries) {
        const row = rows.get(entry.id)
        const count = (entry.menus || []).length
        if (row && row.rendered !== count) renderMenu(entry.id)
      }
    }, 300)

    document.documentElement.append(host)
    try {
      host.showPopover()
    } catch {
      /* 不支持 popover 时保持普通固定定位 */
    }

    return {
      setScriptState,
      reconcile,
      setNotice,
      getState(id) {
        return states.get(id)
      },
      syncMenus() {
        for (const entry of entries) renderMenu(entry.id)
      },
      setTarget(href) {
        if (root.activeElement !== input) input.value = href
      },
      raise() {
        try {
          host.hidePopover()
          host.showPopover()
        } catch {
          /* ignore */
        }
      },
    }
  }

  const consoleUI = createConsole()

  function targetFromLocalUrl(url) {
    const search = new URLSearchParams(url.search)
    for (const key of ['htlFixture', 'fresh', 'gate']) search.delete(key)
    const suffix = search.toString()
    const match = /^\/(https?|wss?)\/([^/]+)(\/.*)?$/.exec(url.pathname)
    if (match) {
      return new URL(
        match[1] + '://' + match[2] + (match[3] || '/') + (suffix ? '?' + suffix : '') + url.hash,
      )
    }
    let fallbackHost = ''
    try {
      fallbackHost = new URL(window.__HTL_FAKE_URL__).host
    } catch {
      /* ignore */
    }
    if (!fallbackHost) throw new Error('无法从本地路径推断目标主机')
    return new URL('https://' + fallbackHost + url.pathname + (suffix ? '?' + suffix : '') + url.hash)
  }

  let lastFakeHref = fakeLocation.href
  let syncing = false

  function applyFakeTarget(target) {
    const changed = target.href !== lastFakeHref
    lastFakeHref = target.href
    Object.assign(fakeLocation, {
      href: target.href,
      origin: target.origin,
      protocol: target.protocol,
      host: target.host,
      hostname: target.hostname,
      port: target.port,
      pathname: target.pathname,
      search: target.search,
      hash: target.hash,
    })
    window.__HTL_FAKE_URL__ = target.href
    consoleUI.setTarget(target.href)
    return changed
  }

  function syncFromLocal(redispatch = true) {
    const local = new URL(location.href)
    if (local.origin !== LOCAL) return false
    let target
    try {
      target = targetFromLocalUrl(local)
    } catch {
      return false
    }
    const changed = applyFakeTarget(target)
    if (changed && redispatch && !syncing) {
      syncing = true
      window.dispatchEvent(new Event('htl:location'))
      syncing = false
    }
    return changed
  }

  function installLocationSync() {
    const appPush = history.pushState
    history.pushState = function (state, title, url) {
      const result = appPush.apply(this, arguments)
      if (url && syncFromLocal(false)) window.dispatchEvent(new Event('htl:location'))
      return result
    }
    const appReplace = history.replaceState
    history.replaceState = function (state, title, url) {
      const result = appReplace.apply(this, arguments)
      if (url && syncFromLocal(false)) window.dispatchEvent(new Event('htl:location'))
      return result
    }
    for (const event of [
      'popstate',
      'hashchange',
      'turbo:load',
      'turbo:render',
      'turbo:frame-render',
      'turbo:morph',
      'pageshow',
    ]) {
      window.addEventListener(event, () => syncFromLocal(true))
    }
    setInterval(() => syncFromLocal(true), 500)
  }

  /* ---------- 执行 ---------- */

  const handles = new Map()
  const waiters = new Map()
  let lastHandle = null
  Object.defineProperty(window, '__htl', {
    configurable: true,
    get: () => lastHandle,
    set: (handle) => {
      lastHandle = handle
      const entry = window.__HTL_CURRENT__
      if (!entry) return
      handles.set(entry.id, handle)
      const resolve = waiters.get(entry.id)
      if (resolve) {
        waiters.delete(entry.id)
        resolve()
      }
    },
  })

  function waitForHandle(id) {
    if (handles.has(id)) return Promise.resolve()
    return Promise.race([
      new Promise((resolve) => waiters.set(id, resolve)),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ])
  }

  const withTimeout = (promise, ms, message) =>
    Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms))])

  async function runSource(entry) {
    const source = await sourceOf(entry)
    if (!source || !source.url) {
      throw new Error('源码服务未就绪：查看 harness 终端日志')
    }
    entry.resources = { 'htl-css': await ensureCss() }
    const path = source.url + (source.entry || '/src/main.ts') + '?t=' + Date.now()
    await withTimeout(import(/* @vite-ignore */ path), 20000, '脚本源码加载超时（20s）：' + path)
    return path
  }

  async function runPackaged(entry) {
    const { requires, resources } = parseMeta(entry.releaseMetaStr)
    const loaded = {}
    for (const resource of resources) loaded[resource.name] = await readText(resource.url)
    entry.resources = loaded
    for (const url of requires) await executeRequire(url)
    const app = await fetchText([entry.release], 'bun tools/build.mjs --script ' + entry.id)
    const end = app.text.indexOf('// ==/UserScript==')
    const body = end >= 0 ? app.text.slice(end + '// ==/UserScript=='.length) : app.text
    new Function('window', 'location', 'unsafeWindow', body + '\n//# sourceURL=' + app.path)(
      fakeWindow,
      fakeLocation,
      fakeWindow,
    )
    return app.path
  }

  let cssPromise = null
  function ensureCss() {
    if (!cssPromise) {
      cssPromise = fetchText(
        (RUNTIME.common && RUNTIME.common.css) || [],
        'bun tools/build.mjs --common',
      ).then(
        (result) => result.text,
        // 失败不缓存：否则本次页面后续所有脚本都拿不到 CSS，只能整页刷新
        (error) => {
          cssPromise = null
          throw error
        },
      )
    }
    return cssPromise
  }

  const sourceCache = new Map()
  let runChain = Promise.resolve()

  function scheduleRun(entry) {
    if (!entry) return
    const state = consoleUI.getState(entry.id)
    if (!state || state.status !== 'idle') return
    runChain = runChain.then(() => runEntry(entry)).catch(() => {})
  }

  async function runEntry(entry) {
    const startedAt = performance.now()
    entry.menus = menusById.get(entry.id) || entry.menus || []
    window.__HTL_CURRENT__ = entry
    consoleUI.setScriptState(entry.id, { status: 'loading', error: '' })
    try {
      // 只有 ?gate=1（首次同意流程演示）才清访问记录；普通加载保留记录，许可期才能按真实行为显示。
      if (new URLSearchParams(location.search).has('gate')) {
        localStorage.removeItem('gm:hutolu-' + entry.id + '-access-v1')
      }
      const mode = entry.mode || 'source'
      const path = mode === 'source' ? await runSource(entry) : await runPackaged(entry)
      await waitForHandle(entry.id)
      await new Promise((resolve) => setTimeout(resolve, 250))
      menusById.set(entry.id, entry.menus || [])
      const durationMs = Math.round(performance.now() - startedAt)
      consoleUI.setScriptState(entry.id, { status: 'ready', path, durationMs })
      harness.apps.push({ id: entry.id, path, mode, durationMs })
      console.log('[harness] ' + entry.id + ' loaded (' + mode + ') at', fakeLocation.href)
      consoleUI.syncMenus()
      consoleUI.raise()
    } catch (error) {
      console.error('[harness] ' + entry.id, error)
      consoleUI.setScriptState(entry.id, {
        status: 'error',
        error: String((error && error.message) || error),
        durationMs: Math.round(performance.now() - startedAt),
      })
    }
  }

  async function sourceOf(entry) {
    if (!sourceCache.has(entry.id)) {
      const source = await callHarness('/__htl/source?id=' + encodeURIComponent(entry.id))
      if (!source || source.error || !source.url) {
        throw new Error((source && source.error) || ('源码服务未就绪：' + entry.id))
      }
      sourceCache.set(entry.id, source)
    }
    return sourceCache.get(entry.id)
  }

  let routeTimer = 0
  let routeSeq = 0

  async function refreshRoute(options = {}) {
    const seq = ++routeSeq
    try {
      const data = await callHarness('/__htl/scripts?target=' + encodeURIComponent(fakeLocation.href))
      if (seq !== routeSeq) return
      consoleUI.reconcile(data, options)
    } catch (error) {
      if (seq !== routeSeq) return
      consoleUI.setNotice('获取脚本列表失败：' + String((error && error.message) || error))
    }
  }

  function scheduleRefresh(options = {}) {
    clearTimeout(routeTimer)
    routeTimer = setTimeout(() => refreshRoute(options), 200)
  }

  try {
    localStorage.removeItem('gm:common-banner-v2')
  } catch {
    /* 存储不可用时忽略 */
  }
  window.__HTL_FAKE_LOCATION__ = fakeLocation
  installLocationSync()
  window.addEventListener('htl:location', () => scheduleRefresh({ autorun: true }))
  consoleUI.raise()
  refreshRoute({ autorun: true })
})()
