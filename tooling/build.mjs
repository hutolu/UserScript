/**
 * build - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * bun tooling/build.mjs                     无参：通用包 + 全部脚本（dev，按已配置渠道各构建一份）
 * bun tooling/build.mjs --common            只构建通用包
 * bun tooling/build.mjs --script <Name>     只构建指定脚本（可重复）
 * 其余参数原样转发：--check / --channel=cnb|github / --dry-run / --no-compact
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { channelIds } from './lib/channels.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCRIPTS_DIR = path.join(ROOT, 'scripts')
const argv = process.argv.slice(2)

function usage() {
  console.log([
    'bun tooling/build.mjs                      # 通用包 + 全部脚本',
    'bun tooling/build.mjs --common             # 只构建通用包',
    'bun tooling/build.mjs --script <Name>      # 只构建指定脚本（可重复）',
    '其余参数原样转发：--check / --channel=cnb|github / --dry-run / --no-compact',
  ].join('\n'))
  process.exit(1)
}

function run(script, args) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd: ROOT, stdio: 'inherit' })
  if (result.error) {
    console.error(result.error.message)
    process.exit(1)
  }
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function listScripts() {
  return fs
    .readdirSync(SCRIPTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(SCRIPTS_DIR, entry.name, 'data.js')))
    .map((entry) => entry.name)
    .sort()
}

const forwarded = []
const scripts = []
const channels = []
let common = false
let check = false

for (let index = 0; index < argv.length; index += 1) {
  const arg = argv[index]
  if (arg === '--common') {
    common = true
  } else if (arg === '--script') {
    const name = argv[index + 1]
    if (!name) usage()
    scripts.push(name)
    index += 1
  } else if (arg.startsWith('--script=')) {
    scripts.push(arg.slice('--script='.length))
  } else if (arg === '--channel') {
    const id = argv[index + 1]
    if (!id) usage()
    channels.push(id)
    index += 1
  } else if (arg.startsWith('--channel=')) {
    channels.push(arg.slice('--channel='.length))
  } else {
    if (arg === '--check') check = true
    forwarded.push(arg)
  }
}

if (!common && scripts.length === 0) {
  common = true
  scripts.push(...listScripts())
}

if (common) run('tooling/build-common.mjs', forwarded)

const selected = channels.length ? [...new Set(channels)] : channelIds()
const ENTRY = 'tooling/script-build/index.mjs'

for (const name of scripts) {
  if (!fs.existsSync(path.join(SCRIPTS_DIR, name, 'data.js'))) {
    console.error('[build] 找不到脚本：' + name)
    process.exit(1)
  }
  // --check 由脚本自己遍历全部渠道；普通构建按 --channel 或全部已配置渠道逐个构建。
  if (check) {
    run(ENTRY, ['--script', name, ...forwarded])
    continue
  }
  for (const id of selected) {
    run(ENTRY, ['--script', name, ...forwarded, '--channel=' + id])
  }
}
