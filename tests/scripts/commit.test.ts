import { describe, expect, test } from 'bun:test'
import {
  commitFromApi,
  commitFromItem,
  commitsApiUrl,
  commitsFromHtml,
  commitsPageUrl,
} from '../../scripts/GithubDownloadExt/src/core/commit'
import { parseTarget } from '../../scripts/GithubDownloadExt/src/core/target'

const BASE = 'https://github.com'

describe('commitsPageUrl', () => {
  test('单文件带内容路径', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/src/app/main.ts', BASE)!
    expect(commitsPageUrl(target)).toBe('https://github.com/microsoft/vscode/commits/main/src/app/main.ts')
  })

  test('目录带内容路径，整仓只带 ref', () => {
    const dir = parseTarget('https://github.com/microsoft/vscode/tree/main/src', BASE)!
    expect(commitsPageUrl(dir)).toBe('https://github.com/microsoft/vscode/commits/main/src')
    const repo = parseTarget('https://github.com/microsoft/vscode', BASE)!
    expect(commitsPageUrl(repo)).toBe('https://github.com/microsoft/vscode/commits/HEAD')
  })

  test('发行版取 tag 指向的提交', () => {
    const release = parseTarget('https://github.com/junegunn/fzf/releases/tag/v0.75.0', BASE)!
    expect(commitsPageUrl(release)).toBe('https://github.com/junegunn/fzf/commits/v0.75.0')
  })

  test('编码文件名重新按段编码', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/docs/%E4%B8%AD%E6%96%87%20%E5%90%8D.md', BASE)!
    expect(commitsPageUrl(target)).toBe(
      'https://github.com/microsoft/vscode/commits/main/docs/%E4%B8%AD%E6%96%87%20%E5%90%8D.md',
    )
  })
})

describe('commitsApiUrl', () => {
  test('单文件带 path 与 sha', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/src/app/main.ts', BASE)!
    expect(commitsApiUrl(target)).toBe(
      'https://api.github.com/repos/microsoft/vscode/commits?per_page=1&sha=main&path=src%2Fapp%2Fmain.ts',
    )
  })

  test('整仓只带 sha，发行版带 tag', () => {
    const repo = parseTarget('https://github.com/microsoft/vscode', BASE)!
    expect(commitsApiUrl(repo)).toBe('https://api.github.com/repos/microsoft/vscode/commits?per_page=1&sha=HEAD')
    const release = parseTarget('https://github.com/junegunn/fzf/releases/tag/v0.75.0', BASE)!
    expect(commitsApiUrl(release)).toBe('https://api.github.com/repos/junegunn/fzf/commits?per_page=1&sha=v0.75.0')
  })

  test('API path 参数是解码后的内容路径', () => {
    const target = parseTarget('https://github.com/microsoft/vscode/blob/main/docs/%E4%B8%AD%E6%96%87.md', BASE)!
    expect(commitsApiUrl(target)).toBe(
      'https://api.github.com/repos/microsoft/vscode/commits?per_page=1&sha=main&path=docs%2F%E4%B8%AD%E6%96%87.md',
    )
  })
})

describe('commitFromItem', () => {
  test('API 形状（sha / commit.message / author.login）', () => {
    const info = commitFromItem({
      sha: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      html_url: 'https://github.com/microsoft/vscode/commit/bbbb',
      commit: { message: 'feat: 新增提交信息\n\n正文', author: { name: 'hutolu', date: '2026-11-28T08:00:00Z' } },
      author: { login: 'hutolu' },
    })
    expect(info).not.toBeNull()
    expect(info!.sha).toBe('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb')
    expect(info!.message).toBe('feat: 新增提交信息')
    expect(info!.author).toBe('hutolu')
    expect(info!.date).toBe('2026-11-28T08:00:00Z')
    expect(info!.url).toBe('https://github.com/microsoft/vscode/commit/bbbb')
  })

  test('页面 embeddedData 形状（oid / messageHeadline / author.name）', () => {
    const info = commitFromItem({
      oid: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      messageHeadline: 'fix: 处理空目录',
      author: { name: 'Hu Tolu', user: { login: 'hutolu' } },
      committedDate: '2026-11-27T10:20:30Z',
    })
    expect(info).not.toBeNull()
    expect(info!.sha).toBe('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
    expect(info!.message).toBe('fix: 处理空目录')
    expect(info!.author).toBe('hutolu')
    expect(info!.date).toBe('2026-11-27T10:20:30Z')
  })

  test('非提交对象返回 null', () => {
    expect(commitFromItem({ oid: 'not-a-sha', message: 'x' })).toBeNull()
    expect(commitFromItem({})).toBeNull()
  })
})

describe('commitsFromHtml', () => {
  const HTML_PAGE = [
    '<!doctype html><html><head><title>Commits · microsoft/vscode</title></head><body>',
    '<script type="application/json" data-target="react-app.embeddedData">',
    '{"payload":{"ref":"main","commitCount":42,"commits":[',
    '{"oid":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","messageHeadline":"fix: 处理空目录",',
    '"author":{"name":"Hu Tolu","user":{"login":"hutolu"}},"committedDate":"2026-11-27T10:20:30Z"}]}}',
    '</script></body></html>',
  ].join('')

  test('解析 embeddedData 里的最新提交', () => {
    const info = commitsFromHtml(HTML_PAGE)
    expect(info).not.toBeNull()
    expect(info!.sha).toBe('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
    expect(info!.message).toBe('fix: 处理空目录')
    expect(info!.author).toBe('hutolu')
    expect(info!.date).toBe('2026-11-27T10:20:30Z')
  })

  test('登录页与无效 HTML 返回 null（走 API 兜底）', () => {
    expect(commitsFromHtml('<html><title>Sign in to GitHub</title></html>')).toBeNull()
    expect(commitsFromHtml('<html><body>not a commits page</body></html>')).toBeNull()
    expect(commitsFromHtml('')).toBeNull()
  })

  test('跳过只有 oid/日期的残缺对象，挑带消息的提交', () => {
    const html = [
      '<script type="application/json">',
      '{"payload":{"preload":{"commit":{"oid":"cccccccccccccccccccccccccccccccccccccccc","committedDate":"2026-11-28T00:00:00Z"}}},',
      '"commits":[{"oid":"dddddddddddddddddddddddddddddddddddddddd","messageHeadline":"feat: 真正的提交"}]}',
      '</script>',
    ].join('')
    const info = commitsFromHtml(html)
    expect(info?.sha).toBe('dddddddddddddddddddddddddddddddddddddddd')
    expect(info?.message).toBe('feat: 真正的提交')
  })

  test('页内全是残缺对象时返回 null（走 API 兜底）', () => {
    const html = '<script type="application/json">{"payload":{"commit":{"oid":"cccccccccccccccccccccccccccccccccccccccc","committedDate":"2026-11-28T00:00:00Z"}}}</script>'
    expect(commitsFromHtml(html)).toBeNull()
  })
})

describe('commitFromApi', () => {
  test('数组首条映射', () => {
    const info = commitFromApi([
      { sha: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', commit: { message: 'chore: sync' } },
      { sha: 'cccccccccccccccccccccccccccccccccccccccc' },
    ])
    expect(info?.sha).toBe('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb')
    expect(info?.message).toBe('chore: sync')
  })

  test('空数组与非数组返回 null', () => {
    expect(commitFromApi([])).toBeNull()
    expect(commitFromApi({ message: 'nope' })).toBeNull()
    expect(commitFromApi(null)).toBeNull()
  })
})
