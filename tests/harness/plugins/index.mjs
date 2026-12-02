/**
 * plugins - 2026/11/26 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 站点插件登记表：核心只按 `pluginFor(host)` 调度，新增站点只加一行。
 * 插件接口：{ id, site, matches(hostname), expandDocument?(html, ctx), clientScript?() }
 */
import github from './github.mjs'

export const PLUGINS = [github]

export function pluginFor(hostname) {
  const host = String(hostname || '')
  return PLUGINS.find((plugin) => plugin.matches(host)) || null
}
