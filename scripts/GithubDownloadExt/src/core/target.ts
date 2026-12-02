import { dirOf, hostOf, safeDecode } from '@hutolu/core'
import type { AssetType, Target, Vars } from './types'

export const CANONICAL_ORIGIN = 'https://github.com'

const VARIABLE = /<(file|repo|release)\.([a-z0-9]+)>/gi
const HAS_VARIABLE = /<(?:file|repo|release)\.[a-z0-9]+>/i
/** GitHub 真实页面类型：/raw/ 前缀歧义判定用——seg[2] 命中说明首位 raw 更可能是真实用户名。 */
const PAGE_KINDS = new Set(['blob', 'blame', 'raw', 'tree', 'archive', 'commit', 'releases', 'tags'])
/** 不透明 CDN 目标能安全提供的文件变量（其余变量会拼出错误地址）。 */
const URL_SAFE_FILE_FIELDS = new Set(['url', 'urlenc', 'host', 'name', 'page'])

function blankVars(): Vars {
  return {
    repo: { name: '', owner: '', page: '', branch: '', branchDefault: '', ref: '' },
    release: { tag: '', name: '', page: '' },
    file: { name: '', dir: '', size: '', sha256: '', url: '', urlEnc: '', host: '', path: '', page: '' },
  }
}

/** 任何来源的路径都收敛成 github.com 之后的仓库相对路径。 */
function toRepoPath(value: string): string {
  let path = String(value || '').trim()
  if (/^https?:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname
    } catch {
      /* 保留原值 */
    }
  }
  // 兜底：path 本身又是 https://github.com/... 或 https:/github.com/...
  const inner = /^https?:?\/+(.+)$/i.exec(path)
  if (inner) path = inner[1]
  return path.replace(/^\/+/, '').replace(/^github\.com\//i, '')
}

/** 变量里的下载地址始终是绝对 URL；缺省时用仓库路径补全。 */
function absoluteUrl(value: string, path: string): string {
  const raw = String(value || '').trim()
  if (/^https?:\/\//i.test(raw)) return raw
  if (raw) {
    try {
      return new URL(raw, CANONICAL_ORIGIN).href
    } catch {
      /* 保留原值 */
    }
  }
  return path ? CANONICAL_ORIGIN + '/' + path : ''
}

export function buildVars(data: Partial<Target> & { url?: string }): Vars {
  const vars = blankVars()
  const owner = data.owner || ''
  const repo = data.repo || ''
  const path = toRepoPath(data.path || '')
  const filename = data.filename || ''
  const url = absoluteUrl(data.url || '', path)
  const ref = data.ref || ''
  vars.repo.name = repo
  vars.repo.owner = owner
  vars.repo.page = owner && repo ? CANONICAL_ORIGIN + '/' + owner + '/' + repo : ''
  vars.repo.branch = data.branch || ''
  vars.repo.branchDefault = data.branch || ref || 'HEAD'
  vars.repo.ref = ref
  vars.release.tag = data.tag || ''
  vars.release.name = data.tag || ''
  vars.release.page =
    owner && repo && data.tag ? CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/releases/tag/' + encodeURIComponent(data.tag) : ''
  vars.file.name = filename
  vars.file.dir = data.dirPath ? toRepoPath(data.dirPath) : dirOf(path)
  vars.file.size = ''
  vars.file.sha256 = ''
  vars.file.url = url
  vars.file.urlEnc = url ? encodeURIComponent(url) : ''
  vars.file.host = url ? hostOf(url) : ''
  vars.file.path = path
  vars.file.page = data.pageUrl || ''
  return vars
}

export function deriveTags(template: string): string[] {
  if (/<file\.[a-z]/i.test(template)) return ['release', 'file', 'repo']
  if (/<repo\./i.test(template)) return ['repo']
  return ['release']
}

export function buildUrl(template: string, target: Target | null): string {
  const text = String(template || '')
  if (!target) return text
  if (!HAS_VARIABLE.test(text)) {
    if (target.requiresUrlTemplate) return ''
    const base = text.replace(/\/+$/, '')
    const path = toRepoPath(target.path || '')
    return path ? base + '/' + path : base
  }
  // 不透明 CDN 目标只能用 file.url / file.urlEnc / file.host / file.name / file.page。
  if (target.requiresUrlTemplate) {
    VARIABLE.lastIndex = 0
    const tokens = text.match(VARIABLE) || []
    for (const token of tokens) {
      const [group, field] = token.replace(/[<>]/g, '').toLowerCase().split('.')
      if (group !== 'file' || !URL_SAFE_FILE_FIELDS.has(field)) return ''
    }
  }
  VARIABLE.lastIndex = 0
  let out = text.replace(VARIABLE, (_token, group: string, key: string) => {
    const section = (target.vars as unknown as Record<string, Record<string, string>>)[group.toLowerCase()]
    return section?.[key] || ''
  })
  // 模板把完整 URL 又套在 github.com/ 后面时，收敛为内层 URL，避免重复 origin。
  out = out.replace(/^https?:\/\/github\.com\/(?=https?:\/\/)/i, '')
  out = out.replace(/^https?:\/\/github\.com\/https?:?\/+/i, 'https://')
  return out
}

function templateVars(template: string): string[] {
  return String(template || '').match(/<(file|repo|release)\.([a-z0-9]+)>/gi) || []
}

/** 来源模板用到的变量，当前目标是否都能提供；避免拼出空段/错误 URL。 */
export function sourceUsable(template: string, target: Target | null): boolean {
  if (!target) return true
  const hasPath = !target.requiresUrlTemplate && !!target.path
  const hasUrl = !!target.url || hasPath
  const hasRepo = !!target.owner && !!target.repo
  const hasTag = !!target.tag
  for (const token of templateVars(template)) {
    const [group, field] = token.replace(/[<>]/g, '').toLowerCase().split('.')
    if (group === 'file') {
      if (field === 'url' || field === 'urlenc' || field === 'host' || field === 'page') {
        if (!hasUrl) return false
      } else if (field === 'name') {
        if (!target.filename) return false
      } else if (!hasPath) {
        return false
      }
    } else if (group === 'repo') {
      if (!hasRepo) return false
    } else if (group === 'release') {
      if (field === 'page') {
        if (!hasRepo || !hasTag) return false
      } else if (!hasTag) {
        return false
      }
    }
  }
  return true
}

function makeTarget(
  type: AssetType,
  owner: string,
  repo: string,
  fields: Partial<Target> & { path?: string; filename?: string; url?: string },
): Target {
  const target: Target = {
    type,
    owner,
    repo,
    path: fields.path || '',
    filename: fields.filename || '',
    url: fields.url || '',
    pageUrl: fields.pageUrl || '',
    tag: fields.tag || '',
    branch: fields.branch || '',
    ref: fields.ref || '',
    dirPath: fields.dirPath || '',
    vars: blankVars(),
    requiresUrlTemplate: fields.requiresUrlTemplate,
  }
  target.vars = buildVars(target)
  return target
}

export function releaseAssetTarget(
  owner: string,
  repo: string,
  tag: string,
  asset: { name: string; url: string },
): Target {
  return makeTarget('release', owner, repo, {
    tag,
    ref: tag,
    filename: asset.name,
    path:
      '/' +
      [owner, repo, 'releases', 'download', encodeURIComponent(tag), encodeURIComponent(asset.name)].join('/'),
    url: asset.url,
    pageUrl: releasePageUrl(owner, repo, tag),
  })
}

function releasePageUrl(owner: string, repo: string, tag: string): string {
  return CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/releases/tag/' + encodeURIComponent(tag)
}

/** 发行版 tag 目标：下载兜底为 tag 源码归档；路径里的 ref 按段编码。 */
function releaseTagTarget(owner: string, repo: string, tag: string): Target {
  const encodedTag = tag.split('/').map(encodeURIComponent).join('/')
  return makeTarget('release', owner, repo, {
    tag,
    ref: tag,
    path: '/' + owner + '/' + repo + '/archive/refs/tags/' + encodedTag + '.zip',
    filename: repo + '-' + tag + '.zip',
    url: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/archive/refs/tags/' + encodedTag + '.zip',
    pageUrl: releasePageUrl(owner, repo, tag),
  })
}

/** 单文件目标：path 保持编码（镜像模板可用），filename/dirPath 用解码值供展示。 */
function rawFileTarget(
  owner: string,
  repo: string,
  ref: string,
  filePath: string,
  rawPath: string,
  pageUrl: string,
): Target {
  return makeTarget('file', owner, repo, {
    ref,
    path: rawPath,
    dirPath: dirOf(filePath),
    filename: filePath.split('/').pop() || '',
    url: CANONICAL_ORIGIN + rawPath,
    pageUrl,
  })
}

/** 提交历史查询用的仓库内容路径：单文件取 ref 之后的路径，目录取 dirPath，其余为空。 */
export function contentPath(target: Target | null): string {
  if (!target) return ''
  if (target.type === 'file' && target.owner && target.repo) {
    const prefix = '/' + target.owner + '/' + target.repo + '/raw/' + (target.ref || '') + '/'
    const path = String(target.path || '')
    if (path.startsWith(prefix)) return safeDecode(path.slice(prefix.length))
  }
  if (target.type === 'repo') return String(target.dirPath || '')
  return ''
}

/** 归档路径归一化：`refs/heads|x/` 前缀去掉，去掉扩展名；空则回退 HEAD。 */
function archiveRef(segments: string[]): string {
  const parts = segments.filter(Boolean)
  const trimmed =
    parts[0] === 'refs' && (parts[1] === 'heads' || parts[1] === 'tags') ? parts.slice(2) : parts
  return trimmed.join('/').replace(/\.(zip|tar\.gz|tgz)$/i, '') || 'HEAD'
}

/**
 * 链接解析：按「具体 → 泛化」的顺序挑选预案，命中即返回。
 * 顺序：发行版资产直链 → 最新发行版资产 → 发行版页 → 最新/列表页 →
 *       单文件（blob/blame/raw）→ 目录 → 源码归档 → 提交页 → 仓库根/子页兜底。
 * path/url 一律保留原始编码段；仅展示用字段（filename/dirPath/tag）解码。
 */
export function parseTarget(
  href: string,
  base = typeof location !== 'undefined' ? location.origin : CANONICAL_ORIGIN,
): Target | null {
  if (!href) return null
  let url: URL
  try {
    url = new URL(href, base)
  } catch {
    return null
  }
  if (!/^https?:$/i.test(url.protocol)) return null

  // 归一化重复/嵌套的 GitHub 前缀：
  // https://github.com/https://github.com/...、/https:/github.com/...、/https/github.com/...
  if (/^\/+https?:?\/+(?:www\.)?github\.com\//i.test(url.pathname)) {
    const fixed = url.pathname.replace(/^\/+https?:?\/+/, 'https://') + url.search + url.hash
    const inner = parseTarget(fixed, base)
    if (inner) return inner
  }

  const host = url.hostname.toLowerCase()
  const seg = url.pathname.split('/').filter(Boolean).map(safeDecode)
  // 原始编码段：path/url 一律从这里取，避免解码后重拼破坏 %/#/空格/中文等字符。
  const encodedSeg = url.pathname.split('/').filter(Boolean)

  if (host === 'codeload.github.com') {
    const owner = seg[0] || ''
    const repo = seg[1] || ''
    const format = seg[2] || ''
    if (!owner || !repo || !/^(zip|tar\.gz|tgz)$/i.test(format)) return null
    const ref = archiveRef(seg.slice(3))
    const ext = format === 'zip' ? '.zip' : '.tar.gz'
    return makeTarget('repo', owner, repo, {
      ref,
      path: '/' + owner + '/' + repo + '/archive/' + ref.split('/').map(encodeURIComponent).join('/') + ext,
      filename: repo + '-' + ref + ext,
      url: url.href,
      pageUrl: CANONICAL_ORIGIN + '/' + owner + '/' + repo,
    })
  }

  if (host === 'github.com' || host === 'www.github.com') {
    const owner = seg[0] || ''
    const repo = seg[1] || ''
    if (!owner || !repo) return null

    // 遗留 raw 直链：/raw/<o>/<r>/<ref>/<path>（首位是字面量 raw，不是 owner）。
    // 只有 4 段（/raw/<o>/<r>/<ref>）且 seg[2] 不是真实页面类型时，才按 o/r 仓库根解释，
    // 避免「用户名恰好叫 raw」的真实页面被劫持，也避免无文件名的 raw 链接落进兜底变成错误目标。
    if (owner === 'raw' && seg[2] && seg[3]) {
      if (encodedSeg.length > 4) {
        const filePath = seg.slice(4).join('/')
        const rawPath = '/' + [encodedSeg[1], encodedSeg[2], 'raw', ...encodedSeg.slice(3)].join('/')
        return rawFileTarget(seg[1] || '', seg[2] || '', seg[3] || '', filePath, rawPath, url.href)
      }
      if (!PAGE_KINDS.has(seg[2])) {
        return makeTarget('repo', seg[1], seg[2], {
          ref: 'HEAD',
          path: '/' + seg[1] + '/' + seg[2] + '/archive/HEAD.zip',
          filename: seg[2] + '.zip',
          url: CANONICAL_ORIGIN + '/' + seg[1] + '/' + seg[2] + '/archive/HEAD.zip',
          pageUrl: CANONICAL_ORIGIN + '/' + seg[1] + '/' + seg[2],
        })
      }
    }

    const kind = seg[2] || ''
    const rest = seg.slice(3)

    // 1. 发行版资产直链：/releases/download/<tag>/<file>；缺文件名时按 tag 页处理
    if (kind === 'releases' && rest[0] === 'download' && rest[1]) {
      const tag = rest[1]
      if (rest.length === 2) return releaseTagTarget(owner, repo, tag)
      const filename = rest.slice(2).join('/')
      return makeTarget('release', owner, repo, {
        tag,
        filename,
        path: url.pathname,
        url: url.href,
        pageUrl: releasePageUrl(owner, repo, tag),
      })
    }

    // 2. 最新发行版资产直链：/releases/latest/download/<file>
    if (kind === 'releases' && rest[0] === 'latest' && rest[1] === 'download' && rest[2]) {
      return makeTarget('release', owner, repo, {
        tag: '',
        filename: rest.slice(2).join('/'),
        path: url.pathname,
        url: url.href,
        pageUrl: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/releases/latest',
      })
    }

    // 3. 具体发行版页：/releases/tag/<tag>（保留 tag 源码归档兜底）
    if (kind === 'releases' && rest[0] === 'tag' && rest[1]) {
      return releaseTagTarget(owner, repo, rest.slice(1).join('/'))
    }

    // 4. 最新发行版页：/releases/latest
    if (kind === 'releases' && rest[0] === 'latest') {
      return makeTarget('release', owner, repo, {
        path: '/' + owner + '/' + repo + '/archive/HEAD.zip',
        filename: repo + '.zip',
        url: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/archive/HEAD.zip',
        pageUrl: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/releases/latest',
      })
    }

    // 5. 发行版列表页：/releases。具体形态（download/latest/tag 及不完整形态）已在上面各分支返回，
    //    走到这里说明是列表本身或未知子页（如 /releases/<id>），按列表目标处理比落仓库根兜底更贴近原页。
    if (kind === 'releases') {
      return makeTarget('release', owner, repo, {
        path: '/' + owner + '/' + repo + '/archive/HEAD.zip',
        filename: repo + '.zip',
        url: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/archive/HEAD.zip',
        pageUrl: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/releases',
      })
    }

    // 6. 单文件：/blob|blame|raw/<ref>/<path>
    if ((kind === 'blob' || kind === 'blame' || kind === 'raw') && rest[0] && rest.length > 1) {
      const ref = rest[0]
      const filePath = rest.slice(1).join('/')
      const rawPath = '/' + [encodedSeg[0], encodedSeg[1], 'raw', ...encodedSeg.slice(3)].join('/')
      return rawFileTarget(owner, repo, ref, filePath, rawPath, url.href)
    }

    // 7. 目录：/tree/<ref>/<dir>。GitHub 不支持只下载子目录，子目录目标仅用于展示与打包，
    //    卡片名直接用目录名；整仓归档地址保留给目录作用域打包用。
    if (kind === 'tree' && rest[0]) {
      const ref = rest[0]
      const dirPath = rest.slice(1).join('/')
      const encodedRef = ref.split('/').map(encodeURIComponent).join('/')
      const dirName = dirPath.split('/').pop() || ''
      return makeTarget('repo', owner, repo, {
        ref,
        path: '/' + owner + '/' + repo + '/archive/' + encodedRef + '.zip',
        dirPath,
        filename: dirName || repo + '-' + ref + '.zip',
        url: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/archive/' + encodedRef + '.zip',
        pageUrl: url.href,
      })
    }

    // 8. 源码归档：/archive/refs/heads|tags/<ref>.zip 或 /archive/<ref>.zip
    if (kind === 'archive') {
      const ref = archiveRef(rest)
      return makeTarget('repo', owner, repo, {
        ref,
        path: url.pathname,
        filename: repo + '-' + ref + '.zip',
        url: url.href,
        pageUrl: CANONICAL_ORIGIN + '/' + owner + '/' + repo,
      })
    }

    // 9. 提交页：/commit/<sha> → 该提交的源码归档
    if (kind === 'commit' && rest[0]) {
      const sha = rest[0]
      return makeTarget('repo', owner, repo, {
        ref: sha,
        path: '/' + owner + '/' + repo + '/archive/' + sha + '.zip',
        filename: repo + '-' + sha + '.zip',
        url: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/archive/' + sha + '.zip',
        pageUrl: url.href,
      })
    }

    // 10. 其它仓库子页 / 仓库根：整仓 HEAD 归档
    return makeTarget('repo', owner, repo, {
      ref: 'HEAD',
      path: '/' + owner + '/' + repo + '/archive/HEAD.zip',
      filename: repo + '.zip',
      url: CANONICAL_ORIGIN + '/' + owner + '/' + repo + '/archive/HEAD.zip',
      pageUrl: url.href,
    })
  }

  if (host === 'gist.githubusercontent.com') {
    return makeTarget('file', '', '', {
      path: url.pathname,
      filename: url.pathname.split('/').pop() || '',
      url: url.href,
      pageUrl: url.href,
      requiresUrlTemplate: true,
    })
  }

  if (host === 'raw.githubusercontent.com') {
    const owner = seg[0] || ''
    const repo = seg[1] || ''
    const ref = seg[2] || ''
    const filePath = seg.slice(3).join('/')
    return makeTarget('file', owner, repo, {
      ref,
      path: '/' + [encodedSeg[0], encodedSeg[1], 'raw', ...encodedSeg.slice(2)].join('/'),
      dirPath: dirOf(filePath),
      filename: filePath.split('/').pop() || '',
      url: url.href,
      pageUrl: url.href,
    })
  }

  if (/^(objects|release-assets)\.githubusercontent\.com$/.test(host)) {
    return makeTarget('file', '', '', {
      path: url.pathname,
      filename: url.pathname.split('/').pop() || '',
      url: url.href,
      pageUrl: url.href,
      requiresUrlTemplate: true,
    })
  }

  return null
}

export function targetLabel(target: Target | null): string {
  if (!target) return '未识别到内容'
  if (target.filename) return target.filename
  if (target.owner && target.repo) return target.owner + '/' + target.repo
  return '未识别到内容'
}
