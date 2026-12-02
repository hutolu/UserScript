import { describe, expect, test } from 'bun:test'
import { hostAlternatives, rewriteCss, rewriteDocument } from './serve.mjs'
import { matchSites, urlMatcher } from './sites.mjs'

const GITHUB = new URL('https://github.com/microsoft/vscode')

describe('rewriteDocument', () => {
  test('根相对地址改写为同源代理地址', () => {
    const html = rewriteDocument('<a href="/microsoft/vscode">x</a>', GITHUB)
    expect(html).toBe('<a href="/https/github.com/microsoft/vscode">x</a>')
  })

  test('无路径纯查询串的同主机绝对地址也改写（不逃出代理，分隔符补全）', () => {
    const html = rewriteDocument('<a href="https://github.com?x=1">x</a>', GITHUB)
    expect(html).toContain('/https/github.com/?x=1')
  })

  test('带引号属性值允许空格', () => {
    const html = rewriteDocument('<img src="/a b.webp">', GITHUB)
    expect(html).toBe('<img src="/https/github.com/a b.webp">')
  })

  test('srcset 逐候选改写', () => {
    const html = rewriteDocument(
      '<img srcset="/a.png 1x, /b@2x.png 2x">',
      GITHUB,
    )
    expect(html).toContain('/https/github.com/a.png 1x')
    expect(html).toContain('/https/github.com/b@2x.png 2x')
  })

  test('data:/mailto:/锚点/scheme 脚本不改写', () => {
    const html = rewriteDocument(
      '<a href="#top">a</a><a href="mailto:a@b.c">b</a><img src="data:image/png;base64,AA"><a href="javascript:void(0)">c</a>',
      GITHUB,
    )
    expect(html).not.toContain('/https/github.com')
  })

  test('CSP / refresh meta 与 <base> 移除', () => {
    const html = rewriteDocument(
      '<head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'"><meta http-equiv="refresh" content="5"><base href="/x/"></head>',
      GITHUB,
    )
    expect(html).not.toContain('Content-Security-Policy')
    expect(html).not.toContain('refresh')
    expect(html).not.toContain('<base')
  })

  test('协议相对地址 //host/path 改写为目标协议', () => {
    const html = rewriteDocument('<img src="//github.com/a.png">', GITHUB)
    expect(html).toBe('<img src="/https/github.com/a.png">')
  })

  test('非默认端口主机的绝对地址可匹配', () => {
    const target = new URL('http://127.0.0.1:3000/app')
    const html = rewriteDocument('<a href="http://127.0.0.1:3000/next">x</a>', target)
    expect(html).toBe('<a href="/http/127.0.0.1:3000/next">x</a>')
  })

  test('跨主机绝对地址保持原样', () => {
    const html = rewriteDocument('<a href="https://example.com/x">x</a>', GITHUB)
    expect(html).toBe('<a href="https://example.com/x">x</a>')
  })
})

describe('rewriteCss', () => {
  test('url(/...) 改写为目标主机代理路径', () => {
    const css = rewriteCss('body { background: url(/img/bg.png) }', GITHUB)
    expect(css).toContain('url(/https/github.com/img/bg.png)')
  })

  test('同主机绝对 URL 与协议相对地址都改写', () => {
    const css = rewriteCss(
      '@import "https://github.com/a.css"; @import "//github.com/b.css";',
      GITHUB,
    )
    expect(css).toContain('/https/github.com/a.css')
    expect(css).toContain('/https/github.com/b.css')
  })

  test('@import 根相对路径改写', () => {
    const css = rewriteCss('@import "/c.css";', GITHUB)
    expect(css).toContain('@import "/https/github.com/c.css"')
  })

  test('跨主机 URL 不改写', () => {
    const css = rewriteCss('@import "https://cdn.example.com/x.css";', GITHUB)
    expect(css).toContain('https://cdn.example.com/x.css')
  })
})

describe('hostAlternatives', () => {
  test('www 前缀互备且去重', () => {
    expect(hostAlternatives(new URL('https://www.github.com/'))).toEqual([
      'www.github.com',
      'github.com',
    ])
  })

  test('非默认端口进候选表', () => {
    const list = hostAlternatives(new URL('http://localhost:8787/'))
    expect(list).toContain('localhost:8787')
  })

  test('默认端口不进候选表', () => {
    expect(hostAlternatives(new URL('https://github.com/'))).not.toContain('github.com:443')
  })
})

describe('urlMatcher', () => {
  test('scheme * 匹配 http 与 https', () => {
    const re = urlMatcher('*://example.com/*')!
    expect(re.test('https://example.com/')).toBe(true)
    expect(re.test('http://example.com/a/b')).toBe(true)
    expect(re.test('ftp://example.com/')).toBe(false)
  })

  test('path glob 按前缀匹配', () => {
    const re = urlMatcher('https://github.com/microsoft/*')!
    expect(re.test('https://github.com/microsoft/vscode')).toBe(true)
    expect(re.test('https://github.com/apple/ios')).toBe(false)
  })

  test('*. 后缀匹配任意层子域（Chrome 语义含裸域）', () => {
    const re = urlMatcher('https://*.example.com/*')!
    expect(re.test('https://a.example.com/')).toBe(true)
    expect(re.test('https://a.b.example.com/')).toBe(true)
    expect(re.test('https://example.com/')).toBe(true)
  })

  test('精确主机自动带 www 变体', () => {
    const re = urlMatcher('https://example.com/*')!
    expect(re.test('https://www.example.com/')).toBe(true)
  })

  test('非法 pattern 返回 null', () => {
    expect(urlMatcher('not a url')).toBeNull()
    expect(urlMatcher('')).toBeNull()
  })
})

describe('matchSites', () => {
  const matcherSite = {
    id: 'm',
    matchers: [urlMatcher('*://github.com/microsoft/*'), urlMatcher('https://gitlab.com/*')],
  }
  const hostSite = { id: 'h', matchers: [], hosts: [{ host: 'example.com' }, { wildcard: false }] }

  test('matchers 按 href 命中', () => {
    expect(matchSites([matcherSite], 'https://github.com/microsoft/vscode').map((s) => s.id)).toEqual(['m'])
    expect(matchSites([matcherSite], 'https://github.com/apple/ios')).toEqual([])
    expect(matchSites([matcherSite], 'https://gitlab.com/x/y').map((s) => s.id)).toEqual(['m'])
  })

  test('裸主机名输入视为 https://<host>/', () => {
    expect(matchSites([hostSite], 'example.com').map((s) => s.id)).toEqual(['h'])
  })

  test('hosts 规则 www 与裸域等价', () => {
    expect(matchSites([hostSite], 'https://www.example.com/a')).toHaveLength(1)
    expect(matchSites([hostSite], 'https://other.com/')).toHaveLength(0)
  })
})
