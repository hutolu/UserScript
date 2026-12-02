/**
 * push-dist - 2026/12/02
 *
 * bun tools/push-dist.mjs --channel=cnb|github [--script <Name>] [--yes|--copy-only]
 * 在 ../dist/<channel>/ 工作树提交并推送对应渠道的 dist 分支。
 */
import { parseDistArgs, runPushDist } from './lib/push.mjs'

runPushDist(parseDistArgs(process.argv.slice(2)))
