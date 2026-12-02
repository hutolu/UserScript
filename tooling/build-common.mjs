/**
 * build-common - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 构建通用依赖包：packages/core -> main/.build/core/core.min.js|css，再同步到各渠道 dist 的 core/
 * bun tooling/build-common.mjs [--check] [--no-compact]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { channelIds } from './lib/channels.mjs'
import { distRoot } from './lib/env.mjs'

const TOOLS = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(TOOLS, '..')
const DIR = path.join(ROOT, 'packages/core')
const BUILD_DIR = path.join(ROOT, '.build/core')
const OUT_JS = path.join(BUILD_DIR, 'core.min.js')
const OUT_CSS = path.join(BUILD_DIR, 'core.min.css')
const DEBUG_JS = path.join(BUILD_DIR, 'core.debug.js')
const DIST_ROOT = distRoot()
const BANNER = '/*! htl.userscript common bundle | AGPL-3.0 | Vue/Vuetify/Makoo/vite-plugin-monkey (MIT) */\n'
// Vite 会打乱 Vuetify 的 @layer 顺序；不补这一行，button{font:inherit} 会盖掉 VBtn 的 size 字号。
const LAYER_ORDER = [
  '@layer vuetify-core { @layer reset, base; }',
  '@layer vuetify-components;',
  '@layer vuetify-overrides;',
  '@layer vuetify-utilities { @layer theme-base; @layer typography; @layer helpers; @layer theme-background; @layer theme-foreground; }',
  '@layer vuetify-final { @layer transitions, trumps; }',
  '',
].join('\n')

const args = new Set(process.argv.slice(2))
const check = args.has('--check')
const noCompact = args.has('--no-compact')

function read(file) {
  return fs.readFileSync(file, 'utf8')
}

function die(message) {
  console.error('[common] ' + message)
  process.exit(1)
}

function normalizeCss(css) {
  return css.replace(/:root/g, ':host')
}

function writeIfChanged(file, text) {
  if (fs.existsSync(file) && read(file) === text) return false
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
  return true
}

async function buildVendor() {
  fs.rmSync(BUILD_DIR, { recursive: true, force: true })
  await build({
    configFile: path.join(DIR, 'vite.config.ts'),
    build: { outDir: BUILD_DIR },
    logLevel: 'info',
  })
  if (!fs.existsSync(OUT_JS)) die('缺少 ' + path.relative(ROOT, OUT_JS))
  if (!fs.existsSync(OUT_CSS)) die('缺少 ' + path.relative(ROOT, OUT_CSS))
  const rawCss = LAYER_ORDER + read(OUT_CSS)
  fs.writeFileSync(OUT_CSS, rawCss)
  return {
    js: BANNER + read(OUT_JS),
    css: BANNER + normalizeCss(rawCss),
  }
}

const output = await buildVendor()

if (noCompact) {
  fs.writeFileSync(DEBUG_JS, output.js)
  console.log('[common] 调试副本 ' + path.relative(ROOT, DEBUG_JS))
}

if (check) {
  const ids = channelIds()
  if (!ids.length) die('没有配置渠道（.env.toml [repos] 为空）')
  for (const id of ids) {
    const js = path.join(DIST_ROOT, id, 'core/core.min.js')
    const css = path.join(DIST_ROOT, id, 'core/core.min.css')
    const jsSame = fs.existsSync(js) && read(js) === output.js
    const cssSame = fs.existsSync(css) && read(css) === output.css
    if (!jsSame || !cssSame) {
      die(id + ' 的 core/core.min.* 与源码不同步，请运行 bun run build --common 后推送')
    }
  }
  console.log('[common] ' + ids.join(' / ') + ' 的 core/core.min.* 已同步')
  process.exit(0)
}

const changed = []
if (writeIfChanged(OUT_JS, output.js)) changed.push(OUT_JS)
if (writeIfChanged(OUT_CSS, output.css)) changed.push(OUT_CSS)
for (const id of channelIds()) {
  const dir = path.join(DIST_ROOT, id, 'core')
  if (!fs.existsSync(path.dirname(dir))) {
    console.warn('[common] 跳过未创建的渠道工作树 ' + id + '（' + dir + '）')
    continue
  }
  const js = path.join(dir, 'core.min.js')
  const css = path.join(dir, 'core.min.css')
  if (writeIfChanged(js, output.js)) changed.push(js)
  if (writeIfChanged(css, output.css)) changed.push(css)
}
console.log(
  '[common] ' +
    (changed.length ? '写入 ' + changed.map((file) => path.relative(ROOT, file)).join(' / ') : '无变化') +
    ' · js ' +
    Buffer.byteLength(output.js) +
    'B · css ' +
    Buffer.byteLength(output.css) +
    'B',
)
