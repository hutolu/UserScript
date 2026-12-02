import { describe, expect, test } from 'bun:test'
import {
  dirFileKey,
  fileTargetOf,
  parseTreeApi,
  subdirTarget,
  treeApiUrl,
  treeStrategy,
} from '../../scripts/GithubDownloadExt/src/core/dirTree'
import { parseTarget } from '../../scripts/GithubDownloadExt/src/core/target'

const DIR = parseTarget('https://github.com/microsoft/vscode/tree/main/src')!

const API_BODY = {
  sha: 'root-sha',
  truncated: false,
  tree: [
    { path: 'src', mode: '040000', type: 'tree', sha: 't1' },
    { path: 'src/main.ts', mode: '100644', type: 'blob', size: 2048, sha: 'a' },
    { path: 'src/lib/index.ts', mode: '100644', type: 'blob', size: 512, sha: 'b' },
    { path: 'src/deep/nested.ts', mode: '100644', type: 'blob', size: 64, sha: 'c' },
    { path: 'src/vendor', mode: '160000', type: 'commit', sha: 'd' },
    { path: 'src/link.ts', mode: '120000', type: 'blob', size: 32, sha: 'e' },
    { path: 'outside.txt', mode: '100644', type: 'blob', size: 10, sha: 'f' },
  ],
}

describe('dirTree', () => {
  test('builds the recursive trees API url with encoded ref', () => {
    expect(treeApiUrl(DIR)).toBe(
      'https://api.github.com/repos/microsoft/vscode/git/trees/main?recursive=1',
    )
    const tag = parseTarget('https://github.com/junegunn/fzf/tree/release%2Fv1/src')!
    expect(treeApiUrl(tag)).toBe(
      'https://api.github.com/repos/junegunn/fzf/git/trees/release%2Fv1?recursive=1',
    )
  })

  test('parses subtree relative paths and skips submodules/symlinks', () => {
    const parsed = parseTreeApi(API_BODY, 'src')!
    expect(parsed.files).toEqual([
      { path: 'deep/nested.ts', size: 64 },
      { path: 'lib/index.ts', size: 512 },
      { path: 'main.ts', size: 2048 },
    ])
    expect(parsed.skipped).toEqual([
      { path: 'link.ts', reason: 'symlink' },
      { path: 'vendor', reason: 'submodule' },
    ])
    expect(parsed.truncated).toBe(false)
    expect(parsed.via).toBe('api')
  })

  test('root listing keeps every blob', () => {
    const parsed = parseTreeApi(API_BODY, '')!
    expect(parsed.files.map((item) => item.path)).toEqual([
      'outside.txt',
      'src/deep/nested.ts',
      'src/lib/index.ts',
      'src/main.ts',
    ])
    expect(parsed.skipped.map((item) => item.path)).toEqual(['src/link.ts', 'src/vendor'])
  })

  test('rejects unusable payloads and reports strategy', () => {
    expect(parseTreeApi(null, 'src')).toBeNull()
    expect(parseTreeApi({}, 'src')).toBeNull()
    expect(treeStrategy(null)).toBe('html')
    expect(treeStrategy(parseTreeApi(API_BODY, 'nope'))).toBe('api-empty')
    expect(treeStrategy(parseTreeApi({ ...API_BODY, truncated: true }, 'src'))).toBe('api-truncated')
    expect(treeStrategy(parseTreeApi(API_BODY, 'src'))).toBe('api')
  })

  test('subdir targets clear pageUrl and normalize the path', () => {
    const child = subdirTarget(DIR, '/lib/deep/')
    expect(child.pageUrl).toBe('')
    expect(child.dirPath).toBe('lib/deep')
    expect(child.owner).toBe('microsoft')
    expect(child.repo).toBe('vscode')
    expect(child.ref).toBe('main')
  })

  test('builds per-file raw targets inside the directory', () => {
    const file = fileTargetOf(DIR, 'lib/index.ts')!
    expect(file.type).toBe('file')
    expect(file.filename).toBe('index.ts')
    expect(file.path).toBe('/microsoft/vscode/raw/main/src/lib/index.ts')
    expect(file.url).toBe('https://github.com/microsoft/vscode/raw/main/src/lib/index.ts')
    expect(file.vars.file.dir).toBe('src/lib')
    expect(fileTargetOf(DIR, '')).toBeNull()
  })

  test('cache key includes owner/repo/ref/dir', () => {
    expect(dirFileKey('a', 'b', 'main', '/src/')).toBe('a\u0000b\u0000main\u0000src')
    expect(dirFileKey('a', 'b', '', '')).toBe('a\u0000b\u0000HEAD\u0000')
  })
})