/**
 * script-build - 2026/12/02 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 全部脚本共用的唯一构建实现（原 scripts/<Name>/src/build/ 的两份副本已合并到这里）。
 * bun tooling/script-build/index.mjs --script <Name>                       开发构建：写 x.y.z.n
 * bun tooling/script-build/index.mjs --script <Name> -release --notes "…"  正式发版：写 x.y.z
 * bun tooling/script-build/index.mjs --script <Name> --check              只读校验各渠道 dist 工作树
 *
 * 目录契约：
 *   scripts/<Name>/{package.json,data.js,fixture.mjs,icon.svg,README.tpl.md,INFO.tpl.md,src/}
 *   中间产物 main/.build/scripts/<Name>/app.user.js
 *   产物     dist/<channel>/scripts/<Name>/{dev,release}.user.js, README.md, INFO.md, icon.svg
 * 版本唯一真源是脚本目录的 package.json（x.y.z+n），构建只读不写。
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { build as viteBuild } from 'vite'
import { loadPackage, nowStamp, readState, today, withChangelog, withState } from '../lib/data-loader.mjs'
import { channelIds, defaultChannel, detectChannel, resolveChannel } from '../lib/channels.mjs'
import { distRoot } from '../lib/env.mjs'
import { renderArtifact, splitUserscript } from './artifact.mjs'
import { CHANGELOG_LIMIT, formatChangelog, readmeVars, renderReadme } from './readme.mjs'

const BUILD_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(BUILD_DIR, '../..')
const SCRIPTS_DIR = path.join(ROOT, 'scripts')
const TEMPLATES = path.join(ROOT, 'tooling/templates')
const DIST_ROOT = distRoot()
const TARGETS = { dev: 'dev.user.js', release: 'release.user.js' }
/** 产物契约：dist/<channel>/ 只允许这些文件，多一个就算失败。 */
const ALLOWED_ROOT = new Set(['README.md', 'LICENSE', '.gitignore'])
const ALLOWED_CORE = new Set(['core/core.min.js', 'core/core.min.css'])
const ALLOWED_SCRIPT = new Set(['dev.user.js', 'release.user.js', 'README.md', 'INFO.md', 'icon.svg'])

const args = process.argv.slice(2)
const flags = new Set(args.filter((arg) => arg.startsWith('-')))
const valueOf = (name) => {
  const inline = args.find((arg) => arg.startsWith('--' + name + '='))
  if (inline) return inline.slice(('--' + name + '=').length)
  const index = args.indexOf('--' + name)
  return index >= 0 ? args[index + 1] || '' : ''
}

const SLUG = valueOf('script')
if (!SLUG) {
  console.error('[build] 缺少 --script <Name>（脚本目录名）')
  process.exit(1)
}
const SCRIPT_DIR = path.join(SCRIPTS_DIR, SLUG)
const SRC_DIR = path.join(SCRIPT_DIR, 'src')
const DATA = path.join(SCRIPT_DIR, 'data.js')
const STAGE = path.join(ROOT, '.build/scripts', SLUG)
const README_TPL = path.join(SCRIPT_DIR, 'README.tpl.md')
const INFO_TPL = path.join(SCRIPT_DIR, 'INFO.tpl.md')
const ROOT_README = path.join(ROOT, 'README.md')
const ROOT_README_TEMPLATE = path.join(TEMPLATES, 'README.main.md')
const ROOT_README_DIST_TEMPLATE = path.join(TEMPLATES, 'README.dist.md')
const LICENSE = path.join(ROOT, 'LICENSE')
const ICON = path.join(SCRIPT_DIR, 'icon.svg')

if (!fs.existsSync(DATA)) {
  console.error('[build] 找不到脚本：scripts/' + SLUG + '/data.js')
  process.exit(1)
}

const channel = valueOf('channel') || defaultChannel()
const pkgCache = new Map()
function pkgFor(id) {
  if (!pkgCache.has(id)) pkgCache.set(id, loadPackage(DATA, { channel: id, slug: SLUG }))
  return pkgCache.get(id)
}
const stateChannel = channelIds().includes(channel) ? channel : channelIds()[0]
const state = readState(pkgFor(stateChannel))

function die(message) {
  console.error('[build] ' + message)
  process.exit(1)
}

function read(file) {
  return fs.readFileSync(file, 'utf8')
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.tmp-' + process.pid
  fs.writeFileSync(tmp, text)
  fs.renameSync(tmp, file)
}

function copy(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.copyFileSync(src, dst)
}

function distDirOf(id) {
  return path.join(DIST_ROOT, id)
}

function scriptDirOf(id) {
  return path.join(distDirOf(id), 'scripts', SLUG)
}

/** 脚本目录清单：以 data.js 为标志。 */
function scriptDirs() {
  return fs
    .readdirSync(SCRIPTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(SCRIPTS_DIR, entry.name, 'data.js')))
    .map((entry) => entry.name)
    .sort()
}

/** 是否公开发布：package.json 里 `"publish": false` 表示暂未公开（产物不入库、文档不给安装链接）。 */
function isPublished(slug) {
  try {
    return JSON.parse(read(path.join(SCRIPTS_DIR, slug, 'package.json'))).publish !== false
  } catch {
    return true
  }
}

/** publish:false 的脚本构建照常，但不进仓库（dist .gitignore 屏蔽其产物）。 */
function hiddenScripts() {
  return scriptDirs().filter((name) => !isPublished(name))
}

function distIgnoreText() {
  const hidden = hiddenScripts()
  const lines = ['# 由构建生成：非公开脚本的产物不入库']
  hidden.forEach((name) => lines.push('scripts/' + name + '/*.user.js'))
  return lines.join('\n') + '\n'
}

const bodyCache = new Map()

async function buildBody(id) {
  if (bodyCache.has(id)) return bodyCache.get(id)
  process.env.HTL_VERSION = state.release
  process.env.HTL_CHANNEL = id
  await viteBuild({
    configFile: path.join(SRC_DIR, 'vite.config.ts'),
    logLevel: 'warn',
  })
  const staged = path.join(STAGE, 'app.user.js')
  if (!fs.existsSync(staged)) die('缺少 Makoo 产物 ' + staged)
  const body = splitUserscript(read(staged)).body
  bodyCache.set(id, body)
  return body
}

async function renderAll(next, body, buildTime, id) {
  const pkg = pkgFor(id)
  const repo = resolveChannel(id, SLUG)
  const result = {}
  for (const target of Object.keys(TARGETS)) {
    result[target] = await renderArtifact(pkg, next, target, body, buildTime, repo)
  }
  return result
}

function validate(text, target, next, id) {
  const repo = resolveChannel(id, SLUG)
  const { header, body } = splitUserscript(text)
  const expected = target === 'dev' ? next.release + '.' + next.devCounter : next.release
  if (!header.startsWith('// ==UserScript==')) die(target + ' 头部缺失')
  if (!header.includes('// @version      ' + expected) && !header.includes('// @version ' + expected)) {
    die(target + ' 版本应为 ' + expected)
  }
  if (!/\/\/ @buildTime\s+\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(header)) die(target + ' 缺少 @buildTime')
  const requires = [...header.matchAll(/^\/\/\s*@require\s+(\S+)/gm)].map((m) => m[1])
  const expectedRequire = repo.root('core/core.min.js')
  if (requires.length !== 1 || requires[0] !== expectedRequire) {
    die(target + ' 的 @require 应为 ' + expectedRequire)
  }
  const css = [...header.matchAll(/^\/\/\s*@resource\s+htl-css\s+(\S+)/gm)].map((m) => m[1])
  const expectedCss = repo.root('core/core.min.css')
  if (css.length !== 1 || css[0] !== expectedCss) {
    die(target + ' 的 @resource htl-css 应为 ' + expectedCss)
  }
  const download = (/^\/\/\s*@downloadURL\s+(\S+)/m.exec(header) || [])[1]
  if (download !== repo.artifact(target)) {
    die(target + ' 的 @downloadURL 应为 ' + repo.artifact(target))
  }
  for (const other of channelIds()) {
    if (other === id) continue
    const foreign = resolveChannel(other, SLUG)
    if (header.includes(foreign.repo) || header.includes(foreign.root(''))) {
      die(target + ' 头部混入了 ' + other + ' 渠道链接')
    }
  }
  if (/mdui|unpkg/i.test(text)) die(target + ' 仍含 MDUI/unpkg')
  if (!/^\/\/\s*@grant\s+GM_getResourceText/m.test(header)) die(target + ' 缺少 GM_getResourceText')
  try {
    new vm.Script(body)
  } catch (error) {
    die(target + ' 语法错误：' + error.message)
  }
}

function artifactChannel(text, target) {
  const { header } = splitUserscript(text)
  const urls = [...header.matchAll(/https?:\/\/\S+/g)].map((m) => m[0])
  const ids = [...new Set(urls.map(detectChannel).filter(Boolean))]
  if (ids.length !== 1) die(target + ' 无法识别渠道：' + urls.join(', '))
  return ids[0]
}

/** 跨渠道变量（INFO.md 用「变量@渠道」占位）：dist 与 main 各给一份 raw 根地址。 */
function channelVars() {
  const vars = {}
  for (const id of channelIds()) {
    const repo = resolveChannel(id, SLUG)
    vars['RAW_URL@' + id] = repo.root('').replace(/\/+$/, '')
    vars['RAW_MAIN_URL@' + id] = repo.sourceRoot('').replace(/\/+$/, '')
    vars['BLOB_URL@' + id] = repo.page('').replace(/\/+$/, '')
    vars['REPO_URL@' + id] = repo.repo
    vars['ISSUES_URL@' + id] = repo.issues
  }
  return vars
}

/**
 * 安装入口变量：未公开（publish:false）的脚本一律不给安装链接，避免文档里出现 404；
 * INSTALL 用于 README 的「正式版 / 开发版」，INSTALL_INFO 用于 INFO 的「CNB / Github」双入口。
 */
function installVars(id) {
  if (!isPublished(SLUG)) {
    return {
      INSTALL: '2. **暂未公开发布**，请等待后续开放',
      INSTALL_INFO: '2. **暂未公开发布**，产物仅用于内部验收',
    }
  }
  const repo = resolveChannel(id, SLUG)
  const vars = {
    INSTALL:
      '2. 选一个通道安装：\n' +
      '   - [正式版](' + repo.artifact('release') + ')（推荐）\n' +
      '   - [开发版](' + repo.artifact('dev') + ')（更新更频繁，但可能存在更多 BUG）',
    INSTALL_INFO: '2. 根据您的网络状态选择一个版本安装：\n   - [正式版 - ' + repo.label + '](' + repo.artifact('release') + ')',
  }
  const ids = channelIds()
  if (ids.length > 1) {
    vars.INSTALL_INFO =
      '2. 根据您的网络状态选择一个版本安装：\n' +
      ids
        .map((cid) => {
          const item = resolveChannel(cid, SLUG)
          const hint = cid === 'cnb' ? '（境内用户推荐）' : ''
          return '   - [正式版 - ' + item.label + '](' + item.artifact('release') + ')' + hint
        })
        .join('\n')
  }
  return vars
}

/** 按渠道渲染文档，写入成品目录；源码区只保存带变量的 *.tpl.md。 */
function renderDocs(id, template, state, changelog = pkgFor(id).changelog || []) {
  return renderReadme(template, {
    ...readmeVars(resolveChannel(id, SLUG), state),
    ...installVars(id),
    CHANGELOG: formatChangelog(changelog),
  })
}

function syncDocs(dir, readmeText, next, id) {
  fs.mkdirSync(dir, { recursive: true })
  write(path.join(dir, 'README.md'), readmeText)
  copy(ICON, path.join(dir, 'icon.svg'))
  if (!fs.existsSync(INFO_TPL)) die('缺少 scripts/' + SLUG + '/INFO.tpl.md（产物契约要求 INFO.md 必备）')
  write(
    path.join(dir, 'INFO.md'),
    renderReadme(read(INFO_TPL), {
      ...readmeVars(resolveChannel(id, SLUG), next),
      ...installVars(id),
      ...channelVars(),
    }),
  )
}

function writeDist(next, texts, id, options = {}) {
  const distDir = distDirOf(id)
  const scriptDir = scriptDirOf(id)
  const readmeText = options.readme || renderDocs(id, read(README_TPL), next)
  fs.mkdirSync(scriptDir, { recursive: true })
  for (const target of Object.keys(texts)) {
    write(path.join(scriptDir, TARGETS[target]), texts[target].text)
  }
  syncDocs(scriptDir, readmeText, next, id)

  write(path.join(distDir, 'README.md'), options.distReadme || renderRootReadme(id, next, 'dist'))
  copy(LICENSE, path.join(distDir, 'LICENSE'))
  write(path.join(distDir, '.gitignore'), distIgnoreText())

  if (options.release) {
    const dataText = withChangelog(withState(read(DATA), next), options.changelog || pkgFor(id).changelog || [])
    write(DATA, dataText)
    write(ROOT_README, renderRootReadme(id, next, 'source'))
  }
}

function ensureCommon(id) {
  const js = path.join(distDirOf(id), 'core/core.min.js')
  const css = path.join(distDirOf(id), 'core/core.min.css')
  if (!fs.existsSync(js) || !fs.existsSync(css)) {
    die('缺少 ' + id + ' 的 core/core.min.js|css，请先运行 bun run build --common')
  }
}

function walk(dir, base, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, base, out)
    else out.push(path.relative(base, full).split(path.sep).join('/'))
  }
  return out
}

/** 产物契约守门人：dist 里出现白名单之外的文件（旧兼容副本等）直接失败。 */
function assertDistLayout(id) {
  const distDir = distDirOf(id)
  const extras = []
  for (const rel of walk(distDir, distDir, [])) {
    if (ALLOWED_ROOT.has(rel) || ALLOWED_CORE.has(rel)) continue
    const match = /^scripts\/([^/]+)\/([^/]+)$/.exec(rel)
    if (match && ALLOWED_SCRIPT.has(match[2])) continue
    extras.push(rel)
  }
  for (const rel of ALLOWED_CORE) {
    if (!fs.existsSync(path.join(distDir, rel))) extras.push('(缺少) ' + rel)
  }
  if (extras.length) {
    die(
      id + ' 的 dist 布局不符合产物契约，只允许 ' +
        [...ALLOWED_ROOT, ...ALLOWED_CORE, ...ALLOWED_SCRIPT].join(' / ') +
        '：\n  ' +
        extras.join('\n  '),
    )
  }
}

function stagedSummary(texts) {
  return Object.keys(texts).map((target) => target + ' ' + texts[target].version).join(' / ')
}

async function runChannel(next, targets, id) {
  ensureCommon(id)
  const body = await buildBody(id)
  const buildTime = nowStamp()
  const texts = await renderAll(next, body, buildTime, id)
  for (const target of Object.keys(TARGETS)) {
    if (!targets.includes(target)) delete texts[target]
  }
  for (const target of Object.keys(texts)) validate(texts[target].text, target, next, id)
  if (flags.has('--dry-run')) {
    console.log('[build] ' + id + ' ' + stagedSummary(texts) + '（dry-run，不写入）')
    return
  }
  writeDist(next, texts, id)
  assertDistLayout(id)
  console.log('[build] ' + SLUG + ' · ' + id + ' ' + stagedSummary(texts) + ' → ' + path.relative(ROOT, distDirOf(id)))
}

/** 脚本列表按 scripts/<Name>/data.js 生成。 */
function scriptList(id, freshDate = '', mode = 'dist') {
  const target = mode === 'source' ? sourceDocsChannel() : id
  const rows = scriptDirs().map((slug) => {
    const pkg = loadPackage(path.join(SCRIPTS_DIR, slug, 'data.js'), { channel: id, slug })
    const names = pkg.meta.name
    const name = typeof names === 'string' ? names : names['zh-CN'] || names.en || slug
    const date = slug === SLUG && freshDate ? freshDate : pkg.date
    const tag = pkg.version + '-' + String(date).replace(/-/g, '')
    const repo = resolveChannel(target, slug)
    // 文档链接必须用 blob：raw 会让浏览器直接显示源码文本，而不是渲染后的页面。
    const href = repo.page('scripts/' + slug + '/README.md')
    // 未公开（publish:false）的脚本没有产物入库，任何安装链接都会 404，只标注状态。
    if (!isPublished(slug)) return '| [' + name + '](' + href + ') | ' + tag + ' | 暂未公开 |'
    if (mode === 'source') {
      // 源码分支的「安装」优先跳脚本自带的 greasyforkURL；没有就去 GitHub 文档的「安装」一节。
      const install = String((pkg.meta && pkg.meta.greasyforkURL) || '').trim() || href + '#安装'
      return '| [' + name + '](' + href + ') | ' + tag + ' | [安装](' + install + ') |'
    }
    return (
      '| [' + name + '](' + href + ') | ' + tag + ' | ' +
      '[正式版](' + repo.artifact('release') + ') · [开发版](' + repo.artifact('dev') + ') |'
    )
  })
  return { rows: rows.join('\n'), count: rows.length }
}

/**
 * main 分支 README 的链接渠道：固定 GitHub。
 * main 只有一份、同时推到两个远端，绝对链接只能指向一个仓库；GitHub 是第三方平台与
 * 境外访问的主要入口，CNB 入口由模板里的 REPO_URL@cnb 之类的变量单独补。
 */
function sourceDocsChannel() {
  const ids = channelIds()
  return ids.includes('github') ? 'github' : ids[0]
}

/** 根 README：源码分支用 README.main.md，dist 分支用 README.dist.md，两份模板互不影响。 */
function renderRootReadme(id, state, mode = 'dist') {
  const target = mode === 'source' ? sourceDocsChannel() : id
  const template = mode === 'source' ? ROOT_README_TEMPLATE : ROOT_README_DIST_TEMPLATE
  if (!fs.existsSync(template)) die('缺少根 README 模板 ' + path.relative(ROOT, template))
  const vars = readmeVars(resolveChannel(target, SLUG), state)
  const scripts = scriptList(target, state.date, mode)
  const merged = {
    ...vars,
    SCRIPTS: scripts.rows,
    SCRIPT_COUNT: scripts.count,
  }
  return renderReadme(read(template), merged)
}

/** 发版时的 changelog：新条目置顶，同版本替换，只保留最近三条。 */
function nextChangelog(version, date, notes) {
  const entries = (pkgFor(channel).changelog || []).filter((entry) => entry.version !== version)
  return [{ version, date, notes }, ...entries].slice(0, CHANGELOG_LIMIT)
}

function checkScriptTemplate() {
  if (!fs.existsSync(README_TPL)) die('缺少 scripts/' + SLUG + '/README.tpl.md')
  const readme = read(README_TPL)
  if (!readme.includes('{{VERSION}}')) die('脚本 README 版本徽章应使用 {{VERSION}}')
  if (!readme.includes('{{CHANGELOG}}')) die('脚本 README 更新日志应使用 {{CHANGELOG}}')
}

async function runRelease() {
  ensureCommon(channel)
  if (valueOf('version')) die('版本以 scripts/' + SLUG + '/package.json 为唯一真源，构建不再接受 --version')
  const version = state.release
  const date = valueOf('date') || today()
  const notes = String(valueOf('notes') || '').trim() || '发版'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) die('--date 应为 YYYY-MM-DD')
  const next = { release: version, devCounter: state.devCounter, date }
  const body = await buildBody(channel)
  const buildTime = nowStamp()
  const texts = await renderAll(next, body, buildTime, channel)
  for (const target of Object.keys(texts)) validate(texts[target].text, target, next, channel)
  checkScriptTemplate()
  const changelog = nextChangelog(version, date, notes)
  const distReadme = renderDocs(channel, read(README_TPL), next, changelog)
  if (flags.has('--dry-run')) {
    console.log('[build] ' + SLUG + ' · ' + channel + ' release ' + version + '（' + date + '）dry-run，不写入')
    console.log('  M ' + path.relative(ROOT, ROOT_README))
    console.log('  M ' + path.relative(ROOT, DATA))
    console.log('  M ' + path.relative(ROOT, path.join(distDirOf(channel), 'README.md')))
    console.log('  M ' + path.relative(ROOT, path.join(scriptDirOf(channel), 'README.md')))
    return
  }
  writeDist(next, texts, channel, {
    changelog,
    release: true,
    readme: distReadme,
    distReadme: renderRootReadme(channel, next, 'dist'),
  })
  assertDistLayout(channel)
  console.log('[build] ' + SLUG + ' · ' + channel + ' release ' + version + '（' + date + '）→ ' + path.relative(ROOT, distDirOf(channel)))
}

async function runCheck() {
  for (const id of channelIds()) {
    ensureCommon(id)
    assertDistLayout(id)
    const devFile = path.join(scriptDirOf(id), TARGETS.dev)
    if (!fs.existsSync(devFile)) die('缺少 ' + devFile)
    const dev = read(devFile)
    const devChannel = artifactChannel(dev, 'dev')
    if (devChannel !== id) die(id + ' 的 dev 产物渠道是 ' + devChannel)
    const buildTime = /\/\/ @buildTime\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(dev)?.[1]
    if (!buildTime) die('dev 缺少 @buildTime')
    validate(dev, 'dev', state, devChannel)
    const body = await buildBody(devChannel)
    const freshDev = await renderArtifact(pkgFor(devChannel), state, 'dev', body, buildTime, resolveChannel(devChannel, SLUG))
    if (freshDev.text !== dev) die('dev 产物与源码不同步（已提交为 ' + devChannel + ' 渠道）')

    const releaseFile = path.join(scriptDirOf(id), TARGETS.release)
    if (!fs.existsSync(releaseFile)) die('缺少 ' + releaseFile)
    const releaseText = read(releaseFile)
    const releaseVersion = /\/\/ @version\s+(\S+)/.exec(releaseText)?.[1]
    if (!releaseVersion || !/^\d+\.\d{1,2}\.\d{1,2}$/.test(releaseVersion)) die('release 版本格式不正确')
    const releaseChannel = artifactChannel(releaseText, 'release')
    if (releaseChannel !== id) die(id + ' 的 release 产物渠道是 ' + releaseChannel)
    validate(releaseText, 'release', { ...state, release: releaseVersion, devCounter: 0 }, releaseChannel)
  }
  console.log('[build] ' + SLUG + ' · ' + channelIds().join(' / ') + ' 的 dist 工作树已同步')
}

if (flags.has('--check')) {
  await runCheck()
} else if (flags.has('-release')) {
  await runRelease()
} else {
  const next = { release: state.release, devCounter: state.devCounter, date: state.date }
  const devFile = path.join(scriptDirOf(channel), TARGETS.dev)
  const targets = fs.existsSync(devFile) ? ['dev'] : ['dev', 'release']
  await runChannel(next, targets, channel)
}
