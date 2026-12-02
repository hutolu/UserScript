import { avToBv, bvToAv } from './bv'
import type { PlatformId } from './types'

/** 同一实体的「原始 ID」与「人性化代号」；单形态时两侧相同。 */
export type IdPair = {
  id: string
  code: string
}

export function isNumeric(value: string): boolean {
  return /^\d+$/.test(String(value || '').trim())
}

/**
 * 内容 ID / 代号：
 * - B 站：id 保留 av/cv 前缀（BV 页离线转 av，av 页离线转 BV），code 给 BV；cv 无 BV 时回落 id。
 * - Telegram：id 保留 `channel/42` 整串，code 取频道（`c/` 去掉 `c`）。
 * - 微博：id 保留 fid，code 取冒号后的 mid。
 * - 其余平台只有一种形态，id = code。
 */
export function contentIds(platform: PlatformId | null, raw: string): IdPair {
  const value = String(raw || '').trim()
  if (!value) return { id: '', code: '' }

  if (platform === 'bilibili') {
    if (/^BV[0-9A-Za-z]{10}$/.test(value)) {
      const aid = bvToAv(value)
      return aid ? { id: 'av' + aid, code: value } : { id: value, code: value }
    }
    const av = /^av(\d+)$/i.exec(value)
    if (av) {
      const id = 'av' + av[1]
      return { id, code: avToBv(av[1]) || id }
    }
    const cv = /^cv(\d+)$/i.exec(value)
    if (cv) {
      const id = 'cv' + cv[1]
      return { id, code: id }
    }
    return { id: value, code: value }
  }

  if (platform === 'telegram') {
    const parts = value.split('/').filter(Boolean)
    const message = parts[parts.length - 1] || ''
    if (parts.length >= 2 && /^\d+$/.test(message)) {
      const channel = parts[0] === 'c'
        ? parts.slice(1, -1).join('/')
        : parts.slice(0, -1).join('/')
      return { id: value, code: channel || value }
    }
    return { id: value, code: value }
  }

  if (platform === 'weibo') {
    const fid = /^([^:]+):(\d+)$/.exec(value)
    if (fid) return { id: value, code: fid[2] }
  }

  return { id: value, code: value }
}

/**
 * 用户 / 合集：默认 id = code = 平台原值（单形态回落）。
 * B 站合集 `ml123` 例外：id=123（数字）、code=ml123（公开代号）。
 */
export function entityIds(platform: PlatformId | null, raw: string, kind: 'user' | 'collection'): IdPair {
  const value = String(raw || '').trim()
  if (!value) return { id: '', code: '' }
  if (platform === 'bilibili' && kind === 'collection') {
    const ml = /^ml(\d+)$/i.exec(value)
    if (ml) return { id: ml[1], code: value }
  }
  return { id: value, code: value }
}
