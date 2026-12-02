/**
 * plugins/github - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * GitHub 站点插件：include-fragment 展开、资产链接绝对化与 DOM 快照。
 * 插件只描述「站点」行为，不认识任何脚本；新增站点照此接口再加一个文件并登记到 index.mjs。
 *
 * ⚠️ clientScript 通过 Function#toString 注入页面，必须完全自包含：
 *    只能使用 DOM/URL 等浏览器 API，不得引用本文件外的常量或函数。
 */

const HOST = /^(www\.)?github\.com$/i

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

function escapeHtml(value) {
  return escapeAttr(value).replace(/>/g, '&gt;')
}

function fragmentSrc(attrs) {
  const match = /\bsrc\s*=\s*(["'])([\s\S]*?)\1/i.exec(attrs)
  return match ? match[2].replace(/&amp;/g, '&') : ''
}

function fallbackLink(url, label) {
  return (
    '<a data-htl-assets-fallback href="' +
    escapeAttr(url.href) +
    '" target="_blank" rel="noreferrer" style="display:inline-flex;align-items:center;' +
    'padding:8px 10px;border-radius:6px;background:rgba(31,35,40,.06);color:inherit;' +
    'font:600 12px/1.4 system-ui,sans-serif;text-decoration:none">' +
    label +
    '</a>'
  )
}

function markAssets(html, src) {
  const attr = ' data-htl-assets="' + escapeAttr(src) + '"'
  if (/^\s*<div\b/i.test(html)) return html.replace(/^\s*<div\b/i, (tag) => tag + attr)
  return '<div' + attr + '>' + html + '</div>'
}

async function expandFragments(html, pageUrl, fetchFragment, depth = 0, state = { budget: 24, seen: new Set() }) {
  if (depth > 3) return html
  const pattern = /<include-fragment\b([^>]*)>[\s\S]*?<\/include-fragment>/gi
  const matches = [...html.matchAll(pattern)]
  if (!matches.length) return html
  const entries = matches
    .map((match) => {
      const src = fragmentSrc(match[1])
      if (!src) return null
      let url
      try {
        url = new URL(src, pageUrl)
      } catch {
        return null
      }
      if (!HOST.test(url.hostname)) return null
      return {
        full: match[0],
        url,
        isAsset: /\/releases\/expanded_assets\//i.test(url.pathname),
      }
    })
    .filter(Boolean)
    .sort((left, right) => Number(right.isAsset) - Number(left.isAsset))

  const tokens = []
  for (const entry of entries) {
    if (!entry.isAsset) {
      if (state.budget <= 0) continue
      state.budget--
    }
    if (state.seen.has(entry.url.href)) continue
    state.seen.add(entry.url.href)
    let fragment = await fetchFragment(entry.url, pageUrl)
    if (fragment != null) {
      fragment = await expandFragments(fragment, entry.url, fetchFragment, depth + 1, state)
      if (entry.isAsset && !/releases\/download|\/archive\//i.test(fragment)) fragment = null
    }
    if (fragment == null) {
      fragment = fallbackLink(entry.url, entry.isAsset ? '在 GitHub 打开资产列表' : '在 GitHub 打开内容')
    } else if (entry.isAsset) {
      fragment = markAssets(fragment, entry.url.href)
    }
    const token = '\u0000HTL-FRAG-' + tokens.length + '\u0000'
    html = html.replace(entry.full, () => token)
    tokens.push([token, fragment])
  }
  for (const [token, fragment] of tokens) html = html.replace(token, () => fragment)
  return html.replace(pattern, (full, attrs) => {
    const src = fragmentSrc(attrs)
    if (!src) return ''
    try {
      return fallbackLink(new URL(src, pageUrl), '在 GitHub 打开内容')
    } catch {
      return ''
    }
  })
}

export default {
  id: 'github',
  /** 该插件服务的脚本 slug；只用于健康检查的一致性校验，不参与运行时分发。 */
  site: 'GithubDownloadExt',
  matches(hostname) {
    return HOST.test(String(hostname || ''))
  },
  expandDocument(html, context) {
    if (!context || typeof context.fetchFragment !== 'function') return html
    return expandFragments(html, context.pageUrl, context.fetchFragment)
  },
  clientScript: function clientScript() {
    const localPattern = /^\/(?:https?|wss?)\//i

    const toTarget = (value) => {
      const raw = String(value || '')
      const match = /^\/(https?|wss?)\/([^/]+)(\/.*)?$/.exec(raw)
      if (match) return match[1] + '://' + match[2] + (match[3] || '/')
      return raw
    }

    function absolutizeAssets() {
      document
        .querySelectorAll('a[href*="/releases/download/"], a[href*="/archive/refs/"]')
        .forEach((link) => {
          const raw = link.getAttribute('href')
          if (!raw) return
          if (localPattern.test(raw)) link.setAttribute('href', toTarget(raw))
        })
    }

    const assetSnapshots = new Map()
    // 恢复预算按资产页（src）各自计数：SPA 依次浏览多个 release 页时，
    // 全局计数会被前面的页耗尽，导致第 4 个页面之后资产框不再恢复
    const restoreCounts = new Map()
    let assetRaf = 0

    function restoreBudget(src) {
      return (restoreCounts.get(src) || 0) < 3
    }

    function countRestore(src) {
      restoreCounts.set(src, (restoreCounts.get(src) || 0) + 1)
    }

    /** 旧页面的快照已被恢复克隆顶替后及时清理，避免 SPA 长会话把 Map 撑大。 */
    function pruneSnapshots() {
      if (assetSnapshots.size <= 8) return
      const liveSrc = new Set(
        [...document.querySelectorAll('[data-htl-assets]')].map((el) => el.getAttribute('data-htl-assets')),
      )
      for (const [box, snapshot] of [...assetSnapshots]) {
        if (!box.isConnected && liveSrc.has(snapshot.src)) assetSnapshots.delete(box)
      }
    }

    function snapshotAssets() {
      pruneSnapshots()
      const boxes = [...document.querySelectorAll('[data-htl-assets]')]
      boxes.forEach((box) => {
        const links = box.querySelectorAll('a[href*="/releases/download/"], a[href*="/archive/refs/"]')
        if (links.length) {
          if (!assetSnapshots.has(box)) {
            assetSnapshots.set(box, {
              html: box.innerHTML,
              parent: box.parentElement,
              next: box.nextSibling,
              src: box.getAttribute('data-htl-assets') || '',
            })
          }
          box
            .querySelectorAll('.anim-rotate, [data-show-on-forbidden-error], include-fragment')
            .forEach((node) => node.remove())
          return
        }
        const snapshot = assetSnapshots.get(box)
        if (snapshot && restoreBudget(snapshot.src)) {
          countRestore(snapshot.src)
          box.innerHTML = snapshot.html
          absolutizeAssets()
        }
      })
      const missing = !boxes.length
      for (const [box, snapshot] of assetSnapshots) {
        if (!missing || !restoreBudget(snapshot.src)) continue
        if (box.isConnected || !snapshot.parent || !snapshot.parent.isConnected) continue
        const restored = document.createElement('div')
        restored.setAttribute('data-htl-assets', snapshot.src)
        restored.innerHTML = snapshot.html
        snapshot.parent.insertBefore(restored, snapshot.next && snapshot.next.isConnected ? snapshot.next : null)
        countRestore(snapshot.src)
        break
      }
    }

    function scheduleAssets() {
      if (assetRaf) return
      assetRaf = requestAnimationFrame(() => {
        assetRaf = 0
        snapshotAssets()
        absolutizeAssets()
      })
    }

    document.addEventListener('DOMContentLoaded', scheduleAssets)
    new MutationObserver(scheduleAssets).observe(document.documentElement, {
      childList: true,
      subtree: true,
    })
    setInterval(scheduleAssets, 500)
  },
}
