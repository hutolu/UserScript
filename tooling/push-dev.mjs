/**
 * push-dev - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * bun tools/push-dev.mjs --script <Name> --channel=cnb|github [--yes|--copy-only]
 * 兼容旧命令：等同于 push-dist，提交消息按 dev 产物版本。
 */
import { parseDistArgs, runPushDist } from './lib/push.mjs'

runPushDist(parseDistArgs(process.argv.slice(2), 'dev'))
