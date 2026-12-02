/**
 * env - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * `.env.toml`（TOML，本地文件、不入库；老的 `.env.yaml` 仍可读）两段，键用点号分组：
 *
 *   [repos]
 *   cnb.url      = 'https://cnb.cool/hutolu/htl/userscript'
 *   cnb.user     = 'hutolu'                # 提交者名字（分渠道）
 *   cnb.email    = 'contact@hutianliang.cn' # 提交者邮箱（分渠道）
 *   cnb.token    = ''                       # 凭据：SSH 公钥或 PAT
 *   github.url   = 'https://github.com/hutolu/UserScript'
 *   github.user  = ...
 *   github.email = ...
 *   github.token = 'ssh-ed25519 AAAA… comment'
 *
 *   [configs]
 *   core.local   = 'configs/data.json'          # harness「本地」来源
 *   core.remote  = 'https://…/data.json'                   # harness「远程」来源
 *   script.local = 'configs/scripts/<id>.json'
 *   script.remote= 'https://…/scripts/<id>.json'
 *
 *   [dirs]
 *   distRoot     = '../dist'   # 渠道 dist 分支工作树根（相对源码仓库）
 *   distChannel  = 'cnb'       # harness 打包模式默认渠道
 *
 *   [server]
 *   host = '127.0.0.1'   # harness 默认监听地址（可被 --host / HTL_HARNESS_HOST 覆盖）
 *   port = 8787          # harness 默认端口（可被 --port / HTL_HARNESS_PORT 覆盖，0 = 随机）
 *
 * 注意 TOML 语法：`cnb = '…'` 与 `cnb.user = '…'` 在标准 TOML 里冲突（标量不能开子表），
 * 规范写法是 `cnb.url`；若有人写成裸键，`readEnv` 会先用 `normalizeEnvText` 把
 * 同表内有子键的裸键改写成 `cnb.url = …`，两种写法都能读。
 * 地址写不写尾随斜杠、带不带 .git 都一样，读出来统一归一。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** 依次尝试的配置文件名：新名优先，老名兜底（改名不影响已有克隆）。 */
const FILE_NAMES = ['.env.toml', '.env.yaml']

/** 实际生效的配置文件路径；都不存在时返回首选名（读取时报 ENOENT，调用方各自降级）。 */
export function envFile() {
  for (const name of FILE_NAMES) {
    const file = path.join(ROOT, name)
    if (fs.existsSync(file)) return file
  }
  return path.join(ROOT, FILE_NAMES[0])
}

const CONFIG_PARTS = ['core', 'script']
const CONFIG_SOURCES = ['local', 'remote']

let cache = null

const TABLE_LINE = /^\s*\[([^\]]+)\]\s*(?:#.*)?$/
const KEY_LINE = /^(\s*)([A-Za-z0-9_.-]+)\s*=\s*(.*)$/

/**
 * 兼容「地址写裸键 + 同表再写子键」的写法：
 *   cnb = 'https://…'
 *   cnb.user = 'hutolu'
 * TOML 不允许标量再开子表（`Cannot redefine key 'cnb'`），这里把同一张表里
 * 带 `cnb.xxx` 子键的裸 `cnb = '…'` 视作 `cnb.url = '…'`，再交给解析器。
 * 只认裸键、只在本表内生效，其它内容原样保留。
 */
export function normalizeEnvText(text) {
  const lines = String(text || '').split(/\r?\n/)
  const bare = new Map() // table → Set(裸键)
  const prefixes = new Map() // table → Set(点号前缀)
  let table = ''
  for (const line of lines) {
    const header = TABLE_LINE.exec(line)
    if (header) {
      table = header[1].trim()
      continue
    }
    const hit = KEY_LINE.exec(line)
    if (!hit) continue
    const key = hit[2]
    if (key.includes('.')) {
      const prefix = key.split('.')[0]
      if (!prefixes.has(table)) prefixes.set(table, new Set())
      prefixes.get(table).add(prefix)
    } else {
      if (!bare.has(table)) bare.set(table, new Set())
      bare.get(table).add(key)
    }
  }

  const rewrite = new Map() // `${table}\u0000${key}` → true
  for (const [name, keys] of bare) {
    const sub = prefixes.get(name)
    if (!sub) continue
    for (const key of keys) if (sub.has(key)) rewrite.set(name + '\u0000' + key, true)
  }
  if (!rewrite.size) return text

  table = ''
  return lines
    .map((line) => {
      const header = TABLE_LINE.exec(line)
      if (header) {
        table = header[1].trim()
        return line
      }
      const hit = KEY_LINE.exec(line)
      if (!hit) return line
      const key = hit[2]
      if (key.includes('.') || !rewrite.has(table + '\u0000' + key)) return line
      return hit[1] + key + '.url = ' + hit[3]
    })
    .join('\n')
}

/** 读取 `.env.toml`（TOML 语法，Bun 自带解析器）；不传 file 时按 `.env.toml` → `.env.yaml` 找。 */
export function readEnv(file = envFile()) {
  if (cache && cache.file === file) return cache.data
  const text = fs.readFileSync(file, 'utf8')
  const parser = globalThis.Bun && globalThis.Bun.TOML
  if (!parser) throw new Error('需要 bun 运行以解析 ' + path.basename(file))
  const data = parser.parse(normalizeEnvText(text))
  cache = { file, data }
  return data
}

function textOf(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** 地址归一：去掉首尾空白、尾随斜杠与 .git 后缀（配置里写不写尾斜杠结果一致）。 */
export function normalizeUrl(value) {
  return textOf(value).replace(/\/+$/, '').replace(/\.git$/, '')
}

/**
 * [repos] 段归一：`{ cnb: { url, user, email, token }, github: { … } }`。
 * 地址为空的渠道直接丢弃（= 该渠道未配置，构建与推送都会忽略）。
 */
export function normalizeRepos(section) {
  const repos = {}
  for (const [id, value] of Object.entries(section || {})) {
    // 兼容「整条只有地址」：`cnb = 'https://…'` 且没有 cnb.xxx 子键
    const entry = typeof value === 'string' ? { url: value } : value && typeof value === 'object' ? value : null
    if (!entry) continue
    const url = normalizeUrl(entry.url)
    if (!url) continue
    repos[id] = {
      url,
      user: textOf(entry.user) || textOf(entry.name),
      email: textOf(entry.email),
      token: textOf(entry.token),
      branch: textOf(entry.branch),
    }
  }
  return repos
}

export function reposConfig() {
  return normalizeRepos(readEnv().repos)
}

/**
 * [configs] 段归一：`{ core: { local, remote }, script: { local, remote } }`。
 * 只返回写了的字段，缺项由调用方回退（harness 有自己的仓库内置默认值）。
 */
export function normalizeConfigs(section) {
  const configs = {}
  for (const part of CONFIG_PARTS) {
    const entry = section && section[part]
    if (!entry || typeof entry !== 'object') continue
    const picked = {}
    for (const source of CONFIG_SOURCES) {
      const value = textOf(entry[source])
      if (value) picked[source] = value
    }
    if (Object.keys(picked).length) configs[part] = picked
  }
  return configs
}

export function configsConfig() {
  return normalizeConfigs(readEnv().configs)
}

/**
 * [server] 段归一：harness 本地测试服务的默认监听地址 `{ host, port }`。
 * port 允许数字或纯数字字符串（0 = 随机端口），越界或非法一律丢弃（调用方回落内置默认）。
 */
export function normalizeServer(section) {
  const entry = section && typeof section === 'object' ? section : {}
  const server = {}
  const host = textOf(entry.host)
  if (host) server.host = host
  const raw = typeof entry.port === 'number' ? entry.port : typeof entry.port === 'string' ? Number(entry.port.trim()) : NaN
  if (Number.isInteger(raw) && raw >= 0 && raw <= 65535) server.port = raw
  return server
}

export function serverConfig() {
  return normalizeServer(readEnv().server)
}

/** `[dirs]` 段：渠道 dist 工作树根与 harness 默认渠道。 */
export function normalizeDirs(section) {
  const entry = section && typeof section === 'object' ? section : {}
  return {
    distRoot: textOf(entry.distRoot) || '../dist',
    distChannel: textOf(entry.distChannel) || 'cnb',
  }
}

export function dirsConfig() {
  return normalizeDirs(readEnv().dirs)
}

/** 渠道 dist 分支工作树的绝对根目录（默认 main/../dist）。 */
export function distRoot() {
  return path.resolve(ROOT, dirsConfig().distRoot)
}

/** 旧的 `[remote]` / `[local]` 两段写法（`core` / `script` 各一个地址），仅作兼容回退。 */
export function legacyConfigs() {
  const env = readEnv()
  const legacy = {}
  for (const source of CONFIG_SOURCES) {
    const section = env[source]
    if (!section || typeof section !== 'object') continue
    const picked = {}
    for (const part of CONFIG_PARTS) {
      const value = textOf(section[part])
      if (value) picked[part] = value
    }
    if (Object.keys(picked).length) legacy[source] = picked
  }
  return legacy
}
