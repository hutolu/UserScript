import { compareVersion } from '../net'
import { promoConfig, type PromoPayload } from './promo-config'
import { readValue, writeValue } from '../storage'

export const DAY = 24 * 60 * 60 * 1000
export const TTL = DAY
export const GRACE = 7 * DAY
export const GRACE_PASSWORD = 30 * DAY
export const PASSWORD_AUTH = 30 * DAY
export const CACHE_RETAIN = 30 * DAY
const VERSION_RE = /^\d+\.\d{1,3}\.\d{1,3}(?:\.\d{1,3})?$/

export type AccessRecord = {
  confirmedVersion: string
  maxSeenVersion: string
  activatedAt: number
  gateMode: string
  gateFp: string
  passwordAuthAt: number
  checksum?: string
}

export type AccessInput = {
  now: number
  version: string
  record?: AccessRecord | null
  payload?: PromoPayload | null
  loading?: boolean
  failed?: boolean
}

function hash(value: string): string {
  let h = 2166136261
  const text = String(value || '')
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

export function validVersion(value: unknown): boolean {
  return typeof value === 'string' && VERSION_RE.test(value)
}

export function maxVersion(a: string, b: string): string {
  return compareVersion(a, b) >= 0 ? a : b
}

function checksum(prefix: string, record: AccessRecord): string {
  return hash(
    [
      prefix,
      record.confirmedVersion || '',
      record.maxSeenVersion || '',
      String(record.activatedAt || 0),
      record.gateMode || '',
      record.gateFp || '',
      String(record.passwordAuthAt || 0),
    ].join('|'),
  )
}

function normalizeRecord(raw: unknown): AccessRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<AccessRecord>
  const confirmed = value.confirmedVersion == null ? '' : String(value.confirmedVersion)
  const seen = value.maxSeenVersion == null ? '' : String(value.maxSeenVersion)
  if (confirmed && !validVersion(confirmed)) return null
  if (seen && !validVersion(seen)) return null
  return { ...value, confirmedVersion: confirmed, maxSeenVersion: seen } as AccessRecord
}

function accessKey(scriptId: string) {
  return 'hutolu-' + scriptId + '-access-v1'
}
function latestKey(scriptId: string) {
  return 'hutolu-' + scriptId + '-latest-v1'
}

export function readLatest(prefix: string): string {
  const value = readValue<unknown>(latestKey(prefix), '')
  return validVersion(value) ? String(value) : ''
}

export function writeLatest(prefix: string, value: string): string {
  if (!validVersion(value)) return ''
  writeValue(latestKey(prefix), value)
  return value
}

export function writeRecord(prefix: string, record: AccessRecord): AccessRecord {
  const next: AccessRecord = {
    confirmedVersion: record.confirmedVersion || '',
    maxSeenVersion: record.maxSeenVersion || record.confirmedVersion || '',
    activatedAt: record.activatedAt || 0,
    gateMode: record.gateMode || '',
    gateFp: record.gateFp || '',
    passwordAuthAt: record.passwordAuthAt || 0,
  }
  next.checksum = checksum(prefix, next)
  writeValue(accessKey(prefix), next)
  return next
}

export function readRecord(prefix: string, version: string, latest?: string): AccessRecord | null {
  const raw = readValue<unknown>(accessKey(prefix), null)
  const record = normalizeRecord(raw)
  if (!record) return null
  if (typeof record.checksum !== 'string' || checksum(prefix, record) !== record.checksum) return null
  const cached = validVersion(latest) ? String(latest) : readLatest(prefix)
  const bound = maxVersion(version, cached || record.maxSeenVersion)
  if (compareVersion(record.confirmedVersion, bound) > 0) return null
  if (compareVersion(record.maxSeenVersion, version) < 0) {
    record.maxSeenVersion = version
    return writeRecord(prefix, record)
  }
  return record
}

export function touch(prefix: string, version: string): AccessRecord | null {
  const raw = readValue<unknown>(accessKey(prefix), null)
  const record = normalizeRecord(raw)
  if (!record) return null
  if (typeof record.checksum !== 'string' || checksum(prefix, record) !== record.checksum) return null
  if (validVersion(version) && compareVersion(version, record.maxSeenVersion) > 0) {
    record.maxSeenVersion = version
    return writeRecord(prefix, record)
  }
  return record
}

export function passwordValid(record: AccessRecord | null, now: number): boolean {
  return !!(record && record.passwordAuthAt && now - record.passwordAuthAt < PASSWORD_AUTH)
}

export function graceOf(record: AccessRecord | null, now: number): number {
  return passwordValid(record, now) ? GRACE_PASSWORD : GRACE
}

export function evaluate(input: AccessInput) {
  const now = input.now
  const version = input.version
  const record = input.record || null
  const payload = input.payload || null
  const loading = !!input.loading
  const failed = !!input.failed
  const age = payload && payload.at ? now - payload.at : Infinity
  const gate = payload && payload.gate ? payload.gate : null
  const mode = gate && gate.mode ? gate.mode : 'none'
  const gateFp = payload ? payload.gateFp || (gate ? promoConfig.gateFingerprint(gate) : 'none') : 'none'

  const pwValid = passwordValid(record, now)
  const graceMs = graceOf(record, now)
  const dataState =
    !payload || !payload.at ? 'expired' : age < TTL ? 'fresh' : age < graceMs ? 'grace' : 'expired'
  const firstUse = !record || !record.confirmedVersion
  const versionAdvanced =
    !!record && !!record.confirmedVersion && compareVersion(version, record.confirmedVersion) > 0
  const configChanged =
    !!record &&
    !!record.confirmedVersion &&
    !!payload &&
    !!payload.at &&
    (record.gateMode !== mode || (mode !== 'none' && record.gateFp !== gateFp))
  const versionNeedsStart = firstUse || configChanged
  const previousMode = record && record.gateMode ? record.gateMode : 'none'
  const passwordRequired = mode === 'password'
  /** 强制门禁：要求授权码但没有任何可用凭据（`crc32` 为空），作者等于暂停使用。 */
  const blockedGate = promoConfig.gateBlocked(gate)
  const upgradeRequired = mode === 'upgrade' && !!gate?.minVersion && compareVersion(version, gate.minVersion) < 0
  const passwordDataOk = !!payload && !!payload.at && age < GRACE_PASSWORD
  /**
   * 授权码什么时候才需要回开始页：没有有效授权（从未验证 / 30 天许可期已过），
   * 或者作者把可用码清空（强制门禁）。
   *
   * 许可期内、门槛配置也没变 → 直接进业务页，不再每次启动都要求重新输码。
   */
  const passwordNeedsStart = passwordRequired && (!pwValid || blockedGate)
  const canContinue =
    !!record && !versionNeedsStart && !passwordNeedsStart && !upgradeRequired && dataState !== 'fresh' && failed

  let canPrimary = false
  if (!upgradeRequired && !loading) {
    // 授权码模式要求配置数据还在 30 天许可窗口内；其余模式只要不是「什么都没有」就能继续。
    canPrimary = passwordRequired ? passwordDataOk : dataState !== 'expired' || !!record
  }

  const primaryVisible = !upgradeRequired && !canContinue && !loading
  const retryVisible = !upgradeRequired && (dataState !== 'fresh' || failed)
  const warningVisible = retryVisible
  /**
   * 是否需要开始页：只看「内容」——首次使用、门槛配置变了、强制升级、授权码需要验证。
   *
   * 配置缓存是否过期（`dataState`）不再单独拦人：过期时先用本地缓存放行，再后台拉一次
   * 远端做内容比对，真的变了才会被退回开始页。否则每天第一次打开都被踢进开始页，
   * 断网时更是永远出不去。
   */
  const needStart = versionNeedsStart || upgradeRequired || passwordNeedsStart

  return {
    now,
    version,
    record,
    payload,
    loading,
    failed,
    age,
    gate,
    mode,
    gateFp,
    pwValid,
    graceMs,
    dataState,
    firstUse,
    versionAdvanced,
    configChanged,
    versionNeedsStart,
    previousMode,
    passwordRequired,
    passwordNeedsStart,
    blockedGate,
    upgradeRequired,
    passwordDataOk,
    canContinue,
    continueVisible: canContinue,
    canPrimary,
    primaryVisible,
    retryVisible,
    warningVisible,
    needStart,
  }
}

export type AccessDecision = ReturnType<typeof evaluate>

export const access = {
  DAY,
  TTL,
  GRACE,
  GRACE_PASSWORD,
  PASSWORD_AUTH,
  CACHE_RETAIN,
  validVersion,
  compareVersion,
  maxVersion,
  checksum,
  readRecord,
  writeRecord,
  touch,
  readLatest,
  writeLatest,
  passwordValid,
  graceOf,
  evaluate,
}
