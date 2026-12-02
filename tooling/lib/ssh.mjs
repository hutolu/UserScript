/**
 * ssh - 2026/12/01 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 *
 * 凭据核对：`.env.toml [repos].<id>.token` 里放的东西可能是
 *   - SSH 公钥（`ssh-ed25519 AAAA… comment`）：核对本机 ~/.ssh 下有没有对应私钥，
 *     没有就说明这条配置只是「记录」，推送时会 Permission denied；
 *   - PAT（`ghp_…` / `github_pat_…` 之类）：SSH 远端用不到，如实提示而不是假装成功。
 * 只做本地判断，不联网、不打印完整凭据。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const SSH_PREFIX = /^(ssh-|ecdsa-|sk-ssh-|sk-ecdsa-)/

/** 形如 SSH 公钥（类型 + base64 + 可选注释）。 */
export function isSshPublicKey(value) {
  return SSH_PREFIX.test(String(value || '').trim())
}

/** 拆出 `{ type, blob, comment }`；不是公钥时返回 null。 */
export function parsePublicKey(value) {
  const parts = String(value || '').trim().split(/\s+/)
  if (parts.length < 2 || !SSH_PREFIX.test(parts[0])) return null
  return { type: parts[0], blob: parts[1], comment: parts.slice(2).join(' ') }
}

/** 本机 ~/.ssh 下的所有公钥（`*.pub`），按 blob 比对用。 */
export function localPublicKeys(home = os.homedir()) {
  const dir = path.join(home, '.ssh')
  let names = []
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.pub'))
  } catch {
    return []
  }
  const keys = []
  for (const name of names) {
    const file = path.join(dir, name)
    try {
      const parsed = parsePublicKey(fs.readFileSync(file, 'utf8'))
      if (parsed) keys.push({ file, ...parsed })
    } catch {
      /* 读不到就跳过，不因为一个坏文件中断 */
    }
  }
  return keys
}

/**
 * 判断凭据状态：
 *   kind: none | ssh-key | token
 *   state: ok（本机有对应私钥）| missing（公钥在本机找不到私钥）| unused（PAT 对 SSH 远端无用）| none
 */
export function inspectCredential(token, options = {}) {
  const value = String(token || '').trim()
  if (!value) return { kind: 'none', state: 'none', file: '', message: '未配置凭据（走 git 自身认证）' }
  const parsed = parsePublicKey(value)
  if (!parsed) {
    return {
      kind: 'token',
      state: 'unused',
      file: '',
      message: '凭据不是 SSH 公钥（形如 PAT）；当前远端走 SSH，token 不参与认证',
    }
  }
  const hit = localPublicKeys(options.home).find((key) => key.blob === parsed.blob)
  if (hit) {
    return {
      kind: 'ssh-key',
      state: 'ok',
      file: hit.file,
      message: 'SSH 公钥 ' + parsed.type + ' 已匹配本机私钥 ' + shortPath(hit.file),
    }
  }
  return {
    kind: 'ssh-key',
    state: 'missing',
    file: '',
    message: 'SSH 公钥 ' + parsed.type + ' 在本机 ~/.ssh 下没有对应私钥；需把私钥放进来或换一条公钥',
  }
}

function shortPath(file) {
  const home = os.homedir()
  return file.startsWith(home) ? '~' + file.slice(home.length).replace(/\\/g, '/') : file
}
