import { describe, expect, test } from 'bun:test'
import { sanitizeEntryName, zip } from '../../packages/core/src/lib/zip'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function buildZip(files: Array<{ name: string; content: string }>): ArrayBuffer {
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0
  for (const file of files) {
    const name = encoder.encode(file.name)
    const data = encoder.encode(file.content)
    const local = new Uint8Array(30 + name.length + data.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(8, 0, true)
    lv.setUint32(18, data.length, true)
    lv.setUint32(22, data.length, true)
    lv.setUint16(26, name.length, true)
    local.set(name, 30)
    local.set(data, 30 + name.length)
    locals.push(local)

    const central = new Uint8Array(46 + name.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(10, 0, true)
    cv.setUint32(20, data.length, true)
    cv.setUint32(24, data.length, true)
    cv.setUint16(28, name.length, true)
    cv.setUint32(42, offset, true)
    central.set(name, 46)
    centrals.push(central)
    offset += local.length
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(offset + centralSize + 22)
  let cursor = 0
  for (const part of locals) {
    out.set(part, cursor)
    cursor += part.length
  }
  for (const part of centrals) {
    out.set(part, cursor)
    cursor += part.length
  }
  const eocd = new DataView(out.buffer)
  eocd.setUint32(cursor, 0x06054b50, true)
  eocd.setUint16(cursor + 8, files.length, true)
  eocd.setUint16(cursor + 10, files.length, true)
  eocd.setUint32(cursor + 12, centralSize, true)
  eocd.setUint32(cursor + 16, offset, true)
  return out.buffer
}

function listNames(data: ArrayBuffer | Uint8Array): string[] {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let eocd = bytes.byteLength - 22
  while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd--
  const count = view.getUint16(eocd + 10, true)
  let offset = view.getUint32(eocd + 16, true)
  const names: string[] = []
  for (let i = 0; i < count; i++) {
    const nameLen = view.getUint16(offset + 28, true)
    const extraLen = view.getUint16(offset + 30, true)
    const commentLen = view.getUint16(offset + 32, true)
    names.push(decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen)))
    offset += 46 + nameLen + extraLen + commentLen
  }
  return names
}

describe('zip.subset', () => {
  test('keeps direct children of the requested directory', () => {
    const buffer = buildZip([
      { name: 'src/a.ts', content: 'a' },
      { name: 'src/deep/b.ts', content: 'b' },
      { name: 'docs/c.md', content: 'c' },
    ])
    expect(listNames(zip.subset(buffer, 'src'))).toEqual(['src/a.ts', 'src/deep/b.ts'])
  })

  test('strips the archive root folder from GitHub archives', () => {
    const buffer = buildZip([
      { name: 'repo-main/README.md', content: 'readme' },
      { name: 'repo-main/src/a.ts', content: 'a' },
      { name: 'repo-main/src/deep/b.ts', content: 'b' },
    ])
    expect(listNames(zip.subset(buffer, 'src'))).toEqual(['src/a.ts', 'src/deep/b.ts'])
  })

  test('packages the whole archive when no directory is given', () => {
    const buffer = buildZip([
      { name: 'repo-main/a.txt', content: 'a' },
      { name: 'repo-main/b.txt', content: 'b' },
    ])
    expect(listNames(zip.subset(buffer, ''))).toEqual(['repo-main/a.txt', 'repo-main/b.txt'])
  })

  test('throws when the directory has no files', () => {
    const buffer = buildZip([{ name: 'repo-main/README.md', content: 'readme' }])
    expect(() => zip.subset(buffer, 'src')).toThrow('目录里没有可打包的文件')
  })
})

function readFirstLocal(data: Uint8Array): { method: number; flags: number; data: Uint8Array } {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const nameLen = view.getUint16(26, true)
  const extraLen = view.getUint16(28, true)
  const compSize = view.getUint32(18, true)
  const start = 30 + nameLen + extraLen
  return {
    method: view.getUint16(8, true),
    flags: view.getUint16(6, true),
    data: data.subarray(start, start + compSize),
  }
}

describe('zip.create', () => {
  test('store roundtrip keeps names and content', async () => {
    const created = await zip.create(
      [
        { name: 'my dir/中文 a.txt', data: encoder.encode('hello') },
        { name: 'b.ts', data: encoder.encode('x') },
      ],
      { compress: false },
    )
    expect(listNames(created)).toEqual(['my dir/中文 a.txt', 'b.ts'])
    const first = readFirstLocal(created)
    expect(first.method).toBe(0)
    expect(decoder.decode(first.data)).toBe('hello')
    expect(first.flags & 0x0800).toBe(0x0800)
  })

  test('subset can read the created archive', async () => {
    const created = await zip.create(
      [
        { name: 'my dir/中文 a.txt', data: encoder.encode('hello') },
        { name: 'other/b.txt', data: encoder.encode('b') },
      ],
      { compress: false },
    )
    const buffer = created.buffer.slice(created.byteOffset, created.byteOffset + created.byteLength) as ArrayBuffer
    expect(listNames(zip.subset(buffer, 'my dir'))).toEqual(['my dir/中文 a.txt'])
  })

  test('sanitizes entry names and dedupes duplicates', async () => {
    expect(sanitizeEntryName('../evil')).toBe('evil')
    expect(sanitizeEntryName('a/../b/c')).toBe('a/b/c')
    expect(sanitizeEntryName('a\\b:c?.txt')).toBe('a/b_c_.txt')
    const created = await zip.create(
      [
        { name: 'a.txt', data: encoder.encode('1') },
        { name: 'a.txt', data: encoder.encode('2') },
      ],
      { compress: false },
    )
    expect(listNames(created)).toEqual(['a.txt', 'a (2).txt'])
  })

  test('deflates large entries when CompressionStream is available', async () => {
    if (typeof (globalThis as Record<string, unknown>).CompressionStream !== 'function') return
    const text = 'const value = 1\n'.repeat(2048)
    const created = await zip.create([{ name: 'big.ts', data: encoder.encode(text) }], { compress: true })
    const first = readFirstLocal(created)
    expect(first.method).toBe(8)
    const stream = new (globalThis as unknown as {
      DecompressionStream: new (format: 'deflate-raw') => { writable: WritableStream<Uint8Array>; readable: ReadableStream<Uint8Array> }
    }).DecompressionStream('deflate-raw')
    const writer = stream.writable.getWriter()
    writer.write(first.data).catch(() => {})
    writer.close().catch(() => {})
    const restored = new Uint8Array(await new Response(stream.readable).arrayBuffer())
    expect(decoder.decode(restored)).toBe(text)
  })

  test('rejects empty input and too many entries', async () => {
    await expect(zip.create([], { compress: false })).rejects.toThrow('没有可打包的文件')
    const entries = Array.from({ length: 65536 }, (_, index) => ({ name: 'f' + index + '.txt', data: new Uint8Array(0) }))
    await expect(zip.create(entries, { compress: false })).rejects.toThrow('条目超过 65535')
  })
})
