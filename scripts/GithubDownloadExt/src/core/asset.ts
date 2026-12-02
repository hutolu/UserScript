import { platform } from '@hutolu/core'
import type { ReleaseAsset } from './types'

export type AssetProfile = { os: string; arch: string }

const METADATA =
  /\.(?:sha1|sha256|sha512|md5|sig|asc|pem|cert|txt|json|ya?ml|toml|pdb|nupkg|snupkg|symbols|blockmap)$/i
const INSTALLER = /\.(?:msi|msix|msixbundle|appx|appxbundle|exe|dmg|pkg|deb|rpm|apk|apks|appimage)$/i
const ARCHIVE = /\.(?:zip|7z|tar\.gz|tgz|tar\.xz|tar\.bz2|tar)$/i

const OS_KEYS = ['windows', 'macos', 'linux', 'android', 'ios']
const ARCH_KEYS = ['x64', 'arm64', 'x86', 'armv7', 'universal']

/** 安装包扩展名 → 所属系统：名字没写系统词时按格式归属（如 msixbundle 属 Windows）。 */
const FORMAT_OS: Array<[RegExp, string]> = [
  [/\.(?:msi|msix|msixbundle|appx|appxbundle|exe)$/i, 'windows'],
  [/\.(?:dmg|pkg)$/i, 'macos'],
  [/\.(?:deb|rpm|appimage)$/i, 'linux'],
  [/\.(?:apk|apks)$/i, 'android'],
]

const patterns = platform.patterns as unknown as Record<string, Record<string, RegExp>>

function hit(group: 'os' | 'arch', key: string, value: string): boolean {
  const pattern = patterns[group]?.[key]
  return pattern instanceof RegExp ? pattern.test(value) : false
}

function formatOsOf(name: string): string {
  for (const [pattern, key] of FORMAT_OS) if (pattern.test(name)) return key
  return ''
}

export function isBinaryAsset(name: string): boolean {
  const value = String(name || '')
  return !!value && !METADATA.test(value)
}

export function platformLabel(profile: AssetProfile): string {
  const os = profile.os && profile.os !== 'unknown' ? platform.labelOf('os', profile.os) : ''
  const arch = profile.arch && profile.arch !== 'unknown' ? platform.labelOf('arch', profile.arch) : ''
  const parts = [os, arch].filter(Boolean)
  return parts.length ? parts.join(' · ') : ''
}

export function scoreAsset(name: string, profile: AssetProfile): number {
  if (!isBinaryAsset(name)) return -1
  const osKey = profile.os || 'unknown'
  const archKey = profile.arch || 'unknown'
  // 名字带系统词按词判定；没带时按安装包扩展名归属系统（msixbundle → Windows 等）
  const explicitOs = osKey !== 'unknown' && OS_KEYS.some((key) => hit('os', key, name))
  const formatOs = osKey !== 'unknown' && !explicitOs ? formatOsOf(name) : ''
  const osHit = (explicitOs && hit('os', osKey, name)) || (!!formatOs && formatOs === osKey)
  const archHit = archKey !== 'unknown' && hit('arch', archKey, name)
  const universal = hit('arch', 'universal', name)
  const otherOs = explicitOs
    ? OS_KEYS.some((key) => key !== osKey && hit('os', key, name))
    : !!formatOs && formatOs !== osKey
  const otherArch = ARCH_KEYS.some(
    (key) => key !== archKey && key !== 'universal' && hit('arch', key, name),
  )

  let score: number
  if (otherOs) score = 0
  else if (osHit && archHit) score = 100
  else if (osHit && universal) score = 80
  else if (osHit && otherArch) score = 20
  // 系统匹配但明示了别的架构 → 不兼容（20）；系统匹配且没写架构 → 视为通用可用（50）
  else if (osHit) score = 50
  else if (archHit) score = 50
  else if (otherArch) score = 30
  else score = 40

  if (score > 0) {
    if (INSTALLER.test(name)) score += 6
    else if (ARCHIVE.test(name)) score += 2
  }
  return score
}

export function rankAssets(assets: ReleaseAsset[], profile: AssetProfile): ReleaseAsset[] {
  return [...(assets || [])].sort((left, right) => {
    const diff = scoreAsset(right.name, profile) - scoreAsset(left.name, profile)
    if (diff) return diff
    if (left.name.length !== right.name.length) return left.name.length - right.name.length
    return left.name.localeCompare(right.name, 'zh-CN')
  })
}

/** 推荐/兼容的门槛：系统匹配且架构匹配或通用（100/80/50）。
 *  其他架构（30）与其他系统（0）对当前平台不可用，绝不推荐也不进兼容集。 */
const SUITABLE = 50

export function recommendedAsset(
  assets: ReleaseAsset[],
  profile: AssetProfile,
): ReleaseAsset | null {
  const ranked = rankAssets(assets, profile)
  const first = ranked[0]
  return first && scoreAsset(first.name, profile) >= SUITABLE ? first : null
}

export function compatibleAssets(
  assets: ReleaseAsset[],
  profile: AssetProfile,
): ReleaseAsset[] {
  const recommended = recommendedAsset(assets, profile)
  return rankAssets(assets, profile)
    .filter((asset) => scoreAsset(asset.name, profile) >= SUITABLE && asset.name !== recommended?.name)
    .slice(0, 8)
}
