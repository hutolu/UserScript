import { crc32Bytes } from './util'

export type ZipEntryInput = { name: string; data: Uint8Array | ArrayBuffer; date?: Date }
export type ZipCreateOptions = { compress?: boolean | 'auto'; date?: Date }

const ZIP_VERSION = 20
const UTF8_FLAG = 0x0800
const MAX_ENTRIES = 65535
const MAX_ENTRY_SIZE = 0xfffffffe
const AUTO_COMPRESS_MIN = 1024

/** 条目名清洗：统一 / 分隔，去掉遍历段与 Windows 非法字符；空名返回空串（调用方跳过）。 */
export function sanitizeEntryName(raw: string): string {
  return String(raw || '')
    .replace(/\\/g, '/')
    .split('/')
    .map((segment) => segment.replace(/[\u0000-\u001f<>:"|?*]/g, '_').replace(/[. ]+$/g, ''))
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .join('/')
}

function dosDateTime(date?: Date) {
  const value = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date()
  const year = Math.min(2107, Math.max(1980, value.getFullYear()))
  return {
    time: (value.getHours() << 11) | (value.getMinutes() << 5) | Math.floor(value.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((value.getMonth() + 1) << 5) | value.getDate(),
  }
}

function toBytes(data: Uint8Array | ArrayBuffer): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data)
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  const scope = globalThis as unknown as {
    CompressionStream?: new (format: 'deflate-raw') => {
      writable: WritableStream<Uint8Array>
      readable: ReadableStream<Uint8Array>
    }
  }
  if (typeof scope.CompressionStream !== 'function') return null
  try {
    const stream = new scope.CompressionStream('deflate-raw')
    const writer = stream.writable.getWriter()
    writer.write(bytes).catch(() => {})
    writer.close().catch(() => {})
    const buffer = await new Response(stream.readable).arrayBuffer()
    return new Uint8Array(buffer)
  } catch {
    return null
  }
}

function uniqueName(used: Set<string>, name: string): string {
  if (!used.has(name)) {
    used.add(name)
    return name
  }
  const slash = name.lastIndexOf('/')
  const dot = name.lastIndexOf('.')
  const hasExt = dot > slash + 1
  const base = hasExt ? name.slice(0, dot) : name
  const ext = hasExt ? name.slice(dot) : ''
  let index = 2
  let candidate = base + ' (' + index + ')' + ext
  while (used.has(candidate)) {
    index++
    candidate = base + ' (' + index + ')' + ext
  }
  used.add(candidate)
  return candidate
}

type PreparedEntry = {
  name: Uint8Array
  data: Uint8Array
  method: number
  crc: number
  compSize: number
  uncompSize: number
  time: number
  date: number
}

async function prepareEntries(entries: ZipEntryInput[], options: ZipCreateOptions): Promise<PreparedEntry[]> {
  const compressMode = options.compress ?? 'auto'
  const used = new Set<string>()
  const prepared: PreparedEntry[] = []
  for (const entry of entries) {
    const clean = sanitizeEntryName(entry.name)
    if (!clean) continue
    const name = uniqueName(used, clean)
    const data = toBytes(entry.data)
    if (data.byteLength > MAX_ENTRY_SIZE) throw new Error('文件超过 4GB（不支持 Zip64）')
    const { time, date } = dosDateTime(entry.date || options.date)
    const crc = crc32Bytes(data)
    let method = 0
    let payload = data
    const wantCompress =
      compressMode === true || (compressMode === 'auto' && data.byteLength >= AUTO_COMPRESS_MIN)
    if (wantCompress && data.byteLength > 0) {
      const deflated = await deflateRaw(data)
      if (deflated && deflated.byteLength < data.byteLength) {
        method = 8
        payload = deflated
      }
    }
    prepared.push({
      name: new TextEncoder().encode(name),
      data: payload,
      method,
      crc,
      compSize: payload.byteLength,
      uncompSize: data.byteLength,
      time,
      date,
    })
  }
  if (!prepared.length) throw new Error('没有可打包的文件')
  if (prepared.length > MAX_ENTRIES) throw new Error('条目超过 65535')
  return prepared
}

async function buildParts(entries: ZipEntryInput[], options: ZipCreateOptions): Promise<Uint8Array[]> {
  const prepared = await prepareEntries(entries, options)
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let localSize = 0
  let centralSize = 0
  for (const entry of prepared) {
    const header = new Uint8Array(30)
    const view = new DataView(header.buffer)
    view.setUint32(0, 0x04034b50, true)
    view.setUint16(4, ZIP_VERSION, true)
    view.setUint16(6, UTF8_FLAG, true)
    view.setUint16(8, entry.method, true)
    view.setUint16(10, entry.time, true)
    view.setUint16(12, entry.date, true)
    view.setUint32(14, entry.crc, true)
    view.setUint32(18, entry.compSize, true)
    view.setUint32(22, entry.uncompSize, true)
    view.setUint16(26, entry.name.length, true)
    view.setUint16(28, 0, true)

    const record = new Uint8Array(46)
    const cView = new DataView(record.buffer)
    cView.setUint32(0, 0x02014b50, true)
    cView.setUint16(4, 0x031e, true)
    cView.setUint16(6, ZIP_VERSION, true)
    cView.setUint16(8, UTF8_FLAG, true)
    cView.setUint16(10, entry.method, true)
    cView.setUint16(12, entry.time, true)
    cView.setUint16(14, entry.date, true)
    cView.setUint32(16, entry.crc, true)
    cView.setUint32(20, entry.compSize, true)
    cView.setUint32(24, entry.uncompSize, true)
    cView.setUint16(28, entry.name.length, true)
    cView.setUint16(30, 0, true)
    cView.setUint16(32, 0, true)
    cView.setUint16(34, 0, true)
    cView.setUint16(36, 0, true)
    cView.setUint32(38, (0o100644 << 16) >>> 0, true)
    cView.setUint32(42, localSize, true)

    parts.push(header, entry.name, entry.data)
    localSize += 30 + entry.name.length + entry.compSize
    central.push(record, entry.name)
    centralSize += 46 + entry.name.length
  }
  const eocd = new Uint8Array(22)
  const eView = new DataView(eocd.buffer)
  eView.setUint32(0, 0x06054b50, true)
  eView.setUint16(8, prepared.length, true)
  eView.setUint16(10, prepared.length, true)
  eView.setUint32(12, centralSize, true)
  eView.setUint32(16, localSize, true)
  return [...parts, ...central, eocd]
}

/** 由内存文件表生成 ZIP（默认小文件不压缩、其余 deflate-raw，失败回退 store）。 */
export async function create(
  entries: ZipEntryInput[],
  options: ZipCreateOptions = {},
): Promise<Uint8Array<ArrayBuffer>> {
  const parts = await buildParts(entries, options)
  let total = 0
  for (const part of parts) total += part.byteLength
  const out = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    out.set(part, cursor)
    cursor += part.byteLength
  }
  return out
}

/** 与 create 相同的打包内容，但直接拼 Blob，避免峰值内存多一份全量拷贝。 */
export async function createBlob(entries: ZipEntryInput[], options: ZipCreateOptions = {}): Promise<Blob> {
  const parts = await buildParts(entries, options)
  return new Blob(parts as BlobPart[], { type: 'application/zip' })
}

function u16(view: DataView, offset: number) {
  return view.getUint16(offset, true)
}
function u32(view: DataView, offset: number) {
  return view.getUint32(offset, true)
}

function decodeName(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  } catch {
    return ''
  }
}

function hasPrefix(bytes: Uint8Array, prefix: Uint8Array): boolean {
  if (bytes.length < prefix.length) return false
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false
  }
  return true
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && hasPrefix(left, right)
}

function findEocd(view: DataView): number {
  const min = Math.max(0, view.byteLength - 65557)
  for (let i = view.byteLength - 22; i >= min; i--) {
    if (u32(view, i) === 0x06054b50) return i
  }
  return -1
}

type Entry = {
  flags: number
  method: number
  compSize: number
  crc: number
  uncompSize: number
  nameLen: number
  extraLen: number
  commentLen: number
  localOffset: number
  centralOffset: number
  name: Uint8Array
}

function collectEntries(view: DataView, bytes: Uint8Array, count: number, start: number): Entry[] {
  const entries: Entry[] = []
  let offset = start
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length || u32(view, offset) !== 0x02014b50) throw new Error('中央目录损坏')
    const nameLen = u16(view, offset + 28)
    const extraLen = u16(view, offset + 30)
    const commentLen = u16(view, offset + 32)
    if (offset + 46 + nameLen + extraLen + commentLen > bytes.length) throw new Error('中央目录损坏')
    entries.push({
      flags: u16(view, offset + 8),
      method: u16(view, offset + 10),
      crc: u32(view, offset + 16),
      compSize: u32(view, offset + 20),
      uncompSize: u32(view, offset + 24),
      nameLen,
      extraLen,
      commentLen,
      localOffset: u32(view, offset + 42),
      centralOffset: offset,
      name: bytes.subarray(offset + 46, offset + 46 + nameLen),
    })
    offset += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

function selectEntries(entries: Entry[], dir: string): { entries: Entry[]; stripLen: number } {
  if (!dir) return { entries, stripLen: 0 }
  const dirPrefix = new TextEncoder().encode(dir + '/')
  const direct = entries.filter((entry) => hasPrefix(entry.name, dirPrefix))
  if (direct.length) return { entries: direct, stripLen: 0 }

  let root: { bytes: Uint8Array; stripLen: number; entries: Entry[] } | null = null
  let ambiguous = false
  for (const entry of entries) {
    const slash = entry.name.indexOf(47)
    if (slash <= 0 || !hasPrefix(entry.name.subarray(slash + 1), dirPrefix)) continue
    const rootBytes = entry.name.subarray(0, slash)
    if (!root) {
      root = { bytes: rootBytes, stripLen: slash + 1, entries: [entry] }
    } else if (sameBytes(root.bytes, rootBytes)) {
      root.entries.push(entry)
    } else {
      ambiguous = true
    }
  }
  if (root && !ambiguous) return { entries: root.entries, stripLen: root.stripLen }
  return { entries: [], stripLen: 0 }
}

export function subset(buffer: ArrayBuffer, dirPath: string): Uint8Array<ArrayBuffer> {
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  const eocd = findEocd(view)
  if (eocd < 0) throw new Error('不是有效的 ZIP')
  const count = u16(view, eocd + 10)
  const cdSize = u32(view, eocd + 12)
  const cdOffset = u32(view, eocd + 16)
  if (u16(view, eocd + 4) !== 0 || u16(view, eocd + 6) !== 0) throw new Error('多磁盘 ZIP 不支持')
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new Error('Zip64 不支持')
  if (cdOffset + cdSize > bytes.length) throw new Error('ZIP 中央目录损坏')

  const dir = String(dirPath || '').replace(/^\/+|\/+$/g, '')
  const entries = collectEntries(view, bytes, count, cdOffset)
  const { entries: selected, stripLen } = selectEntries(entries, dir)

  const chunks: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let localSize = 0
  let centralSize = 0
  let picked = 0

  for (const entry of selected) {
    if (entry.flags & 1) throw new Error('加密 ZIP 不支持')
    if (entry.method !== 0 && entry.method !== 8) throw new Error('不支持的压缩方式')
    const name = stripLen ? entry.name.subarray(stripLen) : entry.name
    const label = decodeName(name)
    if (!label || label.charAt(0) === '/' || /(^|\/)\.\.(\/|$)/.test(label)) continue

    const local = entry.localOffset
    if (local + 30 > bytes.length || u32(view, local) !== 0x04034b50) throw new Error('本地文件头损坏')
    const localNameLen = u16(view, local + 26)
    const localExtraLen = u16(view, local + 28)
    const dataStart = local + 30 + localNameLen + localExtraLen
    const dataEnd = dataStart + entry.compSize
    if (dataEnd > bytes.length) throw new Error('文件数据越界')

    const header = new Uint8Array(30)
    header.set(bytes.subarray(local, local + 30))
    const hView = new DataView(header.buffer)
    hView.setUint16(6, entry.flags & ~0x8, true)
    hView.setUint32(14, entry.crc, true)
    hView.setUint16(26, name.length, true)
    hView.setUint32(18, entry.compSize, true)
    hView.setUint32(22, entry.uncompSize, true)
    const localExtra = bytes.subarray(local + 30 + localNameLen, local + 30 + localNameLen + localExtraLen)
    const data = bytes.subarray(dataStart, dataEnd)

    chunks.push(header, name, localExtra, data)
    const entryOffset = localSize
    localSize += 30 + name.length + localExtra.length + entry.compSize

    const central = new Uint8Array(46)
    central.set(bytes.subarray(entry.centralOffset, entry.centralOffset + 46))
    const cView = new DataView(central.buffer)
    cView.setUint16(8, entry.flags & ~0x8, true)
    cView.setUint16(28, name.length, true)
    cView.setUint32(42, entryOffset, true)
    const centralExtra = bytes.subarray(
      entry.centralOffset + 46 + entry.nameLen,
      entry.centralOffset + 46 + entry.nameLen + entry.extraLen,
    )
    const comment = bytes.subarray(
      entry.centralOffset + 46 + entry.nameLen + entry.extraLen,
      entry.centralOffset + 46 + entry.nameLen + entry.extraLen + entry.commentLen,
    )
    centralParts.push(central, name, centralExtra, comment)
    centralSize += 46 + name.length + centralExtra.length + comment.length
    picked++
  }

  if (!picked) throw new Error('目录里没有可打包的文件')
  if (picked > 65535) throw new Error('条目超过 65535')

  const out = new Uint8Array(localSize + centralSize + 22)
  let cursor = 0
  chunks.forEach((chunk) => {
    out.set(chunk, cursor)
    cursor += chunk.length
  })
  centralParts.forEach((chunk) => {
    out.set(chunk, cursor)
    cursor += chunk.length
  })
  const outView = new DataView(out.buffer)
  outView.setUint32(cursor, 0x06054b50, true)
  outView.setUint16(cursor + 4, 0, true)
  outView.setUint16(cursor + 6, 0, true)
  outView.setUint16(cursor + 8, picked, true)
  outView.setUint16(cursor + 10, picked, true)
  outView.setUint32(cursor + 12, centralSize, true)
  outView.setUint32(cursor + 16, localSize, true)
  outView.setUint16(cursor + 20, 0, true)
  return out
}

export function save(bytes: BlobPart, filename?: string): void {
  const blob = new Blob([bytes], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'archive.zip'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export const zip = { subset, save, create, createBlob }
