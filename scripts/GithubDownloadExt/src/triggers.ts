import { mdiDownload } from '@mdi/js'
import { openPanel } from '@hutolu/core'
import { openTarget, refreshFromLocation } from './state'

const ENTRY = 'data-htl-entry'
const PAGE_MARK = 'data-htl-page-entry'
const TARGET_ATTR = 'data-htl-target'
/** 页面入口（当前页）标记：目标永远是点击那一刻的地址，不用创建时缓存的链接。 */
const PAGE_ATTR = 'data-htl-page'
const TIP_ATTR = 'data-htl-tip'
const TIP_STYLE_ID = 'htl-entry-tip-styles'
const TIP_CSS =
  '[' + ENTRY + ']{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;' +
  'margin-left:4px;padding:0;border:0;border-radius:5px;' +
  'background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;vertical-align:-5px;cursor:pointer}' +
  '[' + ENTRY + ']:hover,[' + ENTRY + ']:focus-visible{background:color-mix(in srgb,currentColor 16%,transparent)}' +
  '[' + TIP_ATTR + ']{position:relative}' +
  '[' + TIP_ATTR + ']::after{content:attr(' + TIP_ATTR + ');position:absolute;left:50%;' +
  'bottom:calc(100% + 6px);transform:translate(-50%,2px);padding:5px 8px;border-radius:5px;' +
  'background:color-mix(in srgb,currentColor 10%,transparent);color:inherit;' +
  'border:1px solid color-mix(in srgb,currentColor 18%,transparent);backdrop-filter:blur(6px);' +
  'font:500 11px/1.4 system-ui,-apple-system,sans-serif;' +
  'white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .12s,transform .12s;' +
  'z-index:2147483000}' +
  '[' + TIP_ATTR + ']:hover::after,[' + TIP_ATTR + ']:focus-visible::after{' +
  'opacity:1;transform:translate(-50%,0)}'
const DOWNLOAD_SVG =
  '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">' +
  '<path d="' + mdiDownload + '"/></svg>'

type PageKind = 'repo' | 'dir' | 'file' | ''
type IconSide = 'leading' | 'trailing'

function setTarget(el: HTMLElement, href: string, page = false) {
  el.setAttribute(TARGET_ATTR, href)
  if (page) el.setAttribute(PAGE_ATTR, '')
}

/**
 * 页面入口（Code/更多菜单、路径导航按钮）绑定「当前地址」：
 * GitHub 换页时常常复用同一块 DOM，注入节点被留下时缓存的目标会停在上一页（如把
 * `.github/Images` 认成上一次浏览的 `.config`）。每次扫描重写一遍，点击时也按当时地址取。
 */
function markPageEntry(entry: HTMLElement) {
  const nodes = [entry, ...entry.querySelectorAll<HTMLElement>('a, button')]
  for (const node of nodes) setTarget(node, location.href, true)
}

function assetButton(href: string): HTMLButtonElement {
  const el = document.createElement('button')
  el.type = 'button'
  el.setAttribute(ENTRY, '')
  el.setAttribute('data-htl-for', href)
  setTarget(el, href)
  el.setAttribute(TIP_ATTR, '加速下载')
  el.setAttribute('aria-label', '加速下载')
  el.innerHTML = DOWNLOAD_SVG
  return el
}

function ensureTipStyles() {
  if (document.getElementById(TIP_STYLE_ID)) return
  const style = document.createElement('style')
  style.id = TIP_STYLE_ID
  style.textContent = TIP_CSS
  document.head.append(style)
}

function open(href: string) {
  const url = new URL(href, location.href)
  const seg = url.pathname.split('/').filter(Boolean)
  if (seg.length < 2) return
  const type = seg[2] || ''
  const repoRoot = 'https://github.com/' + seg[0] + '/' + seg[1]
  if (!type) openTarget(repoRoot)
  else if (type === 'releases' && seg[3] !== 'download') openTarget(repoRoot)
  else if (['issues', 'pulls', 'actions', 'discussions', 'wiki', 'settings'].includes(type)) openTarget(repoRoot)
  else openTarget(href)
  openPanel()
}

function pageKind(): PageKind {
  const seg = new URL(location.href).pathname.split('/').filter(Boolean)
  if (seg.length === 2) return 'repo'
  if (seg[2] === 'tree') return seg.length <= 4 ? 'repo' : 'dir'
  if (seg[2] === 'blob') return 'file'
  return ''
}

function isVisible(el: Element | null): boolean {
  if (!el || !el.isConnected) return false
  if (el.getAttribute('aria-hidden') === 'true') return false
  const style = getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden') return false
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

function sanitizeClone(root: HTMLElement, keepTrailing: boolean) {
  root.querySelectorAll('[' + ENTRY + ']').forEach((node) => node.remove())
  ;[root, ...root.querySelectorAll('*')].forEach((node) => {
    node.removeAttribute('id')
    node.removeAttribute('aria-labelledby')
    node.removeAttribute('aria-describedby')
    node.removeAttribute('aria-controls')
    node.removeAttribute('aria-expanded')
    node.removeAttribute('data-testid')
    node.removeAttribute('data-target')
    node.removeAttribute('data-turbo-frame')
    node.removeAttribute('popover')
    node.removeAttribute('title')
  })
  root
    .querySelectorAll('[data-testid="keybinding-hint"]')
    .forEach((node) => node.remove())
  if (!keepTrailing) {
    root
      .querySelectorAll('[data-component="ActionList.TrailingVisual"]')
      .forEach((node) => node.remove())
  }
}

function setMenuLabel(clone: HTMLElement, label: string) {
  const labelEl = clone.querySelector<HTMLElement>('[data-component="ActionList.Item.Label"]')
  if (labelEl) labelEl.textContent = label
}

function addMenuIcon(clone: HTMLElement, side: IconSide) {
  const content = clone.querySelector<HTMLElement>('[class*="ActionListContent"]')
  const sub = content?.querySelector<HTMLElement>('[data-component="ActionList.Item--DividerContainer"]')
  const selector =
    side === 'trailing'
      ? '[data-component="ActionList.TrailingVisual"]'
      : '[data-component="ActionList.LeadingVisual"]'
  let visual = clone.querySelector<HTMLElement>(selector)
  if (!visual) {
    visual = document.createElement('span')
    visual.className =
      side === 'trailing'
        ? 'prc-ActionList-TrailingVisual-jwT9C prc-ActionList-VisualWrap-bdCsS'
        : 'prc-ActionList-LeadingVisual-NBr28 prc-ActionList-VisualWrap-bdCsS'
    visual.setAttribute(
      'data-component',
      side === 'trailing' ? 'ActionList.TrailingVisual' : 'ActionList.LeadingVisual',
    )
    if (side === 'trailing') (sub || content || clone).append(visual)
    else if (content && sub) content.insertBefore(visual, sub)
    else (content || clone).prepend(visual)
  }
  visual.innerHTML = DOWNLOAD_SVG
}

function actionOf(clone: HTMLElement): HTMLElement {
  return clone.querySelector<HTMLElement>('a, button') || clone
}

function makeMenuTrigger(
  source: HTMLElement,
  label: string,
  marker: string,
  target: string,
  side: IconSide,
) {
  const clone = source.cloneNode(true) as HTMLElement
  sanitizeClone(clone, side === 'trailing')
  clone.setAttribute(PAGE_MARK, marker)
  setMenuLabel(clone, label)
  addMenuIcon(clone, side)
  clone.setAttribute('role', 'menuitem')
  clone.setAttribute('tabindex', '0')
  const action = actionOf(clone)
  if (action instanceof HTMLAnchorElement) action.setAttribute('href', '#')
  action.setAttribute('aria-label', label)
  setTarget(action, target, true)
  return clone
}

function findOpenMenu(match: (menu: Element) => boolean): Element | null {
  return (
    [...document.querySelectorAll('[data-component="ActionList"], [role="menu"]')].find(
      (menu) => isVisible(menu) && match(menu),
    ) || null
  )
}

function findActionItem(menu: Element, match: (label: string) => boolean): HTMLElement | null {
  const items = [
    ...menu.querySelectorAll<HTMLElement>(
      'li[data-component="ActionList.Item"], [role="menuitem"], li',
    ),
  ]
  for (const item of items) {
    if (item.closest('[' + PAGE_MARK + ']')) continue
    const labelEl = item.querySelector<HTMLElement>('[data-component="ActionList.Item.Label"]')
    const label = (labelEl?.textContent || item.textContent || '').trim().replace(/\s+/g, ' ')
    if (match(label)) {
      return (
        item.closest<HTMLElement>('li[data-component="ActionList.Item"]') ||
        item.closest<HTMLElement>('[role="menuitem"]') ||
        item
      )
    }
  }
  return null
}

function upsertEntry(
  marker: string,
  factory: () => HTMLElement,
  parent: Element | null,
  mode: 'after' | 'prepend',
  anchor?: Element | null,
  sync?: (entry: HTMLElement) => void,
): HTMLElement | null {
  if (!parent) return null
  const nodes = [...document.querySelectorAll<HTMLElement>('[' + PAGE_MARK + '="' + marker + '"]')]
  const entry = nodes.shift() || factory()
  nodes.forEach((node) => node.remove())
  if (mode === 'prepend') {
    if (parent.firstElementChild !== entry) parent.prepend(entry)
  } else if (anchor) {
    if (anchor.nextElementSibling !== entry) anchor.after(entry)
  } else if (!entry.isConnected) {
    parent.append(entry)
  }
  // 复用的节点必须重新同步目标：换页后它的 data-htl-target 还停在上一页的地址。
  sync?.(entry)
  return entry
}

function decorateCodeMenu() {
  const menu = findOpenMenu((el) => /Download ZIP/i.test(el.textContent || ''))
  if (!menu) return
  const source = findActionItem(menu, (label) => /^Download ZIP$/i.test(label))
  if (!source) return
  upsertEntry(
    'code',
    () => makeMenuTrigger(source, '加速下载', 'code', location.href, 'leading'),
    source.parentElement,
    'after',
    source,
    markPageEntry,
  )
}

function decorateMoreMenu() {
  const menu = findOpenMenu(
    (el) =>
      /Go to file/.test(el.textContent || '') &&
      /Branches/.test(el.textContent || '') &&
      /Tags/.test(el.textContent || ''),
  )
  if (!menu) return
  const source =
    findActionItem(menu, (label) => /^Go to file$/i.test(label)) ||
    findActionItem(menu, (label) => /^Branches$/i.test(label))
  if (!source) return
  upsertEntry(
    'more',
    () => makeMenuTrigger(source, '加速下载', 'more', location.href, 'leading'),
    source.parentElement,
    'after',
    source,
    markPageEntry,
  )
}

/** 目录/文件页唯一入口：代码视图头部路径导航里，Copy path 图标按钮后补一个下载图标按钮。 */
function decoratePathNav() {
  const breadcrumbs = document.querySelector('[data-testid="breadcrumbs"]')
  if (!breadcrumbs) return
  const container = breadcrumbs.parentElement
  if (!container) return
  const filename = container.querySelector<HTMLElement>('[data-testid="breadcrumbs-filename"]')
  const copy = [...container.querySelectorAll<HTMLButtonElement>('button[data-component="IconButton"]')].find(
    (b) => b.querySelector('.octicon-copy'),
  )
  const anchor: Element | null = copy || filename || null
  upsertEntry('path-nav', () => makePathNavButton(copy ?? null), container, 'after', anchor, markPageEntry)
}

function makePathNavButton(copy: HTMLButtonElement | null): HTMLElement {
  if (copy) {
    const clone = copy.cloneNode(true) as HTMLElement
    sanitizeClone(clone, true)
    clone.setAttribute(PAGE_MARK, 'path-nav')
    clone.setAttribute('aria-label', '加速下载')
    clone.setAttribute(TIP_ATTR, '加速下载')
    clone.innerHTML = DOWNLOAD_SVG
    setTarget(clone, location.href, true)
    return clone
  }
  // 兜底：找不到 Copy path 按钮时按既有注入样式造一个图标按钮
  const el = document.createElement('button')
  el.type = 'button'
  el.setAttribute(PAGE_MARK, 'path-nav')
  el.setAttribute(ENTRY, '')
  el.style.cssText =
    'display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;' +
    'margin-left:4px;padding:0;border:0;border-radius:6px;' +
    'background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;cursor:pointer'
  el.setAttribute('aria-label', '加速下载')
  el.setAttribute(TIP_ATTR, '加速下载')
  el.innerHTML = DOWNLOAD_SVG
  setTarget(el, location.href, true)
  return el
}

function prunePageEntries(kind: PageKind) {
  const allowed =
    kind === 'repo' ? ['code', 'more'] : kind === 'dir' || kind === 'file' ? ['path-nav'] : []
  document.querySelectorAll('[' + PAGE_MARK + ']').forEach((node) => {
    const marker = node.getAttribute(PAGE_MARK)
    if (!marker || !allowed.includes(marker)) node.remove()
  })
}

function scanAssets() {
  document.querySelectorAll<HTMLElement>('[' + ENTRY + ']').forEach((node) => {
    if (node.closest('[role="menu"], [data-component="ActionList"], .htl-menu')) node.remove()
  })
  document
    .querySelectorAll<HTMLAnchorElement>('a[href*="/releases/download/"], a[href*="/archive/refs/"]')
    .forEach((link) => {
      const href = link.getAttribute('href')
      if (!href || link.closest('[' + PAGE_MARK + ']')) return
      if (link.closest('[role="menu"], [data-component="ActionList"], .htl-menu')) return
      const existing = link.nextElementSibling
      if (existing?.hasAttribute(ENTRY)) {
        if (existing.getAttribute('data-htl-for') !== href) {
          existing.setAttribute('data-htl-for', href)
          setTarget(existing as HTMLElement, href)
        }
        return
      }
      link.insertAdjacentElement('afterend', assetButton(href))
    })
}

function scanPage() {
  const kind = pageKind()
  prunePageEntries(kind)
  if (kind === 'repo') {
    decorateCodeMenu()
    decorateMoreMenu()
  }
  if (kind === 'dir' || kind === 'file') decoratePathNav()
}

function scan() {
  ensureTipStyles()
  scanAssets()
  scanPage()
}

let timer = 0
let maxTimer = 0

function scheduleScan() {
  window.clearTimeout(timer)
  timer = window.setTimeout(scan, 120)
  if (!maxTimer) {
    maxTimer = window.setTimeout(() => {
      maxTimer = 0
      scan()
    }, 400)
  }
}

export function installTriggers(): () => void {
  ensureTipStyles()
  const observer = new MutationObserver(scheduleScan)
  observer.observe(document.documentElement, { childList: true, subtree: true })

  const onEntryClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return
    const entry = event.target instanceof Element ? event.target.closest('[' + TARGET_ATTR + ']') : null
    if (!entry) return
    // 页面入口按点击那一刻的地址解析，不信任创建时写下的链接（SPA 换页后节点可能被复用）。
    const href = entry.hasAttribute(PAGE_ATTR) ? location.href : entry.getAttribute(TARGET_ATTR)
    if (!href) return
    event.preventDefault()
    event.stopImmediatePropagation()
    open(href)
  }
  document.addEventListener('click', onEntryClick, true)

  const onMenuTrigger = (event: Event) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target || !target.closest('button[aria-haspopup], summary[aria-haspopup], [data-testid="tree-overflow-menu-anchor"]')) {
      return
    }
    for (let i = 1; i <= 4; i++) {
      window.setTimeout(scan, i * 60)
    }
  }
  document.addEventListener('pointerdown', onMenuTrigger, true)

  const routeChanged = () => {
    refreshFromLocation()
    scheduleScan()
  }

  const originalPush = history.pushState
  const originalReplace = history.replaceState
  history.pushState = function (...args) {
    const result = originalPush.apply(this, args)
    routeChanged()
    return result
  }
  history.replaceState = function (...args) {
    const result = originalReplace.apply(this, args)
    routeChanged()
    return result
  }

  const events = [
    'popstate',
    'hashchange',
    'turbo:load',
    'turbo:render',
    'turbo:frame-render',
    'turbo:morph',
    'pageshow',
    'htl:location',
  ]
  const handler = () => routeChanged()
  events.forEach((name) => window.addEventListener(name, handler))
  scheduleScan()

  return () => {
    observer.disconnect()
    document.removeEventListener('click', onEntryClick, true)
    document.removeEventListener('pointerdown', onMenuTrigger, true)
    events.forEach((name) => window.removeEventListener(name, handler))
    history.pushState = originalPush
    history.replaceState = originalReplace
    window.clearTimeout(timer)
    window.clearTimeout(maxTimer)
  }
}
