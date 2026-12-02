/**
 * data-loader - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { channelIds, defaultChannel, resolveChannel } from './channels.mjs'

/**
 * 版本唯一真源是脚本自己的 `package.json`：`x.y.z+n`。
 * - `x.y.z` 是正式版版本；
 * - `+n` 是开发版计数，产物写成 `x.y.z.n`。
 * 构建（dev / release）只读取，不回写；升级版本由用户手动改 package.json。
 */
const VERSION_RE = /^(\d+)\.\d{1,2}\.\d{1,2}(?:\+(\d{1,3}))?$/

const STATE_FIELDS = {
  date: /(^[ \t]*date:[ \t]*')([^']*)(')/m,
}

export function parsePackageVersion(value, label = 'package.json') {
  const raw = String(value || '').trim()
  const match = VERSION_RE.exec(raw)
  if (!match) throw new Error(label + ' 的 version 应为 x.y.z 或 x.y.z+n（当前 ' + (raw || '空') + '）')
  return {
    release: raw.split('+')[0],
    devCounter: match[2] == null ? 0 : Number(match[2]),
  }
}

/** data.js 与 package.json 同属一个脚本目录：scripts/<Name>/{package.json,data.js}。 */
export function packageFileOf(dataFile) {
  return path.resolve(path.dirname(dataFile), 'package.json')
}

export function readPackageVersion(dataFile, packageFile = packageFileOf(dataFile)) {
  let text
  try {
    text = fs.readFileSync(packageFile, 'utf8')
  } catch {
    throw new Error('缺少 ' + packageFile + '：脚本版本以 package.json 为唯一真源')
  }
  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new Error(packageFile + ' 不是合法 JSON：' + error.message)
  }
  return parsePackageVersion(data.version, path.relative(process.cwd(), packageFile))
}

export function loadPackage(file, options = {}) {
  const channel = options.channel || defaultChannel()
  const slug = options.slug || ''
  if (!slug) throw new Error('loadPackage 需要 slug（脚本目录名）')
  const ids = channelIds()
  if (!ids.includes(channel)) {
    throw new Error('渠道 ' + channel + ' 未配置（.env.toml [repos].' + channel + ' 为空）')
  }
  const repos = {}
  for (const id of ids) repos[id] = resolveChannel(id, slug)
  const context = vm.createContext({ __HTL_REPOS__: repos, __HTL_CHANNEL__: channel })
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file })
  const pkg = vm.runInContext('PACKAGE', context)
  if (!pkg || typeof pkg !== 'object') throw new Error(file + ' 未声明 PACKAGE')
  const version = readPackageVersion(file, options.packageFile)
  pkg.version = version.release
  pkg.devCounter = version.devCounter
  return pkg
}

export function readState(pkg) {
  const state = {
    release: String(pkg.version || ''),
    devCounter: pkg.devCounter,
    date: String(pkg.date || ''),
  }
  if (!/^\d+\.\d{1,2}\.\d{1,2}$/.test(state.release)) throw new Error('package.json version 应为 x.y.z 或 x.y.z+n')
  if (!Number.isInteger(state.devCounter) || state.devCounter < 0 || state.devCounter > 999) {
    throw new Error('package.json 的开发版计数（+n）应为 0-999')
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.date)) throw new Error('data.js date 应为 YYYY-MM-DD')
  return state
}

/** data.js 只剩 date 由构建维护；版本三件套里的两位已迁到 package.json。 */
export function withState(text, state) {
  return text.replace(STATE_FIELDS.date, (match, head, current, tail) => head + state.date + tail)
}

const CHANGELOG_FIELD = /(^[ \t]*changelog:[ \t]*\[)[\s\S]*?(\n[ \t]*\],?)/m

/** 重写 data.js 的 changelog 数组；发版时由调用方负责去重与裁剪。 */
export function withChangelog(text, entries) {
  if (!CHANGELOG_FIELD.test(text)) throw new Error('data.js 缺少 changelog 数组')
  const quote = (value) => String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  const body = entries
    .map(
      (entry) =>
        "        { version: '" + quote(entry.version) + "', date: '" + quote(entry.date) + "', notes: '" + quote(entry.notes) + "' }",
    )
    .join(',\n')
  return text.replace(CHANGELOG_FIELD, (match, head) => head + '\n' + body + '\n    ],')
}

export function today() {
  const date = new Date()
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0')
}

export function nowStamp() {
  const date = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return today() + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
}

/** 开发版完整版本号：x.y.z + 开发版计数 = x.y.z.n。 */
export function devVersion(state) {
  return state.release + '.' + state.devCounter
}
