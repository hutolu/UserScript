const patterns = {
  os: {
    windows: /(?:^|[^a-z])(?:windows|win(?:32|64)?|win[-_])(?:[^a-z]|$)|\.(?:exe|msi|msix)$/i,
    macos: /(?:^|[^a-z])(?:macos|mac-os|darwin|osx|mac)(?:[^a-z]|$)|\.(?:dmg|pkg)$/i,
    linux: /(?:^|[^a-z])(?:linux|gnu|musl)(?:[^a-z]|$)|\.(?:appimage|deb|rpm|snap|flatpak)$/i,
    android: /(?:^|[^a-z])android(?:[^a-z]|$)|\.apk$/i,
    ios: /(?:^|[^a-z])ios(?:[^a-z]|$)|\.ipa$/i,
  },
  arch: {
    x64: /(?:^|[^a-z0-9])(?:x86[_-]64|amd64|x64|win64|64bit|64-bit|macintel)(?:[^a-z0-9]|$)/i,
    arm64: /(?:^|[^a-z0-9])(?:arm64|aarch64|apple[ _-]?silicon|silicon|macarm64)(?:[^a-z0-9]|$)/i,
    x86: /(?:^|[^a-z0-9])(?:i386|i686|ia32|win32|x86(?![_-]?64)|386|32bit|32-bit)(?:[^a-z0-9]|$)/i,
    armv7: /(?:^|[^a-z0-9])(?:armv7|armhf|armv6|arm32)(?:[^a-z0-9]|$)/i,
    universal: /(?:^|[^a-z0-9])(?:universal2?|noarch|any)(?:[^a-z0-9]|$)/i,
  },
}

const labels = {
  os: { windows: 'Windows', macos: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS', unknown: '未知系统' },
  arch: { x64: 'x64', arm64: 'ARM64', x86: 'x86', armv7: 'ARMv7', universal: '通用', unknown: '未知架构' },
}

export type PlatformProfile = { os: string; arch: string }

function detect(): PlatformProfile {
  if (typeof navigator === 'undefined') return { os: 'unknown', arch: 'unknown' }
  const ua = navigator.userAgent || ''
  const info = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || ''
  let os = 'unknown'
  if (/Android/i.test(ua) || /Android/i.test(info)) os = 'android'
  else if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) os = 'ios'
  else if (/Windows|Win32|Win64/i.test(ua) || /Win/i.test(info)) os = 'windows'
  else if (/Mac OS X|Macintosh|MacIntel/i.test(ua) || /Mac/i.test(info)) os = 'macos'
  else if (/Linux|X11/i.test(ua) || /Linux/i.test(info)) os = 'linux'

  const fingerprint = ua + ' ' + info
  let arch = 'unknown'
  if (/arm64|aarch64|apple[ _-]?silicon|MacArm64/i.test(fingerprint)) arch = 'arm64'
  else if (/Win64|x86_64|amd64|x64|MacIntel/i.test(fingerprint)) arch = 'x64'
  else if (/i386|i686|ia32|x86(?!_64)/i.test(fingerprint)) arch = 'x86'

  return { os, arch }
}

const profile = detect()
let pending: Promise<PlatformProfile> | null = null

function refine(): Promise<PlatformProfile> {
  if (pending) return pending
  const data = (navigator as Navigator & { userAgentData?: { getHighEntropyValues?: (keys: string[]) => Promise<{ architecture?: string; bitness?: string }> } }).userAgentData
  if (!data || typeof data.getHighEntropyValues !== 'function') {
    pending = Promise.resolve(profile)
    return pending
  }
  pending = data
    .getHighEntropyValues(['architecture', 'bitness'])
    .then((value) => {
      const arch = String(value.architecture || '').toLowerCase()
      if (arch === 'arm') profile.arch = value.bitness === '64' ? 'arm64' : 'armv7'
      else if (arch === 'x86') profile.arch = value.bitness === '64' ? 'x64' : 'x86'
      return profile
    })
    .catch(() => profile)
  return pending
}

function labelOf(kind: keyof typeof labels, key: string): string {
  const group = labels[kind] as Record<string, string>
  return group[key] || group.unknown || key || ''
}

export const platform = { detect, refine, labelOf, patterns, labels, profile }
