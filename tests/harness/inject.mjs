/**
 * inject - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 页面注入与模式状态的纯函数：serve.mjs 导入即启动服务，不能直接单测，
 * 这里保持零副作用，浏览器页面的载荷形状也只在这一处定义。
 *
 * 两种模式（同一脚本的两种注入方式）：
 * - source（实时）：没有任何产物，页面动态 import Vite 编译的源码，头部去掉 @require / @resource；
 * - packaged（验证）：读 dist/<Name>/release.user.js，像脚本管理器一样按头部逐条加载依赖。
 */
import { HARNESS_PREFIX, matchSites, publicSite } from './sites.mjs'
import { jsonScript } from './fixtures.mjs'

export const MODES = ['source', 'packaged']

export function isValidMode(mode) {
  return MODES.includes(mode)
}

/** 注入方式全局一份，进程内保存；默认实时，重启即复位。 */
export function createModeStore(initial = 'source') {
  let mode = isValidMode(initial) ? initial : 'source'
  return {
    get() {
      return mode
    },
    set(next) {
      if (!isValidMode(next)) throw new Error('未知模式 ' + next + '，可用：' + MODES.join('/'))
      mode = next
    },
    snapshot() {
      return { mode }
    },
  }
}

/** 实时模式：头部不应声明任何静态依赖。 */
export function sourceMeta(metaStr) {
  return String(metaStr || '')
    .split('\n')
    .filter((line) => !/^\/\/\s*@(require|resource)\s/.test(line))
    .join('\n')
}

/** 验证模式：把核心包引用指向本地服务端，其余指令（含 @updateURL）原样保留。 */
export function localizeMeta(metaStr, assets) {
  const text = String(metaStr || '')
  const origin = assets && assets.origin
  const core = assets && assets.core
  if (!text || !origin || !core) return text
  return text
    .split('\n')
    .map((line) => {
      // js 与 css 各自独立判断：只缺一份时不能把另一份的本地化也一起放弃
      if (core.js && /^\/\/\s*@require\s+\S+$/.test(line)) {
        return line.replace(/^(\/\/\s*@require\s+)\S+$/, (_, head) => head + origin + core.js)
      }
      if (core.css && /^\/\/\s*@resource\s+htl-css\s+\S+$/.test(line)) {
        return line.replace(/^(\/\/\s*@resource\s+htl-css\s+)\S+$/, (_, head) => head + origin + core.css)
      }
      return line
    })
    .join('\n')
}

export function scriptEntry(site, mode, assets) {
  const base = publicSite(site)
  if (mode === 'source') {
    return { ...base, mode, metaStr: sourceMeta(base.metaStr), releaseMetaStr: '' }
  }
  return {
    ...base,
    mode,
    metaStr: localizeMeta(base.metaStr, assets),
    releaseMetaStr: localizeMeta(base.releaseMetaStr, assets),
  }
}

/** 当前路由（完整 URL）匹配的全部脚本；夹具 owner 若不在命中列表里，补到首位。 */
export function scriptsForUrl(sites, target, owner = null) {
  const list = matchSites(sites, target)
  if (owner && !list.some((site) => site.id === owner.id)) list.unshift(owner)
  return list
}

function injectHead(html, content) {
  if (/<head([^>]*)>/i.test(html)) return html.replace(/<head([^>]*)>/i, '<head$1>' + content)
  // 没有 <head> 时不能把内容插到 doctype 之前，否则文档退回怪异模式
  const doctype = /^\s*<!doctype\s[^>]*>\s*/i.exec(html)
  if (doctype) return html.slice(0, doctype[0].length) + content + html.slice(doctype[0].length)
  return content + html
}

export function harnessInjection(options) {
  const { fakeUrl, runtime, fixtureRuntime, guard, plugin, version } = options
  const suffix = version ? '?v=' + version : ''
  const head = ['<script>', 'window.__HTL_FAKE_URL__=' + jsonScript(fakeUrl) + ';']
  head.push('window.__HTL_RUNTIME__=' + jsonScript(runtime) + ';')
  if (fixtureRuntime) head.push('window.__HTL_FIXTURE__=' + jsonScript(fixtureRuntime) + ';')
  head.push('</script>')
  if (guard) head.push('<script>(' + guard.toString() + ')();</script>')
  if (plugin && plugin.clientScript) head.push('<script>(' + plugin.clientScript.toString() + ')();</script>')
  const tail =
    '<script src="' + HARNESS_PREFIX + 'gm-mocks.js' + suffix + '"></script>' +
    '<script src="' + HARNESS_PREFIX + 'loader.js' + suffix + '"></script>'
  return { head: head.join(''), tail }
}

/** 代理页与夹具页共用同一套注入：head 内联载荷 + body 末尾的 gm-mocks/loader。 */
export function injectHarness(html, options) {
  const { head, tail } = harnessInjection(options)
  let output = injectHead(html, head)
  if (tail) output = /<\/body>/i.test(output) ? output.replace(/<\/body>/i, tail + '</body>') : output + tail
  return output
}
