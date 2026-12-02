/**
 * shot.mjs - 2026/12/01 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 面板截图：识别当前已打开的面板（脚本抽屉优先，退回到调试面板自身），抓成 SVG / PNG 并自动下载。
 *
 * 渲染交给 @zumer/snapdom（MIT、无运行时依赖）：它克隆子树、内联样式/字体/图片，再走
 * SVG foreignObject 出图，明确支持 open shadow DOM、伪元素与 CSS 变量 —— 正好是面板的结构
 * （Vuetify + 影子根 + 主题变量）。这里只做库不管的三件事：
 * 1. 找目标：面板挂在 `document.documentElement` 下的自定义元素里，影子根里的 `.htl-shell` 才是可见面板；
 * 2. 滚动位置：scrollTop 不在 DOM 里，先用 transform 把滚动容器的子元素整体上移，抓完立刻复原；
 * 3. 去掉广告：底栏广告（打赏胶囊 + 悬停展开的图）不进截图，空出来的位置让正文补满；
 * 4. 产出与命名：默认存 SVG（矢量，随便放大都清晰）；只有 SVG 出不来时才回落高清 PNG。
 *
 * 为什么不用 getDisplayMedia：那条路要用户点「共享当前标签页」，每刷新一次页面就要再授权一次，
 * 而且只能截到屏幕可见范围。
 */

const SNAPDOM = '/__htl/vendor/@zumer/snapdom/dist/snapdom.mjs'
/** PNG 是兜底格式：至少 2 倍，最多 3 倍，整体像素量受这个预算封顶。 */
const PNG_MIN_SCALE = 2
const PNG_MAX_SCALE = 3
const PNG_PIXEL_BUDGET = 40e6

/* ---------- 目标识别 ---------- */

/** 已打开的脚本面板优先，其次调试面板自身；都没有就返回 null。 */
export function findTarget(doc = document) {
  const hosts = [...doc.documentElement.children].filter((node) => node.shadowRoot)
  let script = null
  for (const host of hosts) {
    const shell = host.shadowRoot.querySelector('.htl-shell')
    if (!shell || !isOpen(host) || !isSized(shell)) continue
    script = { host, element: shell, label: titleOf(shell) || host.localName }
  }
  if (script) return script
  for (const host of hosts) {
    const panel = host.shadowRoot.querySelector('.panel')
    if (!panel || panel.hidden || !isSized(panel)) continue
    return { host, element: panel, label: titleOf(panel) || host.localName }
  }
  return null
}

function isOpen(host) {
  if (host.hasAttribute('data-open')) return true
  try {
    return host.matches(':popover-open')
  } catch {
    return false
  }
}

function isSized(element) {
  const box = element.getBoundingClientRect()
  return box.width >= 1 && box.height >= 1
}

function titleOf(element) {
  const node = element.querySelector('.v-toolbar-title, .head .name')
  const text = node && node.textContent ? node.textContent.replace(/\s+/g, ' ').trim() : ''
  return text.slice(0, 40)
}

/* ---------- 底栏广告 ---------- */

/**
 * 截图专用插件：底栏广告区整块不出现在图里。
 * 只删 `.htl-ad` 会留下空 footer 和 `.v-main` 的底部留白，所以顺带把空 footer 与留白一起收掉，
 * 让正文补满到面板底边。面板没有广告位时什么都不做。
 */
const withoutAd = {
  name: 'htl-without-ad',
  afterClone(context) {
    const clone = context.clone
    if (!clone || !clone.querySelector) return
    const ad = clone.querySelector('.htl-ad')
    if (!ad) return
    const footer = ad.closest('.v-footer')
    ad.remove()
    if (footer && !footer.firstElementChild) footer.remove()
    const main = clone.querySelector('.v-main')
    if (main) main.style.paddingBottom = '0px'
  },
}

/* ---------- 截图 ---------- */

export async function capture(options = {}) {
  const target = options.target || findTarget()
  if (!target) throw new Error('当前没有已打开的面板：先打开脚本面板，或展开调试面板')
  const { element, label } = target
  if (!isSized(element)) throw new Error('面板区域是 0×0，等打开动画播完再截')

  const { snapdom } = await import(SNAPDOM)
  const restore = bakeScroll(element)
  let pending
  try {
    // snapdom 在同步段内完成克隆，所以这里能立刻复原滚动位移，屏幕上不会闪一下
    pending = snapdom(element, {
      scale: 1,
      dpr: 1,
      // 根节点的阴影/描边一律不要：截图必须正好等于面板矩形，不能带一圈外扩
      outerShadows: false,
      reconcile: true,
      // 跨域图（没有 CORS 头）读不进来只能画灰块；harness 代理任意主机，换成同源地址就能内联
      fallbackURL: ({ src }) => proxied(src),
      plugins: [withoutAd],
    })
  } finally {
    restore()
  }
  const shot = await pending
  const warnings = (shot.warnings || []).map((item) => item.code + '：' + item.message)
  const size = element.getBoundingClientRect()

  if (options.format !== 'png') {
    try {
      return {
        blob: await shot.toBlob({ format: 'svg' }),
        format: 'svg',
        name: fileName(label, 'svg'),
        width: Math.round(size.width),
        height: Math.round(size.height),
        warnings,
        target,
      }
    } catch (error) {
      // 矢量出不来就照实退回位图，并把这个原因带给调用方
      warnings.push('SVG 导出失败，改存 PNG：' + String((error && error.message) || error))
    }
  }

  const scale = pngScale(size)
  const canvas = await shot.toCanvas({ scale, dpr: 1 })
  return {
    blob: await toPng(canvas),
    format: 'png',
    name: fileName(label, 'png'),
    width: canvas.width,
    height: canvas.height,
    scale,
    warnings,
    target,
  }
}

/** PNG 兜底时的倍率：面板越高倍率越低，别把整张图撑到二三十兆像素。 */
function pngScale(size) {
  const ceiling = Math.sqrt(PNG_PIXEL_BUDGET / Math.max(1, size.width * size.height))
  return Math.max(1, Math.min(PNG_MAX_SCALE, Math.floor(ceiling)))
}

/** 把跨域图片改写成 harness 的同源代理地址（`/https/host/path`），同源图原样返回。 */
export function proxied(src, origin = location.origin) {
  try {
    const url = new URL(src, origin + '/')
    if (url.origin === origin) return src
    return origin + '/' + url.protocol.slice(0, -1) + '/' + url.host + url.pathname + url.search
  } catch {
    return src
  }
}

export async function captureAndSave(options = {}) {
  const result = await capture(options)
  download(result.blob, result.name)
  return result
}

function toPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('canvas 导出 PNG 失败'))
    }, 'image/png')
  })
}

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  link.style.display = 'none'
  // Chrome 允许脱离文档的 <a> 触发下载，但进文档更稳
  document.documentElement.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/* ---------- 滚动位置 ---------- */

/**
 * scrollTop 不体现在 DOM 与属性里，直接克隆会永远截到「顶部」。
 * 把每个滚动容器的直接子元素整体上移，视觉上等于已滚动；吸顶元素被父级一起带走，再补回祖先滚动的总位移。
 * 返回复原函数，调用方必须在克隆完成后立刻执行。
 */
function bakeScroll(element) {
  const touched = []
  const shift = (node, x, y) => {
    if (!x && !y) return
    touched.push([node, node.style.transform])
    node.style.transform = (node.style.transform ? node.style.transform + ' ' : '') +
      'translate(' + round(x) + 'px,' + round(y) + 'px)'
  }
  const walk = (node, scrolled) => {
    for (const child of childrenOf(node)) {
      const style = getComputedStyle(child)
      if (style.position === 'sticky') shift(child, scrolled.x, scrolled.y)
      const own = { x: child.scrollLeft, y: child.scrollTop }
      const scrolls = (own.x || own.y) && (style.overflowX !== 'visible' || style.overflowY !== 'visible')
      if (!scrolls) {
        walk(child, scrolled)
        continue
      }
      for (const grand of childrenOf(child)) shift(grand, -own.x, -own.y)
      walk(child, { x: scrolled.x + own.x, y: scrolled.y + own.y })
    }
  }
  walk(element, { x: 0, y: 0 })
  return () => {
    for (const [node, previous] of touched) node.style.transform = previous
  }
}

/** 有影子根就只看影子根（光 DOM 子节点在真实渲染里不存在）。 */
function childrenOf(node) {
  return (node.shadowRoot || node).children
}

/* ---------- 文件名 ---------- */

/** <面板标题>-20261201-204500.svg */
export function fileName(label, extension = 'png', date = new Date()) {
  return sanitizeName(label) + '-' + stamp(date) + '.' + extension
}

export function sanitizeName(label) {
  const text = String(label || '')
    .replace(/[\s\\/:*?"<>|]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return text.slice(0, 60) || 'panel'
}

export function stamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  return (
    String(date.getFullYear()) +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    '-' +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  )
}

function round(value) {
  return Math.round(value * 100) / 100
}
