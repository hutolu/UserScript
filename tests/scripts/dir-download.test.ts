import { describe, expect, test } from 'bun:test'
import {
  failureKind,
  payloadError,
} from '../../scripts/GithubDownloadExt/src/core/payload'
import {
  assignShard,
  createDirItems,
  createSpeedMeter,
  entryName,
  planAttempts,
  runPool,
  sortDirFiles,
  summarize,
  zipRootName,
  zipStamp,
  type DirFileItem,
} from '../../scripts/GithubDownloadExt/src/core/dirDownload'
import type { SourceItem } from '../../scripts/GithubDownloadExt/src/core/types'

function source(title: string, template = 'https://' + title + '.test/<file.url>'): SourceItem {
  return {
    title,
    host: title + '.test',
    url: template,
    disabled: false,
    type: ['release', 'file', 'dir', 'repo'],
    template,
    mode: 'download',
    tags: ['release', 'file', 'dir', 'repo'],
    custom: false,
    removed: false,
  }
}

function item(path: string, route: 'direct' | 'shard' = 'direct', assigned = ''): DirFileItem {
  return {
    id: path,
    path,
    size: 100,
    route,
    assigned,
    status: 'pending',
    loaded: 0,
    total: 100,
    attempts: 0,
    template: '',
    error: '',
  }
}

const A = source('a')
const B = source('b')
const shardUrl = (template: string) => template.replace('<file.url>', 'file.bin')

describe('dirDownload', () => {
  test('assigns shard files round-robin and clears direct assignment', () => {
    const items = [item('1', 'shard'), item('2', 'direct'), item('3', 'shard')]
    assignShard(items, [A, B], { index: 0 })
    expect(items.map((entry) => entry.assigned)).toEqual([A.template, '', B.template])
  })

  test('direct route starts direct then rotates sources for retries', () => {
    const attempts = planAttempts({
      item: item('1', 'direct'),
      pool: [A, B],
      cursor: { index: 0 },
      directUrl: 'https://github.com/raw/1',
      shardUrl,
    })
    expect(attempts.map((entry) => entry.kind + ':' + entry.template)).toEqual([
      'direct:',
      'shard:' + A.template,
      'shard:' + B.template,
    ])
  })

  test('direct route retries direct when the pool is empty', () => {
    const attempts = planAttempts({
      item: item('1', 'direct'),
      pool: [],
      cursor: { index: 0 },
      directUrl: 'https://github.com/raw/1',
      shardUrl,
    })
    expect(attempts.map((entry) => entry.kind)).toEqual(['direct', 'direct', 'direct'])
  })

  test('shard route starts from the assigned source and skips failed ones', () => {
    const attempts = planAttempts({
      item: item('1', 'shard', A.template),
      pool: [A, B],
      cursor: { index: 0 },
      directUrl: 'https://github.com/raw/1',
      shardUrl,
      exclude: [B.template],
    })
    expect(attempts.map((entry) => entry.template)).toEqual([A.template])
    expect(attempts.every((entry) => entry.kind === 'shard')).toBe(true)
  })

  test('summarize counts statuses and bytes', () => {
    const items = [
      { ...item('1'), status: 'done' as const, total: 100 },
      { ...item('2'), status: 'failed' as const, loaded: 10, total: 200 },
      { ...item('3'), status: 'loading' as const, loaded: 50, total: 300 },
      { ...item('4'), status: 'saved' as const, total: 400 },
      item('5'),
    ]
    expect(summarize(items)).toEqual({
      total: 5,
      done: 1,
      saved: 1,
      failed: 1,
      running: 1,
      pending: 1,
      bytes: 160,
      totalBytes: 1100,
    })
  })

  test('speed meter reports sliding window bytes per second', () => {
    const meter = createSpeedMeter(1000)
    expect(meter.value()).toBe(0)
    meter.push(0, 0)
    expect(meter.value(500)).toBe(0)
    meter.push(1000, 1000)
    expect(meter.value(1000)).toBe(1000)
    meter.push(1000, 3000)
    expect(meter.value(3000)).toBe(0)
  })

  test('runPool caps concurrency and stops early', async () => {
    let active = 0
    let peak = 0
    let finished = 0
    let stopped = false
    const items = Array.from({ length: 10 }, (_, index) => index)
    await runPool(
      items,
      3,
      async () => {
        active++
        peak = Math.max(peak, active)
        await new Promise((resolve) => setTimeout(resolve, 5))
        active--
        finished++
        if (finished === 1) stopped = true
      },
      () => stopped,
    )
    expect(peak).toBeLessThanOrEqual(3)
    expect(finished).toBeGreaterThan(0)
    expect(finished).toBeLessThanOrEqual(3)
  })

  test('zip helpers use the directory name and sanitize entries', () => {
    expect(zipRootName('cli/src/bin', 'repo')).toBe('bin')
    expect(zipRootName('', 'repo')).toBe('repo')
    expect(zipRootName('', '')).toBe('archive')
    expect(entryName('.github', 'workflows/a.yml')).toBe('.github/workflows/a.yml')
    expect(entryName('src', '../evil.txt')).toBe('src/evil.txt')
    expect(zipStamp(new Date(2026, 10, 29, 8, 5, 9))).toBe('20261129-080509')
  })

  test('createDirItems seeds ids, sizes and routes', () => {
    const items = createDirItems([{ path: 'a.ts', size: 12 }], 'shard')
    expect(items[0]).toMatchObject({ id: 'a.ts', path: 'a.ts', size: 12, route: 'shard', status: 'pending' })
  })

  test('failureKind maps raw errors to short labels', () => {
    expect(failureKind('HTTP 403')).toBe('HTTP 403')
    expect(failureKind('大小不符：应为 1.2 KB，实际 38 B')).toBe('内容异常')
    expect(failureKind('响应为空')).toBe('内容异常')
    expect(failureKind('返回的是网页而不是文件')).toBe('内容异常')
    expect(failureKind('network')).toBe('网络异常')
    expect(failureKind('timeout')).toBe('超时')
    expect(failureKind('aborted')).toBe('已中断')
    expect(failureKind('')).toBe('下载失败')
    expect(failureKind('连接被拒绝')).toBe('网络异常')
  })

  test('payloadError rejects empty, off-size and non-file responses', () => {
    const base = { expected: 2048, actual: 2048, name: 'main.ts' }
    expect(payloadError(base)).toBe('')
    // 清单大小未知（HTML 路线）时不能因为尺寸就放过
    expect(payloadError({ ...base, expected: 0, actual: 64 })).toBe('')
    expect(payloadError({ ...base, actual: 0 })).toBe('响应为空')
    expect(payloadError({ ...base, actual: 64 })).toBe('大小不符：应为 2 KB，实际 64 B')
    // 200 + 网页/接口数据 = 加速源的错误页
    expect(payloadError({ ...base, actual: 2048, contentType: 'text/html; charset=utf-8' })).toBe('返回的是网页而不是文件')
    expect(payloadError({ ...base, actual: 2048, contentType: 'application/json' })).toBe('返回的是接口数据而不是文件')
    expect(payloadError({ expected: 0, actual: 2048, name: 'config.yml', contentType: 'text/html' })).toBe(
      '返回的是网页而不是文件',
    )
    // 本来就是网页/JSON 的文件不误判
    expect(payloadError({ ...base, name: 'index.html', contentType: 'text/html' })).toBe('')
    expect(payloadError({ ...base, name: 'package.json', contentType: 'application/json' })).toBe('')
    // 声明长度与实际不符 = 传输中断
    expect(payloadError({ ...base, actual: 1024, contentLength: 2048 })).toBe('大小不符：应为 2 KB，实际 1 KB')
    expect(payloadError({ expected: 0, actual: 1024, contentLength: 2048 })).toBe('内容不完整：声明 2 KB，实收 1 KB')
  })

  test('sortDirFiles orders loading → failed → pending → saved → done', () => {
    const items = [
      { ...item('done.ts'), status: 'done' as const },
      { ...item('saved.ts'), status: 'saved' as const },
      { ...item('pending.ts'), status: 'pending' as const },
      { ...item('failed.ts'), status: 'failed' as const },
      { ...item('running.ts'), status: 'loading' as const },
    ]
    expect(sortDirFiles(items).map((entry) => entry.path)).toEqual([
      'running.ts',
      'failed.ts',
      'pending.ts',
      'saved.ts',
      'done.ts',
    ])
  })
})