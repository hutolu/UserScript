/**
 * release - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * bun tooling/release.mjs --common
 * bun tooling/release.mjs --script <Name> [--channel=cnb|github] [--notes "..."] [--date YYYY-MM-DD] [--dry-run]
 * 写各渠道 dist 工作树与源码文档；提交/推送用 push-release.mjs。
 * 版本以 scripts/<Name>/package.json 的 x.y.z+n 为唯一真源，发版同样只读不写。
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)

function usage() {
  console.log([
    'bun tooling/release.mjs --common',
    'bun tooling/release.mjs --script <Name> [--channel=cnb|github] [--notes "..."] [--date YYYY-MM-DD] [--dry-run]',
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

if (argv.includes('--common')) {
  run('tooling/build-common.mjs', argv.filter((arg) => arg !== '--common'))
} else {
  const forwarded = []
  let script = ''
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--script') {
      script = argv[index + 1] || ''
      index += 1
    } else if (arg.startsWith('--script=')) {
      script = arg.slice('--script='.length)
    } else {
      forwarded.push(arg)
    }
  }
  if (!script) usage()
  run('tooling/script-build/index.mjs', ['--script', script, '-release', ...forwarded])
}
