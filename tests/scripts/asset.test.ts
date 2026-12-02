import { describe, expect, test } from 'bun:test'
import {
  compatibleAssets,
  platformLabel,
  recommendedAsset,
  scoreAsset,
} from '../../scripts/GithubDownloadExt/src/core/asset'
import type { ReleaseAsset } from '../../scripts/GithubDownloadExt/src/core/types'

function assets(names: string[]): ReleaseAsset[] {
  return names.map((name) => ({
    name,
    size: 0,
    url: 'https://github.com/example/tool/releases/download/v1/' + name,
  }))
}

const POWERSHELL = assets([
  'PowerShell-7.5.13-win-x64.msi',
  'PowerShell-7.5.13-win-x64.zip',
  'PowerShell-7.5.13-win-arm64.msi',
  'PowerShell-7.5.13.msixbundle',
  'PowerShell-7.5.13-linux-x64.tar.gz',
  'PowerShell-7.5.13-osx-arm64.tar.gz',
  'hashes.sha256',
])

describe('recommendedAsset', () => {
  test('Windows x64 推荐 msi 并优先于 zip', () => {
    const profile = { os: 'windows', arch: 'x64' }
    expect(recommendedAsset(POWERSHELL, profile)?.name).toBe('PowerShell-7.5.13-win-x64.msi')
    expect(scoreAsset('PowerShell-7.5.13-win-x64.msi', profile)).toBeGreaterThan(
      scoreAsset('PowerShell-7.5.13-win-x64.zip', profile),
    )
  })

  test('Linux arm64 推荐 aarch64 rpm', () => {
    const list = assets([
      'powershell-7.5.13-1.cm.aarch64.rpm',
      'powershell-7.5.13-linux-arm64.tar.gz',
      'powershell-7.5.13-win-x64.msi',
    ])
    expect(recommendedAsset(list, { os: 'linux', arch: 'arm64' })?.name).toBe(
      'powershell-7.5.13-1.cm.aarch64.rpm',
    )
  })

  test('macOS arm64 推荐 pkg', () => {
    const list = assets([
      'PowerShell-7.5.13-osx-arm64.pkg',
      'PowerShell-7.5.13-osx-arm64.tar.gz',
      'PowerShell-7.5.13-osx-x64.pkg',
    ])
    expect(recommendedAsset(list, { os: 'macos', arch: 'arm64' })?.name).toBe(
      'PowerShell-7.5.13-osx-arm64.pkg',
    )
  })

  test('只有通用资产时回落到通用项', () => {
    const list = assets(['Tool-1.0.dmg', 'Tool-1.0-universal.dmg'])
    expect(recommendedAsset(list, { os: 'macos', arch: 'x64' })?.name).toBe(
      'Tool-1.0-universal.dmg',
    )
  })

  test('校验和与签名永不推荐', () => {
    const list = assets(['hashes.sha256', 'Tool-1.0.sig'])
    expect(scoreAsset('hashes.sha256', { os: 'windows', arch: 'x64' })).toBe(-1)
    expect(recommendedAsset(list, { os: 'windows', arch: 'x64' })).toBeNull()
  })
})

describe('compatibleAssets', () => {
  test('排除推荐项、其他系统与其他架构资产', () => {
    const list = compatibleAssets(POWERSHELL, { os: 'windows', arch: 'x64' })
    const names = list.map((item) => item.name)
    expect(names).not.toContain('PowerShell-7.5.13-win-x64.msi')
    expect(names).toContain('PowerShell-7.5.13-win-x64.zip')
    // 无架构标注的 Windows 安装包按扩展名归属系统，进兼容集
    expect(names).toContain('PowerShell-7.5.13.msixbundle')
    // ARM64 / 其他系统对 x64 Windows 不可用，绝不进兼容集
    expect(names).not.toContain('PowerShell-7.5.13-win-arm64.msi')
    expect(names.some((name) => name.includes('linux') || name.includes('osx'))).toBe(false)
  })

  test('扩展名判定跨系统安装包为不兼容', () => {
    expect(scoreAsset('Tool-1.0.exe', { os: 'macos', arch: 'x64' })).toBeLessThan(50)
    expect(scoreAsset('Tool-1.0.dmg', { os: 'macos', arch: 'x64' })).toBeGreaterThanOrEqual(50)
    // macos 下 dmg 是唯一可用项 → 成为推荐项；exe 绝不进推荐或兼容集
    const list = assets(['Tool-1.0.exe', 'Tool-1.0.dmg'])
    expect(recommendedAsset(list, { os: 'macos', arch: 'x64' })?.name).toBe('Tool-1.0.dmg')
    expect(compatibleAssets(list, { os: 'macos', arch: 'x64' }).map((item) => item.name)).not.toContain('Tool-1.0.exe')
  })

  test('只有其他架构可下时推荐为空而不是推荐不兼容项', () => {
    const list = assets(['PowerShell-7.5.13-win-arm64.msi', 'PowerShell-7.5.13-win-arm64.zip'])
    expect(recommendedAsset(list, { os: 'windows', arch: 'x64' })).toBeNull()
    expect(compatibleAssets(list, { os: 'windows', arch: 'x64' })).toEqual([])
  })

  test('Windows x64：PowerShell 实况——osx pkg 绝不进推荐/兼容范围', () => {
    const list = assets([
      'hashes.sha256',
      'powershell-7.7.0-osx-arm64.pkg',
      'powershell-7.7.0-osx-x64.pkg',
      'powershell-7.7.0-linux-x64.tar.gz',
      'PowerShell-7.7.0.msixbundle',
      'PowerShell-7.7.0-win-arm64.zip',
      'PowerShell-7.7.0-win-fxdependent.zip',
      'PowerShell-7.7.0-win-fxdependentWinDesktop.zip',
      'PowerShell-7.7.0-win-x64.zip',
    ])
    const profile = { os: 'windows', arch: 'x64' }
    expect(recommendedAsset(list, profile)?.name).toBe('PowerShell-7.7.0-win-x64.zip')
    expect(compatibleAssets(list, profile).map((item) => item.name)).toEqual([
      'PowerShell-7.7.0.msixbundle',
      'PowerShell-7.7.0-win-fxdependent.zip',
      'PowerShell-7.7.0-win-fxdependentWinDesktop.zip',
    ])
    expect(scoreAsset('powershell-7.7.0-osx-arm64.pkg', profile)).toBeLessThan(50)
  })
})

describe('platformLabel', () => {
  test('组合已知系统与架构', () => {
    expect(platformLabel({ os: 'windows', arch: 'x64' })).toBe('Windows · x64')
    expect(platformLabel({ os: 'windows', arch: 'unknown' })).toBe('Windows')
    expect(platformLabel({ os: 'unknown', arch: 'arm64' })).toBe('ARM64')
    expect(platformLabel({ os: 'unknown', arch: 'unknown' })).toBe('')
  })
})
