import { describe, expect, test } from 'bun:test'
import { SOURCES, createConfigSourceStore, readConfigData, readConfigParts } from './config.mjs'

describe('配置来源', () => {
  test('核心全局，独立脚本按 id 各自切换', () => {
    const store = createConfigSourceStore()
    expect(store.get()).toEqual({ core: 'local', scriptDefault: 'local', script: {} })
    store.set('core', 'remote')
    expect(store.sourceOf('core')).toBe('remote')
    expect(store.sourceOf('script', 'A')).toBe('local')
    store.set('script', 'remote', 'A')
    expect(store.sourceOf('script', 'A')).toBe('remote')
    expect(store.sourceOf('script', 'B')).toBe('local')
    expect(store.snapshot()).toEqual({ sources: { core: 'remote', script: { A: 'remote' } } })
  })

  test('独立脚本段必须带 id；未知段 / 未知来源直接报错', () => {
    const store = createConfigSourceStore()
    expect(() => store.set('all', 'remote')).toThrow('未知配置段')
    expect(() => store.set('core', 'cdn')).toThrow('未知配置来源')
    expect(() => store.set('script', 'remote')).toThrow('需要指定脚本 id')
    expect(SOURCES).toEqual(['local', 'remote'])
  })

  test('初值只接受已知来源', () => {
    expect(createConfigSourceStore('remote').sourceOf('core')).toBe('remote')
    expect(createConfigSourceStore('remote').sourceOf('script', 'X')).toBe('remote')
    expect(createConfigSourceStore('bogus').sourceOf('core')).toBe('local')
  })
})

describe('readConfigData', () => {
  test('本地核心配置可读，缺失的独立脚本配置属正常', async () => {
    const data = await readConfigData({ core: 'local', script: {} }, 'NoSuchScript')
    expect(data.sources).toEqual({ core: 'local', script: 'local' })
    expect(data.parts[0].part).toBe('core')
    expect(data.parts[0].ok).toBe(true)
    expect(data.error).toBe('')
    expect(data.parts[1].state).toBe('missing')
    expect(data.warnings).toEqual([])
  })
})

describe('readConfigParts', () => {
  test('核心一份 + 每个脚本一份独立状态', async () => {
    const parts = await readConfigParts({ core: 'local', script: {} }, ['NoSuchScript', 'Another'])
    expect(parts.core.part).toBe('core')
    expect(parts.core.ok).toBe(true)
    expect(parts.scripts.NoSuchScript.state).toBe('missing')
    expect(parts.scripts.Another.state).toBe('missing')
    expect(parts.sources).toEqual({
      core: 'local',
      script: { NoSuchScript: 'local', Another: 'local' },
    })
  })

  test('显式切换的脚本来源被解析出来', async () => {
    const parts = await readConfigParts({ core: 'local', script: { NoSuchScript: 'remote' } }, ['NoSuchScript', 'Another'])
    expect(parts.sources.script).toEqual({ NoSuchScript: 'remote', Another: 'local' })
    expect(parts.scripts.NoSuchScript.source).toBe('remote')
  })
})
