/**
 * health - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 冒烟自检：不开浏览器也能确认站点发现、夹具合法性、产物与运行时路径。
 * 纯函数，`--check` 直接调用；`/__htl/health` 返回同一份 JSON。
 */
import fs from 'node:fs'
import path from 'node:path'
import { distRoot } from '../../tooling/lib/env.mjs'

const REPO_PREFIX = '/__htl/repo/'
const DIST_PREFIX = '/__htl/dist/'
const DIST_ROOT = distRoot()

function localFile(root, url) {
  const raw = String(url || '')
  if (raw.startsWith(DIST_PREFIX)) {
    try {
      return path.join(DIST_ROOT, decodeURIComponent(raw.slice(DIST_PREFIX.length)))
    } catch {
      return path.join(DIST_ROOT, raw.slice(DIST_PREFIX.length))
    }
  }
  if (!raw.startsWith(REPO_PREFIX)) return ''
  try {
    return path.join(root, decodeURIComponent(raw.slice(REPO_PREFIX.length)))
  } catch {
    // 非法百分号编码按原样处理，别让健康检查接口直接 500
    return path.join(root, raw.slice(REPO_PREFIX.length))
  }
}

function fileInfo(root, url) {
  const file = localFile(root, url)
  if (!file) return { path: url, exists: false, bytes: 0, version: '' }
  try {
    const stat = fs.statSync(file)
    if (!stat.isFile()) return { path: url, exists: false, bytes: 0, version: '' }
    const head = fs.readFileSync(file, 'utf8').slice(0, 4096)
    return {
      path: url,
      exists: true,
      bytes: stat.size,
      version: (/^\/\/\s*@version\s+(\S+)/m.exec(head) || [])[1] || '',
    }
  } catch {
    return { path: url, exists: false, bytes: 0, version: '' }
  }
}

function asList(value) {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

export function buildHealth(options) {
  const { sites, plugins = [], runtime, root, strictSites = [] } = options
  const reports = sites.map((site) => {
    const checks = []
    const check = (name, ok, level, detail) => checks.push({ name, ok, level, detail: detail || '' })
    const strict = strictSites.includes(site.id)

    check(
      'fixture',
      !site.fixtureError,
      'error',
      site.fixtureError
        ? site.fixtureError
        : site.hasFixture
          ? (site.fixture.pages.length + ' 个页面 / ' + site.fixture.network.length + ' 条网络规则')
          : '未提供 fixture.mjs（可选，纯站点脚本可省略）',
    )

    const icon = site.icon ? fileInfo(root, site.icon) : null
    check(
      'icon',
      !!icon && icon.exists,
      'warn',
      icon ? (icon.exists ? 'ok ' + icon.path : 'missing ' + icon.path) : '缺少 scripts 下的 icon.svg（回退首字）',
    )

    const dev = asList(site.dev).map((url) => fileInfo(root, url))
    const release = fileInfo(root, site.release)
    check(
      'dev 产物',
      dev.some((item) => item.exists),
      strict ? 'error' : 'warn',
      dev.map((item) => (item.exists ? 'ok ' + item.path : 'missing ' + item.path)).join(' | '),
    )
    check(
      'release 产物',
      release.exists,
      strict ? 'error' : 'warn',
      release.exists ? 'ok ' + release.path : 'missing ' + release.path,
    )

    const commonJs = (runtime.common.js || []).map((url) => fileInfo(root, url))
    const commonCss = (runtime.common.css || []).map((url) => fileInfo(root, url))
    check('公共包 js', commonJs.some((item) => item.exists), 'error', commonJs.map((item) => (item.exists ? 'ok ' + item.path : 'missing ' + item.path)).join(' | '))
    check('公共包 css', commonCss.some((item) => item.exists), 'error', commonCss.map((item) => (item.exists ? 'ok ' + item.path : 'missing ' + item.path)).join(' | '))

    const sitePlugins = plugins.filter((plugin) => plugin.site === site.id)
    for (const plugin of sitePlugins) {
      const hostOk = site.primaryHost ? plugin.matches(site.primaryHost) : false
      check(
        '插件 ' + plugin.id,
        hostOk,
        'error',
        hostOk ? '命中 ' + site.primaryHost : '未命中主域 ' + (site.primaryHost || '(无)'),
      )
    }

    return {
      id: site.id,
      name: site.name,
      hasFixture: site.hasFixture,
      fixtureError: site.fixtureError || '',
      version: site.version,
      releaseVersion: site.releaseVersion,
      entry: site.entry,
      primaryHost: site.primaryHost,
      artifacts: { dev, release },
      checks,
    }
  })

  const pluginReports = plugins.map((plugin) => {
    const siteExists = sites.some((site) => site.id === plugin.site)
    const neutralOk = !plugin.matches('example.com') && !plugin.matches('localhost')
    return { id: plugin.id, site: plugin.site, siteExists, neutralOk }
  })

  const failed = reports.some((report) => report.checks.some((item) => !item.ok && item.level === 'error'))
  const pluginFailed = pluginReports.some((plugin) => !plugin.siteExists || !plugin.neutralOk)

  return {
    ok: !failed && !pluginFailed,
    schema: 1,
    generatedAt: new Date().toISOString(),
    common: runtime.common,
    sites: reports,
    plugins: pluginReports,
  }
}

export function formatHealth(health) {
  const lines = []
  for (const site of health.sites) {
    lines.push(site.id + '  v' + site.version + (site.hasFixture ? '  fixture' : ''))
    for (const item of site.checks) {
      const mark = item.ok ? 'ok  ' : item.level === 'error' ? 'fail' : 'warn'
      lines.push('  ' + mark + ' ' + item.name + (item.detail ? '  ' + item.detail : ''))
    }
  }
  for (const plugin of health.plugins) {
    lines.push('plugin ' + plugin.id + ' → ' + plugin.site + (plugin.siteExists ? '' : '  [fail] 脚本不存在') + (plugin.neutralOk ? '' : '  [fail] 过度匹配'))
  }
  return lines.join('\n')
}
