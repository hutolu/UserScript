/**
 * channels - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 渠道薄适配层：仓库地址、提交身份、凭据都读 .env.toml [repos]，路径规则统一交给 core/repo.ts。
 */
import { createRepo, normalizeRepo, repoFromUrl } from '../../packages/core/src/lib/repo.ts'
import { normalizeUrl, reposConfig } from './env.mjs'

const IDS = ['cnb', 'github']
const ENV_PREFIX = { cnb: 'HTL_CNB_', github: 'HTL_GITHUB_' }

function assertId(id) {
  if (!IDS.includes(id)) throw new Error('未知渠道：' + id + '（可选 ' + IDS.join('/') + '）')
}

/** 该渠道在 [repos] 里的整条配置（未配置时给空字段，调用方不必判空）。 */
function repoEntry(id) {
  return reposConfig()[id] || { url: '', user: '', email: '', token: '', branch: '' }
}

function repoFor(id) {
  const fromEnv = process.env[ENV_PREFIX[id] + 'REPO']
  return normalizeUrl(fromEnv) || repoEntry(id).url
}

/**
 * 分渠道提交身份：环境变量 > [repos].<id>.user/.email > git 自身配置（都没配时留空）。
 * 空值不硬塞默认值，避免把作者信息写死在代码里。
 */
export function identityFor(id) {
  assertId(id)
  const prefix = ENV_PREFIX[id]
  const entry = repoEntry(id)
  return {
    name: String(process.env[prefix + 'NAME'] || entry.user || '').trim(),
    email: String(process.env[prefix + 'EMAIL'] || entry.email || '').trim(),
  }
}

/** 分渠道凭据：环境变量 > [repos].<id>.token（SSH 公钥或 PAT，用法见 ssh.mjs）。 */
export function tokenFor(id) {
  assertId(id)
  return String(process.env[ENV_PREFIX[id] + 'TOKEN'] || repoEntry(id).token || '').trim()
}

/** git 的 `-c` 身份参数（必须放在子命令之前）；缺项不传，交给 git 自身配置。 */
export function identityArgs(id) {
  const { name, email } = identityFor(id)
  const args = []
  if (name) args.push('-c', 'user.name=' + name)
  if (email) args.push('-c', 'user.email=' + email)
  return args
}

/** 只返回已配置仓库的渠道；空值渠道直接忽略。 */
export function channelIds() {
  return IDS.filter((id) => !!repoFor(id))
}

export function resolveChannel(id, slug) {
  assertId(id)
  const repo = repoFor(id)
  if (!repo) throw new Error('渠道 ' + id + ' 未配置（.env.toml [repos].' + id + '.url 为空）')
  const prefix = ENV_PREFIX[id]
  // 分支决定渲染链接落在哪条 raw 路径：github 渠道产物在专用分支（gh-release）分发，
  // main 两个远端保持一致（只放 CNB 渠道产物），避免出现两条平行 release 提交。
  const branch = process.env[prefix + 'BRANCH'] || String(repoEntry(id).branch || '').trim() || 'main'
  const remote = process.env[prefix + 'REMOTE'] || (id === 'github' ? 'github' : 'origin')
  const base = createRepo(id, repo, branch)
  return {
    id,
    label: base.label,
    brand: base.brand,
    repo: base.repo,
    branch,
    remote,
    identity: identityFor(id),
    token: tokenFor(id),
    root: (path) => base.raw(path),
    /** 源码线（main 分支）raw 根：assets 等静态资源只留在 main，不随成品分支复制。 */
    sourceRoot: (path) => base.sourceRaw(path),
    raw: (path) => base.raw('scripts/' + slug + '/' + path),
    artifact: (channel) => base.artifact(slug, channel),
    source: (path) => base.sourceRaw('scripts/' + slug + '/' + path),
    page: (path) => base.page(path),
    readme: base.readme(slug),
    issues: base.issues(),
  }
}

export function defaultChannel() {
  const id = process.env.HTL_CHANNEL || 'cnb'
  assertId(id)
  return id
}

/** 从 @require/@updateURL 等地址识别已配置渠道；识别不了返回空串。 */
export function detectChannel(url) {
  const repo = repoFromUrl(url)
  if (!repo) return ''
  if (!channelIds().includes(repo.id)) return ''
  // 平台相同还不够：仓库必须与本渠道配置一致，防止第三方同平台仓库的产物混过校验
  return normalizeRepo(repoFor(repo.id)) === normalizeRepo(repo.repo) ? repo.id : ''
}
