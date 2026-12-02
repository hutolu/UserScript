const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
}

export function decodeEntities(text: string): string {
  return String(text || '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, key: string) => {
    const name = key.toLowerCase()
    if (ENTITIES[name]) return ENTITIES[name]
    if (name.startsWith('#x')) {
      const code = Number.parseInt(name.slice(2), 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    if (name.startsWith('#')) {
      const code = Number.parseInt(name.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return match
  })
}

/** 非字符串区把 undefined / NaN / Infinity 洗成 null，并去掉尾逗号，让 JS 字面量能进 JSON.parse。 */
export function sanitizeJsonLike(text: string): string {
  let out = ''
  let index = 0
  let inString = false
  while (index < text.length) {
    const ch = text[index]
    if (inString) {
      out += ch
      if (ch === '\\') {
        out += text[index + 1] ?? ''
        index += 2
        continue
      }
      if (ch === '"') inString = false
      index += 1
      continue
    }
    if (ch === '"') {
      inString = true
      out += ch
      index += 1
      continue
    }
    const token = /^(undefined|NaN|Infinity|-Infinity|void 0)\b/.exec(text.slice(index))
    if (token) {
      out += 'null'
      index += token[0].length
      continue
    }
    if (ch === ',') {
      let next = index + 1
      while (next < text.length && /\s/.test(text[next])) next += 1
      if (text[next] === '}' || text[next] === ']') {
        index += 1
        continue
      }
    }
    out += ch
    index += 1
  }
  return out
}

/** 从 start 位置的 `{` 起按括号配平截出一段字面量。 */
export function sliceBalanced(text: string, start: number): string {
  let depth = 0
  let inString = false
  for (let index = start; index < text.length; index += 1) {
    const ch = text[index]
    if (inString) {
      if (ch === '\\') {
        index += 1
        continue
      }
      if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return text.slice(start, index + 1)
    }
  }
  return ''
}

export function parseJsonLike(text: string): unknown {
  const raw = String(text || '').trim()
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    /* 落到下面的清洗重试 */
  }
  try {
    return JSON.parse(sanitizeJsonLike(raw))
  } catch {
    return null
  }
}

/**
 * 抓页面里 `MARKER = {...}` 形式的内嵌数据（window._ROUTER_DATA / INIT_STATE / __INITIAL_STATE__ 等）。
 * 多个 marker 依次尝试，第一个解析成功即返回。
 */
export function extractInlineJson(html: string, markers: string[]): unknown {
  const source = String(html || '')
  for (const marker of markers) {
    let from = 0
    for (;;) {
      const at = source.indexOf(marker, from)
      if (at < 0) break
      from = at + marker.length
      const eq = source.indexOf('=', from)
      if (eq < 0 || eq - from > 8) continue
      const start = source.indexOf('{', eq)
      if (start < 0) continue
      const literal = sliceBalanced(source, start)
      if (!literal) continue
      const parsed = parseJsonLike(literal)
      if (parsed && typeof parsed === 'object') return parsed
    }
  }
  return null
}

/** 取 `<meta>` 标签：key 统一小写（og:title / twitter:image / description）。 */
export function readMetaTags(html: string): Record<string, string> {
  const out: Record<string, string> = {}
  const tags = String(html || '').match(/<meta\b[^>]*>/gi) || []
  tags.forEach((tag) => {
    const key = pickAttr(tag, 'property') || pickAttr(tag, 'name') || pickAttr(tag, 'itemprop')
    const content = pickAttr(tag, 'content')
    if (!key || !content) return
    const name = key.toLowerCase()
    if (!out[name]) out[name] = decodeEntities(content)
  })
  return out
}

/** 从单个标签字符串里取属性值（属性顺序无关）。 */
export function pickAttr(tag: string, name: string): string {
  const pattern = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i')
  const match = pattern.exec(String(tag || ''))
  if (!match) return ''
  return decodeEntities(match[1] ?? match[2] ?? match[3] ?? '')
}

/** 取 HTML 里某个选择器形状的片段（只用正则，不建 DOM，避免污染宿主页面）。 */
export function findAll(html: string, pattern: RegExp): string[] {
  return String(html || '').match(pattern) || []
}

/** 从 `style="background-image:url('...')"` 里抠出图片地址。 */
export function backgroundUrl(style: string): string {
  const match = /background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i.exec(String(style || ''))
  return match ? decodeEntities(match[1]) : ''
}

export function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
