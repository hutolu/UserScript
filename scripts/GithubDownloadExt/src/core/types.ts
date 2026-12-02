import type { DownloadMode } from '@hutolu/core'

export type AssetType = 'release' | 'file' | 'dir' | 'repo'
export type SourceMode = 'download' | 'redirect'

export type SourceTemplate = {
  title: string
  host: string
  url: string
  disabled: boolean
  type: string[]
  /** 内置源的默认模式；用户可在整理页覆盖（存 prefs.modes）。 */
  mode?: SourceMode
}

export type Vars = {
  repo: { name: string; owner: string; page: string; branch: string; branchDefault: string; ref: string }
  release: { tag: string; name: string; page: string }
  file: {
    name: string
    dir: string
    size: string
    sha256: string
    url: string
    urlEnc: string
    host: string
    path: string
    page: string
  }
}

export type Target = {
  type: AssetType
  owner: string
  repo: string
  path: string
  filename: string
  url: string
  pageUrl: string
  tag: string
  branch: string
  ref: string
  dirPath: string
  vars: Vars
  requiresUrlTemplate?: boolean
}

export type Prefs = {
  custom: SourceTemplate[]
  removed: string[]
  disabled: string[]
  seeded: boolean
  tags: Record<string, string[]>
  modes: Record<string, SourceMode>
  titles: Record<string, string>
  urls: Record<string, string>
  channel: string
  settings: { probes: Record<string, string>; downloadPlans: Record<AssetType, DownloadMode[]> }
}

export type SourceItem = SourceTemplate & {
  template: string
  mode: SourceMode
  tags: string[]
  custom: boolean
  removed: boolean
  disabled: boolean
}

export type LatencyValue = number | 'ok' | 'error' | 'timeout'

export type ReleaseAsset = {
  name: string
  size: number
  url: string
}

export type ReleaseInfo = {
  tag: string
  name: string
  publishedAt: string
  prerelease: boolean
  latest: boolean
  pageUrl: string
  assets: ReleaseAsset[]
}

/** 与当前目标相关的最新提交（单文件/目录=该内容最新提交，整仓/发行版=仓库或 tag 的最新提交）。 */
export type CommitInfo = {
  sha: string
  message: string
  author: string
  date: string
  url: string
}
