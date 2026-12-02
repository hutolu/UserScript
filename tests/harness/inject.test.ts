import { describe, expect, test } from 'bun:test'
import {
  MODES,
  createModeStore,
  harnessInjection,
  isValidMode,
  localizeMeta,
  scriptEntry,
  scriptsForUrl,
  sourceMeta,
} from './inject.mjs'
import { matchSites, urlMatcher } from './sites.mjs'

const ORIGIN = 'http://127.0.0.1:8787'
const CORE = {
  js: '/__htl/repo/.build/core/core.min.js',
  css: '/__htl/repo/.build/core/core.min.css',
}

const META = [
  '// ==UserScript==',
  '// @name         Demo',
  '// @version      1.0.0',
  '// @match        *://example.com/*',
  '// @resource     htl-css https://cnb.cool/hutolu/htl/userscript/-/git/raw/dist/core/core.min.css',
  '// @require      https://cnb.cool/hutolu/htl/userscript/-/git/raw/dist/core/core.min.js',
  '// @updateURL    https://cnb.cool/hutolu/htl/userscript/-/git/raw/dist/scripts/Demo/dev.user.js',
  '// ==/UserScript==',
].join('\n')

const site = {
  id: 'Demo',
  name: '演示',
  icon: '',
  entries: ['https://example.com/'],
  version: '1.0.0.1',
  releaseVersion: '1.0.0',
  metaStr: META,
  releaseMetaStr: META,
  release: '/__htl/dist/cnb/scripts/Demo/release.user.js',
  primaryHost: 'example.com',
  hosts: [{ host: 'example.com' }],
  hasFixture: false,
  fixture: null,
}

const urlSite = (id: string, pattern: string) => ({
  id,
  hosts: [],
  matchers: [urlMatcher(pattern)].filter(Boolean),
})

describe('matchSites', () => {
  const sites = [
    { id: 'A', hosts: [{ host: 'github.com' }] },
    { id: 'B', hosts: [{ suffix: 'bilibili.com' }] },
    { id: 'C', hosts: [{ host: 'www.github.com' }] },
    { id: 'D', hosts: [{ wildcard: true }] },
  ]

  test('主机规则兼容：www 归一 / suffix / wildcard', () => {
    expect(matchSites(sites, 'github.com').map((item) => item.id)).toEqual(['A', 'C', 'D'])
    expect(matchSites(sites, 'https://www.github.com/x').map((item) => item.id)).toEqual(['A', 'C', 'D'])
    expect(matchSites(sites, 'space.bilibili.com').map((item) => item.id)).toEqual(['B', 'D'])
    expect(matchSites(sites, 'notbilibili.com').map((item) => item.id)).toEqual(['D'])
    expect(matchSites([{ id: 'X', hosts: [{ host: 'only.test' }] }], 'unknown.test')).toEqual([])
  })

  test('完整 URL：host + path glob', () => {
    const urlSites = [
      urlSite('gh', '*://github.com/*'),
      urlSite('rel', '*://github.com/o/r/releases/*'),
      urlSite('vpe', '*://*.bilibili.com/*'),
    ]
    expect(matchSites(urlSites, 'https://github.com/microsoft/vscode').map((item) => item.id)).toEqual(['gh'])
    expect(matchSites(urlSites, 'http://www.github.com/o/r/releases/tag/v1').map((item) => item.id)).toEqual(['gh', 'rel'])
    expect(matchSites(urlSites, 'https://api.github.com/').map((item) => item.id)).toEqual([])
    expect(matchSites(urlSites, 'https://space.bilibili.com/1').map((item) => item.id)).toEqual(['vpe'])
    expect(matchSites(urlSites, 'https://bilibili.com/').map((item) => item.id)).toEqual(['vpe'])
  })

  test('路径 glob 区分具体路由', () => {
    const rel = urlSite('rel', '*://github.com/o/r/releases/*')
    expect(matchSites([rel], 'https://github.com/o/r')).toEqual([])
    expect(matchSites([rel], 'https://github.com/o/r/releases/').map((item) => item.id)).toEqual(['rel'])
  })
})

describe('模式存储（全局）', () => {
  test('默认实时，可切产物', () => {
    const store = createModeStore()
    expect(store.get()).toBe('source')
    store.set('packaged')
    expect(store.get()).toBe('packaged')
    expect(store.snapshot()).toEqual({ mode: 'packaged' })
  })

  test('只接受两种模式，初值非法回退实时', () => {
    expect(MODES).toEqual(['source', 'packaged'])
    expect(isValidMode('build')).toBe(false)
    const store = createModeStore()
    expect(() => store.set('build')).toThrow('未知模式')
    expect(() => store.set('')).toThrow('未知模式')
    expect(createModeStore('bogus').get()).toBe('source')
  })
})

describe('头部改写', () => {
  test('实时模式去掉静态引用', () => {
    const output = sourceMeta(META)
    expect(output).not.toContain('@require')
    expect(output).not.toContain('@resource')
    expect(output).toContain('@name         Demo')
    expect(output).toContain('@updateURL')
    expect(output).toContain('// ==/UserScript==')
  })

  test('验证模式把核心包指向本地，其余指令不动', () => {
    const output = localizeMeta(META, { origin: ORIGIN, core: CORE })
    expect(output).toContain('@require      ' + ORIGIN + CORE.js)
    expect(output).toContain('@resource     htl-css ' + ORIGIN + CORE.css)
    expect(output).toContain('@updateURL    https://cnb.cool/hutolu/htl/userscript/-/git/raw/dist/scripts/Demo/dev.user.js')
    expect(output).toContain('@name         Demo')
  })

  test('核心包缺失时原样返回', () => {
    expect(localizeMeta(META, { origin: ORIGIN, core: { js: '', css: '' } })).toBe(META)
    expect(localizeMeta(META, null)).toBe(META)
  })
})

describe('scriptEntry', () => {
  test('实时模式：头部去掉依赖，不再内嵌 devSource', () => {
    const entry = scriptEntry(site, 'source', { origin: ORIGIN, core: CORE })
    expect(entry.mode).toBe('source')
    expect(entry.devSource).toBeUndefined()
    expect(entry.releaseMetaStr).toBe('')
    expect(entry.metaStr).not.toContain('@require')
  })

  test('验证模式：两份头部都本地化', () => {
    const entry = scriptEntry(site, 'packaged', { origin: ORIGIN, core: CORE })
    expect(entry.mode).toBe('packaged')
    expect(entry.releaseMetaStr).toContain(ORIGIN + CORE.js)
    expect(entry.metaStr).toContain(ORIGIN + CORE.css)
  })
})

describe('scriptsForUrl', () => {
  const sites = [
    { id: 'A', hosts: [{ host: 'same.test' }] },
    { id: 'B', hosts: [{ suffix: 'example.com' }] },
  ]

  test('owner 已命中时不重复', () => {
    const list = scriptsForUrl([...sites, { id: 'C', hosts: [{ host: 'same.test' }] }], 'https://same.test/', sites[0])
    expect(list.map((item) => item.id)).toEqual(['A', 'C'])
  })

  test('owner 未命中时补首位', () => {
    const owner = { id: 'Z', hosts: [{ host: 'fixture.test' }] }
    const list = scriptsForUrl(sites, 'https://fixture.test/', owner)
    expect(list.map((item) => item.id)).toEqual(['Z'])
  })

  test('owner 未命中但同主机还有别的脚本时排在前面', () => {
    const owner = { id: 'Z', hosts: [{ host: 'space.example.com' }] }
    const list = scriptsForUrl(sites, 'https://space.example.com/', owner)
    expect(list.map((item) => item.id)).toEqual(['Z', 'B'])
  })
})

describe('harnessInjection', () => {
  const runtime = { common: { css: [], js: [] }, fakeLatestVersion: '9.9.9' }
  const guard = function guard() {}

  test('总是注入运行时与尾部加载器，不再内嵌脚本列表', () => {
    const { head, tail } = harnessInjection({
      fakeUrl: 'https://example.com/',
      runtime,
      fixtureRuntime: null,
      guard,
      plugin: null,
      version: '123',
    })
    expect(head).toContain('window.__HTL_FAKE_URL__="https://example.com/"')
    expect(head).toContain('window.__HTL_RUNTIME__=')
    expect(head).not.toContain('__HTL_SCRIPTS__')
    expect(head).not.toContain('__HTL_CONFIG__')
    expect(head).toContain('function guard()')
    expect(tail).toContain('gm-mocks.js?v=123')
    expect(tail).toContain('loader.js?v=123')
  })

  test('有夹具时注入 __HTL_FIXTURE__', () => {
    const { head } = harnessInjection({
      fakeUrl: 'https://example.com/',
      runtime,
      fixtureRuntime: { page: 'home' },
      guard,
      plugin: null,
      version: '',
    })
    expect(head).toContain('__HTL_FIXTURE__')
  })
})
