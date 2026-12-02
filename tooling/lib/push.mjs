/**
 * push - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 新模型：构建直接写入 ../dist/<channel>/ 工作树；这个模块只负责 git 提交/推送。
 * - push:main：在源码仓库提交 README / data.js，推送到 CNB、GitHub 的 main。
 * - push:dist：在 dist 工作树提交 core/ + scripts/，推送到对应渠道的 dist。
 * 默认 dry-run，--yes 才真正提交/推送。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { channelIds, defaultChannel, identityArgs, resolveChannel } from './channels.mjs'
import { distRoot } from './env.mjs'
import { inspectCredential } from './ssh.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const DIST_ROOT = distRoot()

function die(message) {
  console.error('[push] ' + message)
  process.exit(1)
}

function git(cwd, args, options = {}) {
  const result = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', input: options.input })
  if (result.status !== 0 && !options.allowFail) {
    die('git -C ' + cwd + ' ' + args.join(' ') + ' 失败：' + String(result.stderr || result.stdout || '').trim())
  }
  return result
}

function read(file) {
  return fs.readFileSync(file, 'utf8')
}

function today() {
  const date = new Date()
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0')
}

function scriptVersion(script) {
  try {
    return String(JSON.parse(read(path.join(ROOT, 'scripts', script, 'package.json'))).version || '').split('+')[0]
  } catch {
    return ''
  }
}

function artifactVersion(cwd, script, kind = 'release') {
  const file = path.join(cwd, 'scripts', script, kind + '.user.js')
  if (!fs.existsSync(file)) return { version: '', date: '' }
  const text = read(file)
  return {
    version: (/^\/\/\s*@version\s+(\S+)/m.exec(text) || [])[1] || '',
    date: (/^\/\/\s*@buildTime\s+(\d{4}-\d{2}-\d{2})/m.exec(text) || [])[1] || '',
  }
}

function ignoredPaths(cwd, paths) {
  if (!paths.length) return []
  const input = paths.map((item) => item.replace(/\\/g, '/')).join('\n')
  const result = spawnSync('git', ['-C', cwd, 'check-ignore', '--stdin'], { input, encoding: 'utf8' })
  return String(result.stdout || '')
    .split('\n')
    .map((line) => line.trim().replace(/^"|"$/g, ''))
    .filter(Boolean)
}

function existing(cwd, paths) {
  return paths.filter((item) => fs.existsSync(path.join(cwd, item)))
}

function hasChanges(cwd, paths) {
  const scope = paths ? ['--', ...paths] : []
  return !!git(cwd, ['status', '--porcelain', ...scope]).stdout.trim()
}

function remoteUrl(cwd, name) {
  const result = git(cwd, ['remote', 'get-url', name], { allowFail: true })
  return result.status === 0 ? String(result.stdout).trim() : ''
}

function commitAndPush(options) {
  const { cwd, channel, paths, message, remotes } = options
  if (!options.all && !paths.length) {
    console.log('[push] 没有需要提交的路径')
    return
  }
  const ignored = options.all ? [] : ignoredPaths(cwd, paths)
  if (ignored.length) {
    if (options.yes) die('这些路径被 .gitignore 排除，无法提交：' + ignored.join('、'))
    console.log('  注意  被 .gitignore 排除，只预览不进提交：' + ignored.join('、'))
  }
  console.log('[push] ' + cwd)
  console.log('  author  ' + (identityArgs(channel).join(' ') || '(git 自身)'))
  console.log(options.all ? '  git add -A' : '  git add -- ' + paths.join(' '))
  console.log('  git commit -m "' + message + '"')
  remotes.forEach((remote) => console.log('  git push ' + remote.remote + ' HEAD:' + remote.branch))
  if (!options.yes || options.copyOnly) {
    console.log('[push] dry-run：未写入、未提交；确认后加 --yes。')
    return
  }
  const changed = options.all
    ? !!git(cwd, ['status', '--porcelain']).stdout.trim()
    : hasChanges(cwd, paths)
  if (changed) {
    if (options.all) {
      git(cwd, ['add', '-A'])
      git(cwd, [...identityArgs(channel), 'commit', '-m', message])
    } else {
      const stage = paths.filter((item) => !ignored.includes(item))
      git(cwd, ['add', '--', ...stage])
      git(cwd, [...identityArgs(channel), 'commit', '-m', message, '--', ...stage])
    }
  } else {
    console.log('[push] 无新变更，继续检查推送')
  }
  remotes.forEach((remote) => {
    if (!remoteUrl(cwd, remote.remote)) {
      console.warn('[push] 远端 ' + remote.remote + ' 不存在，跳过')
      return
    }
    git(cwd, ['push', remote.remote, 'HEAD:' + remote.branch])
    console.log('[push] 已推送到 ' + remote.remote + '/' + remote.branch)
  })
}

export function parseMainArgs(argv) {
  const options = { yes: false, copyOnly: false, script: '' }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--yes' || arg === '-y') options.yes = true
    else if (arg === '--copy-only') options.copyOnly = true
    else if (arg === '--script') options.script = argv[++index] || ''
    else if (arg.startsWith('--script=')) options.script = arg.slice('--script='.length)
    else die('未知参数 ' + arg)
  }
  return options
}

export function parseDistArgs(argv, kind = '') {
  const options = { yes: false, copyOnly: false, script: '', channel: process.env.HTL_CHANNEL || '', kind }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--yes' || arg === '-y') options.yes = true
    else if (arg === '--copy-only') options.copyOnly = true
    else if (arg === '--script') options.script = argv[++index] || ''
    else if (arg.startsWith('--script=')) options.script = arg.slice('--script='.length)
    else if (arg === '--channel') options.channel = argv[++index] || options.channel
    else if (arg.startsWith('--channel=')) options.channel = arg.slice('--channel='.length)
    else die('未知参数 ' + arg)
  }
  return options
}

export function runPushMain(raw) {
  const options = raw && raw.yes !== undefined ? raw : parseMainArgs(raw || [])
  const version = options.script ? scriptVersion(options.script) : ''
  const date = today()
  const message = options.script
    ? 'release：' + options.script + (version ? ' ' + version : '') + '（' + date + '）'
    : 'chore: 同步源码（' + date + '）'
  console.log('[push] main · ' + ROOT)
  const author = identityArgs('cnb')
  if (author.length) console.log('  author  ' + author.join(' '))
  console.log('  git add -A')
  console.log('  git commit -m "' + message + '"')
  console.log('  git push origin main:main   # CNB')
  console.log('  git push github main:main   # GitHub')
  if (!options.yes || options.copyOnly) {
    console.log('[push] dry-run：未提交；确认后加 --yes。')
    return
  }
  const branch = git(ROOT, ['branch', '--show-current']).stdout.trim()
  if (branch !== 'main') die('当前分支是 ' + branch + '，请切到 main 再推送')
  // 两个平台的 main 共用同一份源码，必须整体一致：一律全量暂存，不做子集提交。
  if (!hasChanges(ROOT, null)) {
    console.log('[push] 无新变更，继续检查推送')
  } else {
    git(ROOT, ['add', '-A'])
    git(ROOT, [...author, 'commit', '-m', message])
  }
  for (const remote of ['origin', 'github']) {
    const url = remoteUrl(ROOT, remote)
    if (!url) {
      console.warn('[push] 远端 ' + remote + ' 不存在，跳过')
      continue
    }
    git(ROOT, ['push', remote, 'main:main'])
    console.log('[push] 已推送到 ' + remote + '/main')
  }
}

export function runPushDist(raw) {
  const options = raw && raw.channel !== undefined ? raw : parseDistArgs(raw || [])
  const channel = options.channel || defaultChannel()
  if (!channelIds().includes(channel)) die('渠道 ' + channel + ' 未配置')
  const cwd = path.join(DIST_ROOT, channel)
  if (!fs.existsSync(path.join(cwd, '.git'))) die('缺少 dist 工作树 ' + cwd)
  const branch = git(cwd, ['branch', '--show-current']).stdout.trim()
  if (branch !== 'dist') die(cwd + ' 当前分支是 ' + branch + '，请切到 dist')

  const script = options.script
  const paths = script
    ? ['scripts/' + script, 'README.md', 'LICENSE', '.gitignore', 'core']
    : ['README.md', 'LICENSE', '.gitignore', 'core', 'scripts']
  const stage = existing(cwd, paths)
  const kind = options.kind || 'release'
  const info = script ? artifactVersion(cwd, script, kind) : { version: '', date: today() }
  const message = script
    ? 'release：' + script + (info.version ? ' ' + info.version : '') + (info.date ? '（' + info.date + '）' : '')
    : 'chore: 同步 ' + channel + ' dist（' + today() + '）'
  const repo = resolveChannel(channel, script || '_')
  const credential = inspectCredential(repo.token)
  console.log('[push] ' + kind + ' · ' + channel + '（' + cwd + '）')
  console.log('  credential  ' + credential.message)
  if (credential.state === 'missing' || credential.state === 'unused') console.warn('[push] 注意：' + credential.message)
  commitAndPush({ cwd, channel, paths: stage, message, remotes: [{ remote: 'origin', branch: 'dist' }], yes: options.yes, copyOnly: options.copyOnly, all: true })
}
