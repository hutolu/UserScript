/**
 * 脚本 vite 配置共享工厂 —— 两个脚本原本各有一份约 120 行、95% 相同的 vite.config.ts。
 * 只保留真正的差异（src 位置、dev 端口），其余全部从 scripts/<Name>/data.js 的 meta 派生。
 *
 * 用法（scripts/<Name>/src/vite.config.ts）：
 *   import { defineScriptConfig } from '../../../tooling/vite/script-config.ts'
 *   export default defineScriptConfig(import.meta.dirname, { port: 5173 })
 */
import path from 'node:path'
import { defineConfig, type Plugin, type UserConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { makoo } from '@makoojs/cli'
// @ts-expect-error 构建期 Node 辅助模块，无类型声明
import { loadPackage } from '../lib/data-loader.mjs'
// @ts-expect-error 构建期渠道适配模块，无类型声明
import { defaultChannel, resolveChannel } from '../lib/channels.mjs'

type Pkg = {
  slug: string
  version: string
  meta: Record<string, unknown> & {
    name?: Record<string, string> | string
    description?: Record<string, string>
    namespace?: string
    match?: string | string[]
    runAt?: string
    noframes?: boolean
    injectInto?: string
    connect?: string[]
    require?: string[]
    resource?: Array<Record<string, string>>
    grant?: string[]
    author?: string
    authorEmail?: string
    authorURL?: string
    copyright?: string
    license?: string
    licenseURL?: string
  }
  sources?: unknown
  settings?: unknown
  links?: unknown
}

export type ScriptConfigOptions = {
  /** harness 里源码模式的 dev server 端口 */
  port?: number
}

function listOf(value: string | string[] | undefined): string[] {
  return value == null ? [] : Array.isArray(value) ? Array.from(value) : [value]
}

export function defineScriptConfig(srcDir: string, options: ScriptConfigOptions = {}): UserConfig {
  const SCRIPT_DIR = path.resolve(srcDir, '..')
  const ROOT = path.resolve(SCRIPT_DIR, '../..')
  const SLUG = path.basename(SCRIPT_DIR)
  const DATA = path.join(SCRIPT_DIR, 'data.js')
  const CHANNEL = process.env.HTL_CHANNEL || defaultChannel()
  const REPO = resolveChannel(CHANNEL, SLUG)
  const DEPS_URL = REPO.root('core/core.min.js')
  const CSS_URL = REPO.root('core/core.min.css')

  function htlPackage(): Plugin {
    const virtualId = 'virtual:htl-package'
    const resolvedId = '\0' + virtualId
    const runtimePackage = () => {
      const pkg = loadPackage(DATA, { channel: CHANNEL, slug: SLUG }) as Pkg
      const meta = pkg.meta
      return {
        slug: pkg.slug,
        version: pkg.version,
        description: (meta.description && (meta.description['zh-CN'] || meta.description.en)) || '',
        sources: pkg.sources,
        settings: pkg.settings,
        identity: {
          author: meta.author,
          authorEmail: meta.authorEmail,
          authorURL: meta.authorURL,
          copyright: meta.copyright,
          license: meta.license,
          licenseURL: meta.licenseURL,
        },
        links: pkg.links,
      }
    }
    return {
      name: 'htl-package',
      resolveId(id) {
        if (id === virtualId) return resolvedId
      },
      load(id) {
        if (id === resolvedId) return 'export default ' + JSON.stringify(runtimePackage())
      },
      configureServer(server) {
        server.watcher.add(DATA)
        server.watcher.on('change', (file) => {
          if (path.resolve(file) === DATA) server.restart()
        })
      },
    }
  }

  const pkg = loadPackage(DATA, { channel: CHANNEL, slug: SLUG }) as Pkg
  const meta = pkg.meta
  const names = meta.name
  const appName = typeof names === 'string' ? names : (names && names.en) || SLUG
  /** meta 是运行时数据（data.js），makoo 的类型是字面量联合；这里如实透传，不做业务层收窄。 */
  const userscript = {
    namespace: meta.namespace || 'hutolu/userscript/' + SLUG,
    match: listOf(meta.match),
    'run-at': meta.runAt || 'document-end',
    noframes: meta.noframes !== false,
    'inject-into': meta.injectInto || 'content',
    connect: listOf(meta.connect),
    require: [DEPS_URL],
    resource: { 'htl-css': CSS_URL },
    grant: listOf(meta.grant),
  } as unknown as Record<string, never>

  return defineConfig({
    root: SCRIPT_DIR,
    server: { port: options.port ?? 5173 },
    plugins: [
      htlPackage(),
      vue(),
      makoo({
        root: SCRIPT_DIR,
        entry: './src/main.ts',
        app: {
          name: appName,
          version: process.env.HTL_VERSION || '0.0.1.0',
          description: (meta.description && meta.description.en) || '',
        },
        monkey: {
          // harness 只借用 Vite 编译源码，不需要 Makoo 打开 vite-plugin-monkey 的安装页
          server: process.env.HTL_HARNESS_DEV ? { open: false } : undefined,
          userscript,
          build: {
            fileName: 'app.user.js',
            externalGlobals: {
              vue: 'window.HTLVue',
              vuetify: 'window.HTLVuetify',
              'vuetify/components': 'window.HTLVuetifyComponents',
              'vuetify/directives': 'window.HTLVuetifyDirectives',
              '@makoojs/core': 'window.HTLMakoo',
              '@makoojs/vue': 'window.HTLMakooVue',
              '@hutolu/core': 'window.HTLCommon',
            },
          },
        },
      }),
    ],
    define: {
      __HTL_VERSION__: JSON.stringify(process.env.HTL_VERSION || '0.0.1.0'),
    },
    build: {
      outDir: path.join(ROOT, '.build/scripts', SLUG),
      emptyOutDir: true,
      target: 'es2022',
      minify: false,
    },
  })
}
