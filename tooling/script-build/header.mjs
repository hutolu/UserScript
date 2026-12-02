/**
 * build/header - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 */

const DIRECTIVE_ALIAS = {
  noFrames: 'noframes',
  runAt: 'run-at',
  injectInto: 'inject-into',
  resources: 'resource',
}

function directiveOf(key) {
  return DIRECTIVE_ALIAS[key] || key
}

function metaPairs(key, value, push) {
  const directive = directiveOf(key)
  if (value === false) return
  if (value === null || value === undefined || value === true) {
    push(directive, null)
    return
  }
  if (typeof value === 'string' || typeof value === 'number') {
    push(directive, String(value))
    return
  }
  if (Array.isArray(value)) {
    if (!value.length) throw new Error('meta.' + key + ' 是空数组')
    value.forEach((item) => {
      if (item && typeof item === 'object') {
        const names = Object.keys(item)
        if (names.length !== 1) throw new Error('meta.' + key + ' 的条目应只有一个键（名称）')
        push(directive, names[0] + ' ' + item[names[0]])
        return
      }
      push(directive, String(item))
    })
    return
  }
  if (typeof value === 'object') {
    if (!value.en) throw new Error('meta.' + key + ' 是本地化对象但缺少 en')
    push(directive, String(value.en))
    Object.keys(value).forEach((locale) => {
      if (locale !== 'en') push(directive + ':' + locale, String(value[locale]))
    })
    return
  }
  throw new Error('meta.' + key + ' 无法渲染成指令')
}

/** 只服务于文档/构建的字段：留在 data.js 里供 README 取用，但不写进 UserScript 头部。 */
const DOC_ONLY_KEYS = new Set(['greasyforkURL'])

export function renderHeader(pkg, version, url, buildTime) {
  const meta = pkg.meta
  const pairs = []
  Object.keys(meta).forEach((key) => {
    if (DOC_ONLY_KEYS.has(key)) return
    metaPairs(key, meta[key], (directive, value) => pairs.push([directive, value]))
    if (key === 'name') {
      pairs.push(['version', version])
      pairs.push(['buildTime', buildTime || ''])
    }
  })
  pairs.push(['downloadURL', url])
  pairs.push(['updateURL', url])

  const lines = ['// ==UserScript==']
  pairs.forEach(([name, value]) => {
    const head = '// @' + name
    if (value === null) {
      lines.push(head)
      return
    }
    lines.push((head.length < 16 ? head.padEnd(17) : head + '  ') + value)
  })
  lines.push('// ==/UserScript==')
  return lines.join('\n')
}

export function renderCopyright(pkg, version, date, repo) {
  const author = pkg.meta.author || 'hutolu'
  const email = pkg.meta.authorEmail || ''
  return [
    '/**',
    ' * ' + (pkg.slug || 'userscript') + ' v' + version + ' - ' + date.replace(/-/g, '/') + ' (https://hutianliang.cn)',
    ' * Copyright (C) 2026 ' + author + (email ? ' <' + email + '>' : ''),
    ' * AGPL-3.0 License — 详见仓库 LICENSE',
    ' * 仓库：' + repo.repo,
    ' */',
  ].join('\n')
}
