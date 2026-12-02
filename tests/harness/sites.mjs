/**
 * sites - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 扫描 scripts/<Name>/src/data.js 的 meta.match 自动发现测试站点；
 * 脚本专属测试数据来自同目录的 fixture.mjs（纯 JSON，见 fixtures.mjs 契约）。
 * 新增脚本不需要改这里：写了 match 就会出现，写了 fixture 就带上夹具。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadPackage } from '../../tooling/lib/data-loader.mjs'
import { defaultChannel, resolveChannel } from '../../tooling/lib/channels.mjs'
import { dirsConfig, distRoot } from '../../tooling/lib/env.mjs'
import { loadFixtureFile, validateFixture } from './fixtures.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SCRIPTS = path.join(ROOT, 'scripts')
const DIST_ROOT = distRoot()
const HARNESS = '/__htl/harness/'
const REPO = '/__htl/repo/'
const DIST = '/__htl/dist/'
/** 页面直接 import 的 npm 依赖（如截图库），只暴露 node_modules 下的指定文件。 */
const VENDOR = '/__htl/vendor/'

function kebab(name) {
  return String(name)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function globRegExp(glob) {
  return String(glob).split('*').map(escapeRegExp).join('.*')
}

/** meta.match → 完整 URL 匹配；scheme `*` 视为 http/https，path 只匹配 pathname。 */
export function urlMatcher(pattern) {
  const text = String(pattern || '').trim()
  const match = /^(https?|wss?|\*):\/\/([^/?#]+)(\/[^?#]*)?$/i.exec(text)
  if (!match) return null
  const scheme = match[1].toLowerCase()
  const host = match[2].toLowerCase()
  let hostRe
  if (host === '*') {
    hostRe = '[^/]+'
  } else if (host.startsWith('*.')) {
    hostRe = '(?:[a-z0-9-]+\\.)*' + escapeRegExp(host.slice(2))
  } else if (host.includes('*')) {
    hostRe = globRegExp(host)
  } else {
    hostRe = '(?:www\\.)?' + escapeRegExp(host.replace(/^www\./, ''))
  }
  const schemeRe = scheme === '*' ? 'https?' : escapeRegExp(scheme)
  return new RegExp('^' + schemeRe + '://' + hostRe + globRegExp(match[3] || '/*') + '$', 'i')
}

/** fixture.hosts 是裸主机名：任意协议、任意路径。 */
function hostMatcher(host) {
  return new RegExp(
    '^https?://(?:www\\.)?' + escapeRegExp(String(host).replace(/^www\./, '')) + '(/.*)?$',
    'i',
  )
}

function urlTarget(value) {
  if (value instanceof URL) return value
  const raw = String(value || '').trim()
  if (!raw) return null
  try {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) return new URL(raw)
    return new URL('https://' + raw + '/')
  } catch {
    return null
  }
}

function hostRules(matches) {
  const rules = []
  for (const pattern of matches || []) {
    const match = /^(?:\*|https?|wss?):\/\/([^/]+)/i.exec(String(pattern))
    if (!match) continue
    const host = match[1].toLowerCase().replace(/:\d+$/, '')
    if (host === '*') {
      rules.push({ wildcard: true })
    } else if (host.startsWith('*.')) {
      rules.push({ suffix: host.slice(2) })
    } else if (!host.includes('*')) {
      rules.push({ host })
    }
  }
  return rules
}

function readArtifact(slug, kind) {
  const channel = process.env.HTL_DIST_CHANNEL || dirsConfig().distChannel || defaultChannel()
  const file = path.join(distRoot(), channel, 'scripts', slug, kind + '.user.js')
  if (!fs.existsSync(file)) return { version: '', metaStr: '' }
  const text = fs.readFileSync(file, 'utf8')
  const end = text.indexOf('// ==/UserScript==')
  const metaStr = end >= 0 ? text.slice(0, end + '// ==/UserScript=='.length) : ''
  return {
    version: (/\/\/\s*@version\s+(\S+)/.exec(metaStr) || [])[1] || '',
    metaStr,
  }
}

function synthesizedMeta(slug, name, version) {
  let update = ''
  try {
    update = resolveChannel(defaultChannel(), slug).artifact('dev')
  } catch {
    /* .env.toml 缺渠道时退化为无 updateURL */
  }
  return [
    '// ==/UserScript==',
    '// @name ' + name,
    '// @version ' + version,
    update ? '// @updateURL ' + update : '',
    '// ==/UserScript==',
  ]
    .filter(Boolean)
    .join('\n')
}

function artifactUrls(values, prefix = REPO) {
  return values.map((value) => prefix + String(value).replace(/^\.?\//, '')).filter(Boolean)
}

function distArtifact(channel, slug, kind) {
  return DIST + channel + '/scripts/' + slug + '/' + kind + '.user.js'
}

async function loadFixture(slug) {
  const file = path.join(SCRIPTS, slug, 'fixture.mjs')
  if (!fs.existsSync(file)) return { fixture: null, error: '', warnings: [] }
  try {
    const raw = await loadFixtureFile(file)
    const { fixture, warnings } = validateFixture(raw, { label: slug + '/fixture.mjs' })
    return { fixture, error: '', warnings }
  } catch (error) {
    const message = String((error && error.message) || error).split(ROOT).join('')
    console.warn('[harness] 夹具无效 ' + slug + '：' + message)
    return { fixture: null, error: message, warnings: [] }
  }
}

let discoveryFailures = 0

export async function discoverSites() {
  const sites = []
  discoveryFailures = 0
  let names = []
  try {
    names = fs.readdirSync(SCRIPTS)
  } catch {
    return sites
  }

  for (const folder of names) {
    const data = path.join(SCRIPTS, folder, 'data.js')
    if (!fs.existsSync(data)) continue
    let pkg
    try {
      pkg = loadPackage(data, { channel: defaultChannel(), slug: folder })
    } catch (error) {
      discoveryFailures += 1
      console.warn('[harness] 跳过 ' + folder + '：' + error.message)
      continue
    }
    const { fixture, error: fixtureError } = await loadFixture(folder)
    const patterns = [].concat((pkg.meta && pkg.meta.match) || []).map(String)
    const rules = hostRules(patterns)
    const matchers = patterns.map(urlMatcher).filter(Boolean)
    const requires = [].concat((pkg.meta && pkg.meta.require) || []).map(String)
    for (const host of (fixture && fixture.hosts) || []) {
      rules.push({ host })
      matchers.push(hostMatcher(host))
    }
    if (!matchers.length) continue

    const slug = pkg.slug || folder
    const scriptDir = kebab(slug)
    const name = (pkg.meta.name && (pkg.meta.name['zh-CN'] || pkg.meta.name.en)) || slug
    const devArtifact = readArtifact(slug, 'dev')
    const releaseArtifact = readArtifact(slug, 'release')
    const version = devArtifact.version || pkg.version || ''
    const releaseVersion = releaseArtifact.version || version
    const fallbackMeta = synthesizedMeta(slug, name, version)
    const primaryHost = (rules.find((rule) => rule.host) || {}).host || ''
    const entry = (fixture && fixture.entry) || (primaryHost ? 'https://' + primaryHost + '/' : '')
    const entries = [...new Set([entry, ...((fixture && fixture.sampleUrls) || [])].filter(Boolean))]

    const iconFile = path.join(SCRIPTS, folder, 'icon.svg')
    const icon = fs.existsSync(iconFile) ? REPO + 'scripts/' + folder + '/icon.svg' : ''
    const output = (fixture && fixture.output) || {}
    const stage = output.stage || path.join('.build', 'scripts', slug, 'app.user.js')
    const channel = process.env.HTL_DIST_CHANNEL || dirsConfig().distChannel || defaultChannel()
    const dev = output.dev
      ? artifactUrls(Array.isArray(output.dev) ? output.dev : [output.dev])
      : artifactUrls([stage]).concat([distArtifact(channel, slug, 'dev')])
    const release = output.release ? artifactUrls([output.release])[0] : distArtifact(channel, slug, 'release')

    sites.push({
      id: slug,
      name,
      version,
      releaseVersion,
      metaStr: devArtifact.metaStr || fallbackMeta,
      releaseMetaStr: releaseArtifact.metaStr || devArtifact.metaStr || fallbackMeta,
      hosts: rules,
      matchers,
      primaryHost,
      entry,
      entries,
      icon,
      requires,
      hasFixture: !!fixture,
      fixture,
      fixtureError,
      dev,
      release,
    })
  }

  return sites
}

/* ---------- 缓存：data.js 或 fixture.mjs 变化才重新发现 ---------- */

let cache = { signature: '', sites: [] }

function signature() {
  const parts = []
  let names = []
  try {
    names = fs.readdirSync(SCRIPTS).sort()
  } catch {
    return ''
  }
  for (const name of names) {
    for (const file of ['package.json', 'data.js', 'fixture.mjs']) {
      const target = path.join(SCRIPTS, name, file)
      try {
        const stat = fs.statSync(target)
        parts.push(file + ':' + stat.mtimeMs + ':' + stat.size)
      } catch {
        /* 文件不存在 */
      }
    }
  }
  return parts.join('|')
}

export async function getSites() {
  const next = signature()
  if (next !== cache.signature) {
    const sites = await discoverSites()
    // 发现过程出错时不缓存，下次请求重试，避免一次临时失败让站点永久消失
    cache = { signature: discoveryFailures ? '' : next, sites }
  }
  return cache.sites
}

/**
 * 按路由（完整 URL）匹配脚本；传裸主机名时视为 `https://<host>/`。
 * 旧的手写 site 对象（只有 hosts）仍走主机规则，便于测试与夹具构造。
 */
export function matchSites(sites, value) {
  const target = urlTarget(value)
  const host = target ? target.hostname.toLowerCase() : ''
  const bare = host.replace(/^www\./, '')
  const href = target ? target.protocol + '//' + target.hostname + target.pathname : ''
  return sites.filter((site) =>
    Array.isArray(site.matchers) && site.matchers.length
      ? site.matchers.some((matcher) => matcher.test(href))
      : (site.hosts || []).some((rule) => {
          if (rule.wildcard) return true
          if (rule.suffix) return host === rule.suffix || host.endsWith('.' + rule.suffix)
          if (rule.host) return rule.host === host || rule.host.replace(/^www\./, '') === bare
          return false
        }),
  )
}

export function publicSite(site) {
  return {
    id: site.id,
    name: site.name,
    icon: site.icon,
    entries: site.entries,
    version: site.version,
    releaseVersion: site.releaseVersion,
    metaStr: site.metaStr,
    releaseMetaStr: site.releaseMetaStr,
    release: site.release,
    primaryHost: site.primaryHost,
    hosts: site.hosts,
    hasFixture: site.hasFixture,
    fixture: site.fixture
      ? {
          pages: site.fixture.pages.map((page) => ({ id: page.id, when: page.when })),
          network: site.fixture.network.length,
          observe: site.fixture.observe,
        }
      : null,
  }
}

export { DIST as DIST_PREFIX, HARNESS as HARNESS_PREFIX, REPO as REPO_PREFIX, VENDOR as VENDOR_PREFIX, DIST_ROOT, ROOT }
