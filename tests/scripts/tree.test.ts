import { describe, expect, test } from 'bun:test'
import { parseTarget } from '../../scripts/GithubDownloadExt/src/core/target'
import { parseTreeHtml, rawFileUrl, treePageUrl } from '../../scripts/GithubDownloadExt/src/core/tree'

const target = parseTarget('https://github.com/microsoft/vscode/tree/main/src')!
const jsonHtml = `<html><body>
<script type="application/json">${JSON.stringify({
  tree: {
    items: [
      { name: 'typings', path: 'src/typings', contentType: 'directory' },
      { name: 'vs', path: 'src/vs', contentType: 'directory' },
      { name: 'bootstrap-cli.ts', path: 'src/bootstrap-cli.ts', contentType: 'file' },
      { name: 'cli.ts', path: 'src/cli.ts', contentType: 'file' },
      { name: 'root.ts', path: 'root.ts', contentType: 'file' },
    ],
    totalCount: 5,
  },
})}</script>
</body></html>`

const anchorHtml = `<html><body>
<a href="/microsoft/vscode/tree/main/src/vs">vs</a>
<a href="/microsoft/vscode/blob/main/src/cli.ts">cli.ts</a>
<a href="/microsoft/vscode/blob/main/root.ts">root.ts</a>
</body></html>`

describe('tree parser', () => {
  test('embedded JSON keeps direct children, directories first', () => {
    const entries = parseTreeHtml(jsonHtml, target)
    expect(entries.map((entry) => entry.path)).toEqual([
      'src/typings',
      'src/vs',
      'src/bootstrap-cli.ts',
      'src/cli.ts',
    ])
    expect(entries[0].type).toBe('directory')
    expect(entries[2].type).toBe('file')
  })

  test('anchor fallback filters other directories', () => {
    const entries = parseTreeHtml(anchorHtml, target)
    expect(entries.map((entry) => entry.path)).toEqual(['src/vs', 'src/cli.ts'])
  })

  test('builds tree and raw URLs from the directory target', () => {
    expect(treePageUrl(target)).toBe('https://github.com/microsoft/vscode/tree/main/src')
    expect(rawFileUrl(target, 'src/cli.ts')).toBe(
      'https://github.com/microsoft/vscode/raw/main/src/cli.ts',
    )
  })
})
