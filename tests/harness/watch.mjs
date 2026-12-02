/**
 * watch - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 常驻构建监听：源码模式下脚本代码由 Vite dev server 直接提供，这里只负责 `lib` 改动时
 * 重建通用包（`core.min.css` 仍是 `@resource`，打包模式也需要最新产物）。
 * - 只监听 `lib/`，忽略构建产物与 node_modules。
 * - 600ms 防抖、串行执行；失败只记日志，不退出服务。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const IGNORED = [
  /(^|\/)(node_modules|dist|\.build|\.local|\.git)(\/|$)/,
  /(^|\/)fixture\.mjs$/,
  /(^|\/)data\.js$/,
]
const DEBOUNCE = 600

function defaultBuild({ root, script, common }) {
  const args = common ? ['tooling/build.mjs', '--common'] : ['tooling/build.mjs', '--script', script]
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += String(chunk)
    })
    child.stderr.on('data', (chunk) => {
      output += String(chunk)
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) return resolve()
      const tail = output.trim().split('\n').slice(-3).join(' / ')
      reject(new Error('exit ' + code + (tail ? '：' + tail : '')))
    })
  })
}

export function createWatcher(options) {
  const { root, sites, log = console.log, debounce = DEBOUNCE, build = defaultBuild } = options
  const state = { building: false, builds: 0, lastBuildAt: 0, lastError: '' }

  let commonDirty = false
  let timer = 0
  let chain = Promise.resolve()
  let handle = null

  const relativeOf = (file) => path.relative(root, file).split(path.sep).join('/')

  async function rebuild() {
    state.building = true
    const started = Date.now()
    try {
      log('[watch] 重建通用包…')
      await build({ root, common: true })
      state.builds += 1
      state.lastBuildAt = Date.now()
      state.lastError = ''
      log('[watch] 通用包已重建 · ' + (Date.now() - started) + 'ms')
    } catch (error) {
      state.lastError = String((error && error.message) || error)
      log('[watch] 构建失败：' + state.lastError)
    } finally {
      state.building = false
    }
  }

  function flush() {
    const common = commonDirty
    commonDirty = false
    if (!common) return
    chain = chain.then(rebuild)
  }

  function onChange(file) {
    const relative = relativeOf(file)
    if (!relative || relative.startsWith('..')) return
    if (IGNORED.some((rule) => rule.test(relative))) return
    if (!relative.startsWith('packages/')) return

    commonDirty = true
    clearTimeout(timer)
    timer = setTimeout(flush, debounce)
  }

  function start() {
    try {
      handle = fs.watch(path.join(root, 'src'), { recursive: true }, (_event, file) => {
        if (file) onChange(path.join(root, 'src', String(file)))
      })
    } catch (error) {
      log('[watch] 无法启动文件监听：' + error.message)
    }
    return state
  }

  function close() {
    clearTimeout(timer)
    try {
      if (handle) handle.close()
    } catch {
      /* ignore */
    }
  }

  return { start, close, state }
}
