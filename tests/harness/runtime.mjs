/**
 * runtime - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 服务端解析页面运行时路径（公共包），注入 `window.__HTL_RUNTIME__`。
 * 浏览器侧没有 Bun API，所以所有「在 node_modules 里找文件」的动作必须在这里完成。
 */
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, REPO_PREFIX } from './sites.mjs'

const COMMON = {
  css: ['.build/core/core.min.css'],
  js: ['.build/core/core.min.js'],
}

function repoUrl(relative) {
  return REPO_PREFIX + relative.split(path.sep).join('/')
}

function exists(relative) {
  try {
    return fs.statSync(path.join(ROOT, relative)).isFile()
  } catch {
    return false
  }
}

export function buildRuntime() {
  return {
    common: {
      css: COMMON.css.filter(exists).map(repoUrl),
      js: COMMON.js.filter(exists).map(repoUrl),
    },
    // 空 = 浏览器侧每次递增生成（实时模式的假版本号要能看出是现造的，不能永远同一个数）；
    // 显式设置则固定该值，用来验收「当前已是最新版」分支。
    fakeLatestVersion: process.env.HTL_HARNESS_FAKE_LATEST || '',
  }
}

/**
 * 注入时把当前注入方式并进运行时。
 * 验证模式加载的是线上那份产物，版本检查必须打真实渠道；实时模式的源码没有线上对应物，
 * 只能给固定假版本号。gm-mocks 只认这一份 `runtime.mode`，不额外读进程状态。
 */
export function withMode(runtime, mode) {
  return { ...runtime, mode: mode === 'packaged' ? 'packaged' : 'source' }
}
