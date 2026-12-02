/**
 * GithubDownloadExt 的 vite 配置：全部通用逻辑在 tooling/vite/script-config.ts，
 * 这里只声明自己与别的脚本不同的那一点（harness 源码模式的 dev 端口）。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineScriptConfig } from '../../../tooling/vite/script-config.ts'

export default defineScriptConfig(path.dirname(fileURLToPath(import.meta.url)), { port: 5173 })
