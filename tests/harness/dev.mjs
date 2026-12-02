/**
 * dev - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 源码模式：为每个脚本启动 Vite 开发服务器，页面直接 `import('/src/main.ts')`，
 * 不经过任何用户脚本打包产物。Vite 自己负责 TS / Vue SFC / SCSS / virtual 模块。
 * - 每个脚本一份 server（配置取其 `src/vite.config.ts`），按需懒启动。
 * - 关闭 HMR：页面仍是「改完刷新」，避免 Shadow DOM 内的组件热替换副作用。
 * - 跨域：Vite dev 默认允许 localhost 来源，harness 页面可以直接 import。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

const LOCATION_RE = /\blocation\.(href|origin|host|hostname|port|pathname|search|hash|protocol|assign|replace|reload)\b/

/**
 * 把代码里的 `location.x` 指到 `__HTL_FAKE_LOCATION__`。源码模式由 Vite transform
 * 调用；验证模式下 serve.mjs 下发核心包 JS（common.min.js/core.min.js）前也用它，
 * 否则核心包以原文 <script> 注入真实 window，平台识别/门禁会读到 127.0.0.1。
 */
export function fakeLocationRewrite(code) {
  if (!LOCATION_RE.test(code)) return code
  return code.replace(
    /\blocation\.(href|origin|host|hostname|port|pathname|search|hash|protocol|assign|replace|reload)\b/g,
    'globalThis.__HTL_FAKE_LOCATION__.$1',
  )
}

/**
 * 源码模块直接 import 时拿不到 harness 的假 location，必须在 transform 阶段把
 * 业务代码里的 `location.x` 指到 `__HTL_FAKE_LOCATION__`，否则平台识别/门禁都读 127.0.0.1。
 * 只改脚本与通用包源码，不碰依赖。
 */
function fakeLocationPlugin() {
  return {
    name: 'htl-fake-location',
    enforce: 'pre',
    transform(code, id) {
      const file = String(id).split('?')[0].replace(/\\/g, '/')
      if (!file.includes('/scripts/') && !file.includes('/lib/')) return null
      const rewritten = fakeLocationRewrite(code)
      if (rewritten === code) return null
      return { code: rewritten, map: null }
    },
  }
}

export function createDevManager(options) {
  const { root, log = console.log } = options
  // 让脚本的 vite.config.ts 关掉 Makoo 的安装页自动打开（它读的是自己的 monkey.server.open）
  process.env.HTL_HARNESS_DEV = '1'
  const entries = new Map()
  const servers = []
  let queue = Promise.resolve()

  function configFileOf(site) {
    const file = path.join(root, 'scripts', site.id, 'src', 'vite.config.ts')
    return fs.existsSync(file) ? file : ''
  }

  function ensure(site) {
    if (!site) return Promise.resolve(null)
    if (entries.has(site.id)) return entries.get(site.id)

    const task = queue.then(async () => {
      const configFile = configFileOf(site)
      if (!configFile) throw new Error(site.id + ' 缺少 src/vite.config.ts，无法启用源码模式')
      const server = await createServer({
        configFile,
        logLevel: 'error',
        appType: 'custom',
        plugins: [fakeLocationPlugin()],
        server: {
          port: 5173 + servers.length,
          strictPort: false,
          hmr: false,
        },
      })
      await server.listen()
      servers.push(server)
      const base = String((server.resolvedUrls.local || [])[0] || '').replace(/\/$/, '')
      if (!base) throw new Error(site.id + ' Vite 未返回可用地址')
      log('[source] ' + site.id + ' → ' + base + '/src/main.ts')
      return { url: base, entry: '/src/main.ts' }
    })

    queue = task.catch(() => {})
    entries.set(site.id, task)
    task.catch(() => entries.delete(site.id))
    return task
  }

  async function closeAll() {
    await Promise.all(
      servers.map((server) =>
        server.close().catch(() => {
          /* 已关闭 */
        }),
      ),
    )
  }

  return { ensure, closeAll }
}
