import { describe, expect, test } from 'bun:test'
import {
  buildUrl,
  contentPath,
  deriveTags,
  parseTarget,
  releaseAssetTarget,
  sourceUsable,
} from '../../scripts/GithubDownloadExt/src/core/target'

const BASE = 'https://github.com'

describe('parseTarget', () => {
  test('Release 资产', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/releases/download/1.0.0/test.zip', BASE)
    expect(target?.type).toBe('release')
    expect(target?.owner).toBe('microsoft')
    expect(target?.repo).toBe('vscode')
    expect(target?.tag).toBe('1.0.0')
    expect(target?.filename).toBe('test.zip')
  })

  test('Blob 页面转 raw 单文件', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/package.json', BASE)
    expect(target?.type).toBe('file')
    expect(target?.filename).toBe('package.json')
    expect(target?.url).toBe('https://github.com/microsoft/vscode/raw/main/package.json')
  })

  test('目录页转整仓归档', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/tree/main/src', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.dirPath).toBe('src')
    expect(target?.filename).toBe('src')
    expect(target?.url).toBe('https://github.com/microsoft/vscode/archive/main.zip')
  })

  test('tree 根路径是整仓归档而不是目录', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/tree/main', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.dirPath).toBe('')
    expect(target?.filename).toBe('vscode-main.zip')
  })

  test('仓库根归档', () => {
    const target = parseTarget('https://github.com/microsoft/vscode', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.url).toBe('https://github.com/microsoft/vscode/archive/HEAD.zip')
  })

  test('Release 标签页解析为发行版，保留 tag 归档兜底', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/releases/tag/v0.75.0', BASE)
    expect(target?.type).toBe('release')
    expect(target?.tag).toBe('v0.75.0')
    expect(target?.url).toBe('https://github.com/junegunn/fzf/archive/refs/tags/v0.75.0.zip')
    expect(target?.pageUrl).toBe('https://github.com/junegunn/fzf/releases/tag/v0.75.0')
  })

  test('Release 最新页解析为发行版', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/releases/latest', BASE)
    expect(target?.type).toBe('release')
    expect(target?.tag).toBe('')
    expect(target?.url).toBe('https://github.com/junegunn/fzf/archive/HEAD.zip')
  })

  test('仓库子页面回落到整仓归档', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/issues', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.url).toBe('https://github.com/junegunn/fzf/archive/HEAD.zip')
  })

  test('最新发行版资产直链优先于 latest 归档', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/releases/latest/download/fzf.tar.gz', BASE)
    expect(target?.type).toBe('release')
    expect(target?.tag).toBe('')
    expect(target?.filename).toBe('fzf.tar.gz')
    expect(target?.url).toBe('https://github.com/junegunn/fzf/releases/latest/download/fzf.tar.gz')
  })

  test('refs/heads 归档识别真实 ref', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/archive/refs/heads/master.zip', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.ref).toBe('master')
    expect(target?.filename).toBe('fzf-master.zip')
  })

  test('refs/tags 归档去掉扩展名', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/archive/refs/tags/v0.75.0.tar.gz', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.ref).toBe('v0.75.0')
  })

  test('codeload 归档地址', () => {
    const target = parseTarget('https://codeload.github.com/junegunn/fzf/zip/refs/heads/master', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.ref).toBe('master')
    expect(target?.url).toBe('https://codeload.github.com/junegunn/fzf/zip/refs/heads/master')
  })

  test('发行版列表页进入发行版上下文', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/releases', BASE)
    expect(target?.type).toBe('release')
    expect(target?.pageUrl).toBe('https://github.com/junegunn/fzf/releases')
  })

  test('提交页解析为该提交的源码归档', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/commit/abc1234', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.ref).toBe('abc1234')
    expect(target?.url).toBe('https://github.com/junegunn/fzf/archive/abc1234.zip')
  })

  test('Blame 页解析为单文件', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/README.md'.replace('/blob/', '/blame/'), BASE)
    expect(target?.type).toBe('file')
    expect(target?.ref).toBe('main')
    expect(target?.filename).toBe('README.md')
    expect(target?.url).toBe('https://github.com/microsoft/vscode/raw/main/README.md')
  })

  test('遗留 raw 直链（github.com/raw/<o>/<r>/<ref>/<path>）', () => {
    const target = parseTarget('https://github.com/raw/microsoft/vscode/main/package.json', BASE)
    expect(target?.type).toBe('file')
    expect(target?.owner).toBe('microsoft')
    expect(target?.repo).toBe('vscode')
    expect(target?.ref).toBe('main')
    expect(target?.filename).toBe('package.json')
    expect(target?.url).toBe('https://github.com/microsoft/vscode/raw/main/package.json')
  })

  test('遗留 raw 直链缺文件名（4 段）按 o/r 仓库根处理，不再落 raw-owner 兜底', () => {
    const target = parseTarget('https://github.com/raw/microsoft/vscode/main', BASE)
    expect(target?.type).toBe('repo')
    expect(target?.owner).toBe('microsoft')
    expect(target?.repo).toBe('vscode')
    expect(target?.url).toBe('https://github.com/microsoft/vscode/archive/HEAD.zip')
  })

  test('raw 为真实用户名时不被遗留分支劫持（seg[2] 是页面类型）', () => {
    const target = parseTarget('https://github.com/raw/some-repo/releases', BASE)
    expect(target?.type).toBe('release')
    expect(target?.owner).toBe('raw')
    expect(target?.repo).toBe('some-repo')
    expect(target?.pageUrl).toBe('https://github.com/raw/some-repo/releases')
  })

  test('/releases/<未知子页> 归发行版列表目标而不是仓库根兜底', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/releases/3', BASE)
    expect(target?.type).toBe('release')
    expect(target?.owner).toBe('junegunn')
    expect(target?.repo).toBe('fzf')
    expect(target?.pageUrl).toBe('https://github.com/junegunn/fzf/releases')
    expect(target?.url).toBe('https://github.com/junegunn/fzf/archive/HEAD.zip')
  })

  test('编码 / 中文文件名保留原始编码路径', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/docs/%E4%B8%AD%E6%96%87%20%E5%90%8D.md', BASE)!
    expect(target.type).toBe('file')
    expect(target.filename).toBe('中文 名.md')
    expect(target.path).toBe('/microsoft/vscode/raw/main/docs/%E4%B8%AD%E6%96%87%20%E5%90%8D.md')
    expect(target.url).toBe('https://github.com/microsoft/vscode/raw/main/docs/%E4%B8%AD%E6%96%87%20%E5%90%8D.md')
  })

  test('井号类特殊字符不破坏地址（URL 已编码）', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/a%23b.md', BASE)!
    expect(target.filename).toBe('a#b.md')
    expect(target.path).toBe('/microsoft/vscode/raw/main/a%23b.md')
  })

  test('Release 资产直链缺文件名时按 tag 页处理', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/releases/download/v0.75.0/', BASE)
    expect(target?.type).toBe('release')
    expect(target?.tag).toBe('v0.75.0')
    expect(target?.url).toBe('https://github.com/junegunn/fzf/archive/refs/tags/v0.75.0.zip')
  })

  test('空 tag 页归入发行版列表上下文', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/releases/tag/', BASE)
    expect(target?.type).toBe('release')
    expect(target?.pageUrl).toBe('https://github.com/junegunn/fzf/releases')
  })

  test('tree 页 ref 含特殊字符时归档地址按段编码', () => {
    const target = parseTarget('https://github.com/junegunn/fzf/tree/release%2Fv1/src', BASE)!
    expect(target.ref).toBe('release/v1')
    expect(target.dirPath).toBe('src')
    expect(target.url).toBe('https://github.com/junegunn/fzf/archive/release/v1.zip')
    expect(target.path).toBe('/junegunn/fzf/archive/release/v1.zip')
  })

  test('嵌套前缀归一化保留 query', () => {
    const target = parseTarget(
      'https://github.com/https://github.com/microsoft/vscode/blob/main/package.json?plain=1',
      BASE,
    )
    expect(target?.type).toBe('file')
    expect(target?.filename).toBe('package.json')
  })
})

describe('contentPath', () => {
  test('单文件取 ref 之后的内容路径', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/src/app/main.ts', BASE)!
    expect(contentPath(target)).toBe('src/app/main.ts')
  })

  test('目录取 dirPath，整仓与发行版为空', () => {
    const dir = parseTarget('https://github.com/microsoft/vscode/tree/main/src', BASE)!
    expect(contentPath(dir)).toBe('src')
    const repo = parseTarget('https://github.com/microsoft/vscode', BASE)!
    expect(contentPath(repo)).toBe('')
    const release = parseTarget('https://github.com/microsoft/vscode/releases/tag/1.0.0', BASE)!
    expect(contentPath(release)).toBe('')
  })

  test('编码文件名解码后返回真实路径', () => {
    const target = parseTarget('https://raw.githubusercontent.com/microsoft/vscode/main/docs/%E4%B8%AD%E6%96%87.md', BASE)!
    expect(contentPath(target)).toBe('docs/中文.md')
  })
})

describe('releaseAssetTarget', () => {
  test('生成发行版资产目标', () => {
    const url = 'https://github.com/junegunn/fzf/releases/download/v0.75.0/fzf-0.75.0-linux_amd64.tar.gz'
    const target = releaseAssetTarget('junegunn', 'fzf', 'v0.75.0', {
      name: 'fzf-0.75.0-linux_amd64.tar.gz',
      url,
    })
    expect(target.type).toBe('release')
    expect(target.tag).toBe('v0.75.0')
    expect(target.filename).toBe('fzf-0.75.0-linux_amd64.tar.gz')
    expect(target.url).toBe(url)
    expect(target.path).toBe('/junegunn/fzf/releases/download/v0.75.0/fzf-0.75.0-linux_amd64.tar.gz')
    expect(target.pageUrl).toBe('https://github.com/junegunn/fzf/releases/tag/v0.75.0')
    expect(target.vars.file.name).toBe('fzf-0.75.0-linux_amd64.tar.gz')
  })

  test('tag / 文件名含特殊字符时 path 按段编码', () => {
    const target = releaseAssetTarget('junegunn', 'fzf', 'v 1.0', {
      name: '中 文.zip',
      url: 'https://github.com/junegunn/fzf/releases/download/v%201.0/%E4%B8%AD%20%E6%96%87.zip',
    })
    expect(target.path).toBe('/junegunn/fzf/releases/download/v%201.0/%E4%B8%AD%20%E6%96%87.zip')
    expect(target.filename).toBe('中 文.zip')
  })
})

describe('buildUrl', () => {
  test('替换 file.url', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/releases/download/1.0.0/test.zip', BASE)
    expect(buildUrl('https://gh/<file.url>', target)).toBe(
      'https://gh/https://github.com/microsoft/vscode/releases/download/1.0.0/test.zip',
    )
  })

  test('无变量模板拼接 path', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/package.json', BASE)
    expect(buildUrl('https://gh-proxy/', target)).toBe('https://gh-proxy/microsoft/vscode/raw/main/package.json')
  })
})

test('deriveTags', () => {
  expect(deriveTags('https://gh/<file.url>')).toEqual(['release', 'file', 'repo'])
  expect(deriveTags('https://gh/<repo.name>')).toEqual(['repo'])
  expect(deriveTags('https://gh/<release.tag>')).toEqual(['release'])
})

describe('URL 归一化与变量', () => {
  test('重复 GitHub 前缀归一化', () => {
    const target = parseTarget(
      'https://github.com/https://github.com/PowerShell/PowerShell/releases/download/v7.7.0/a.zip',
      BASE,
    )
    expect(target?.owner).toBe('PowerShell')
    expect(target?.repo).toBe('PowerShell')
    expect(target?.tag).toBe('v7.7.0')
    expect(target?.filename).toBe('a.zip')
    expect(target?.vars.file.path).toBe('PowerShell/PowerShell/releases/download/v7.7.0/a.zip')
    expect(target?.vars.file.url).toBe(
      'https://github.com/PowerShell/PowerShell/releases/download/v7.7.0/a.zip',
    )
  })

  test('单斜杠 / 无冒号前缀同样归一', () => {
    for (const href of [
      'https://github.com/https:/github.com/junegunn/fzf/releases/download/v0.75.0/fzf.tar.gz',
      'https://github.com/https/github.com/junegunn/fzf/releases/download/v0.75.0/fzf.tar.gz',
    ]) {
      const target = parseTarget(href, BASE)
      expect(target?.owner).toBe('junegunn')
      expect(target?.repo).toBe('fzf')
      expect(target?.tag).toBe('v0.75.0')
    }
  })

  test('完整 URL 套在 github.com 后不重复 origin', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/releases/download/1.0.0/test.zip', BASE)!
    expect(buildUrl('https://github.com/<file.url>', target)).toBe(
      'https://github.com/microsoft/vscode/releases/download/1.0.0/test.zip',
    )
    expect(buildUrl('https://gh/<file.url>', target)).toBe(
      'https://gh/https://github.com/microsoft/vscode/releases/download/1.0.0/test.zip',
    )
  })

  test('不透明 CDN 只允许完整地址变量', () => {
    const target = parseTarget(
      'https://release-assets.githubusercontent.com/github-production-release-asset/1/2/3',
      BASE,
    )!
    expect(target.requiresUrlTemplate).toBe(true)
    expect(buildUrl('https://gh/<file.path>', target)).toBe('')
    expect(buildUrl('https://gh/<file.url>', target)).toBe(
      'https://gh/https://release-assets.githubusercontent.com/github-production-release-asset/1/2/3',
    )
  })

  test('raw 目标 file.path 是 github raw 路径', () => {
    const target = parseTarget('https://raw.githubusercontent.com/microsoft/vscode/main/package.json', BASE)!
    expect(target.vars.file.path).toBe('microsoft/vscode/raw/main/package.json')
    expect(buildUrl('https://github.com/<file.path>', target)).toBe(
      'https://github.com/microsoft/vscode/raw/main/package.json',
    )
  })

  test('codeload 目标 file.path 是归档路径', () => {
    const target = parseTarget('https://codeload.github.com/junegunn/fzf/zip/refs/heads/master', BASE)!
    expect(target.vars.file.path).toBe('junegunn/fzf/archive/master.zip')
  })

  test('gist raw 只允许完整地址模板', () => {
    const target = parseTarget('https://gist.githubusercontent.com/user/abc/raw/123/file.txt', BASE)!
    expect(target.requiresUrlTemplate).toBe(true)
    expect(buildUrl('https://gh/<file.path>', target)).toBe('')
  })

  test('sourceUsable 按目标能力过滤', () => {
    const release = parseTarget('https://github.com/microsoft/vscode/releases/download/1.0.0/test.zip', BASE)!
    expect(sourceUsable('https://gh/<file.url>', release)).toBe(true)
    expect(sourceUsable('https://gh/<file.path>', release)).toBe(true)
    expect(sourceUsable('https://gh/<repo.name>', release)).toBe(true)

    const latest = parseTarget('https://github.com/microsoft/vscode/releases/latest/download/test.zip', BASE)!
    expect(latest.tag).toBe('')
    expect(sourceUsable('https://gh/<release.tag>', latest)).toBe(false)
    expect(sourceUsable('https://gh/<file.url>', latest)).toBe(true)

    const opaque = parseTarget('https://release-assets.githubusercontent.com/1/2/3', BASE)!
    expect(sourceUsable('https://gh/<file.path>', opaque)).toBe(false)
    expect(sourceUsable('https://gh/<file.url>', opaque)).toBe(true)
  })
})
