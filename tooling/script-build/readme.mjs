/**
 * build/readme - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 脚本 README 模板：{{变量}} 按渠道替换；更新日志来自 data.js 的 changelog，发版时只留最近三条。
 */
export const CHANGELOG_LIMIT = 3

const PLACEHOLDER = /\{\{\s*([A-Z0-9_]+)(?:@([a-z0-9]+))?\s*\}\}/g

/** 模板可用变量：只保留语义变量，其余路径由模板自己拼。 */
export function readmeVars(repo, state) {
  return {
    VERSION: state.release,
    /** dist 分支 raw 根地址（不带结尾斜杠），拼 scripts/... 就是可直接安装的地址。 */
    RAW_URL: repo.root('').replace(/\/+$/, ''),
    /** main 分支 raw 根地址：assets / 图标等源码线资源。 */
    RAW_MAIN_URL: repo.sourceRoot('').replace(/\/+$/, ''),
    /** 仓库 blob 根地址（不带结尾斜杠），LICENSE 这类「给人看」的文件用它。 */
    BLOB_URL: repo.page('').replace(/\/+$/, ''),
    /** 仓库主页，脚本 README 的「返回脚本合集」用。 */
    REPO_URL: repo.repo,
    ISSUES_URL: repo.issues,
  }
}

/** changelog 条目渲染成 README 里的列表行。 */
export function formatChangelog(entries) {
  return entries.map((entry) => '- **' + entry.date + ' · `' + entry.version + '`** ' + entry.notes).join('\n')
}

/** 渲染模板；出现未知变量直接失败，避免把 {{...}} 发出去。带 @渠道 的占位符按「变量@渠道」整键查表。 */
export function renderReadme(template, vars) {
  return template.replace(PLACEHOLDER, (match, key, channel) => {
    const name = channel ? key + '@' + channel : key
    if (!Object.prototype.hasOwnProperty.call(vars, name)) throw new Error('README 未知变量 ' + match)
    return String(vars[name])
  })
}
