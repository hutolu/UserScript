/**
 * push-main - 2026/12/02
 *
 * bun tools/push-main.mjs [--script <Name>] [--yes|--copy-only]
 * 把源码仓库的 README / data.js 提交并推送到 CNB、GitHub 的 main 分支。
 */
import { parseMainArgs, runPushMain } from './lib/push.mjs'

runPushMain(parseMainArgs(process.argv.slice(2)))
