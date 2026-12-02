/**
 * repo - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 仓库渠道的路径规则唯一真源：raw / page / issues / dist 各渠道不同，
 * dev 与 release 指向不同文件也在这里统一。
 */

export type RepoId = 'cnb' | 'github'
export type Channel = 'release' | 'dev'

export const CHANNEL_FILES: Record<Channel, string> = {
  release: 'release.user.js',
  dev: 'dev.user.js',
}

export const REPO_LABELS: Record<RepoId, string> = {
  cnb: 'CNB',
  github: 'GitHub',
}

/** 品牌图标名，对应 assets/app/<brand>.svg。 */
export const REPO_BRANDS: Record<RepoId, string> = {
  cnb: 'cnb',
  github: 'github',
}

export type Repo = {
  id: RepoId
  label: string
  brand: string
  repo: string
  branch: string
  raw(path: string): string
  sourceRaw(path: string): string
  page(path: string): string
  readme(slug: string): string
  issues(): string
  artifact(slug: string, channel: Channel): string
}

type Provider = {
  raw(repo: string, branch: string, path: string): string
  page(repo: string, branch: string, path: string): string
  issues(repo: string): string
  parse(url: string): { repo: string; branch: string } | null
}

const CNB_RAW = /^(https?:\/\/cnb\.cool\/.+?)\/-\/git\/raw\/([^/]+)\//
const GITHUB_RAW = /^(https?:\/\/github\.com\/[^/]+\/[^/]+)\/raw\/([^/]+)\//
const GITHUB_LEGACY_RAW = /^https?:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/([^/]+)\//

const PROVIDERS: Record<RepoId, Provider> = {
  cnb: {
    raw: (repo, branch, path) => repo + '/-/git/raw/' + branch + '/' + path,
    page: (repo, branch, path) => repo + '/-/blob/' + branch + '/' + path,
    issues: (repo) => repo + '/-/issues',
    parse: (url) => {
      const match = CNB_RAW.exec(url)
      return match ? { repo: match[1], branch: match[2] } : null
    },
  },
  github: {
    // 统一用 github.com 主域名：/<owner>/<repo>/raw/<branch>/…
    raw: (repo, branch, path) => repo + '/raw/' + branch + '/' + path,
    page: (repo, branch, path) => repo + '/blob/' + branch + '/' + path,
    issues: (repo) => repo + '/issues',
    parse: (url) => {
      const main = GITHUB_RAW.exec(url)
      if (main) return { repo: main[1], branch: main[2] }
      // 兼容旧安装：@updateURL 仍是 raw.githubusercontent.com
      const legacy = GITHUB_LEGACY_RAW.exec(url)
      return legacy ? { repo: 'https://github.com/' + legacy[1], branch: legacy[2] } : null
    },
  },
}

export function normalizeRepo(repo: string): string {
  return String(repo || '').trim().replace(/\/+$/, '').replace(/\.git$/, '')
}

export function createRepo(id: RepoId, repo: string, branch = 'main'): Repo {
  const provider = PROVIDERS[id]
  if (!provider) throw new Error('未知仓库渠道：' + id)
  const base = normalizeRepo(repo)
  if (!base) throw new Error('未配置 ' + id + ' 仓库地址')
  const ref = String(branch || 'main').replace(/^\/+|\/+$/g, '')
  const clean = (path: string) => String(path || '').replace(/^\/+/, '')
  return {
    id,
    label: REPO_LABELS[id],
    brand: REPO_BRANDS[id],
    repo: base,
    branch: ref,
    raw: (path) => provider.raw(base, ref, clean(path)),
    /** main 分支（源码线）raw：assets / 脚本图标等只存在于 main 的资源用它。 */
    sourceRaw: (path) => provider.raw(base, 'main', clean(path)),
    page: (path) => provider.page(base, ref, clean(path)),
    readme: (slug) => provider.page(base, ref, 'scripts/' + slug + '/README.md'),
    issues: () => provider.issues(base),
    artifact: (slug, channel) => provider.raw(base, ref, 'scripts/' + slug + '/' + CHANNEL_FILES[channel]),
  }
}

/** 从 @updateURL / @downloadURL 解析出所属渠道；无法识别时返回 null。 */
export function repoFromUrl(url: string): Repo | null {
  const text = String(url || '').trim()
  if (!text) return null
  for (const id of Object.keys(PROVIDERS) as RepoId[]) {
    const hit = PROVIDERS[id].parse(text)
    if (hit) return createRepo(id, hit.repo, hit.branch)
  }
  return null
}
