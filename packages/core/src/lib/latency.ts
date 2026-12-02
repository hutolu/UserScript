import { LATENCY } from './time'

function rank(value: unknown): number {
  if (value === 'ok') return 0
  if (typeof value === 'number') return value > LATENCY.slow ? 2 : 0
  if (value == null) return 1
  if (value === 'timeout') return 2
  return 3
}

function isFailed(value: unknown): boolean {
  return value === 'error' || value === 'timeout' || (typeof value === 'number' && Number.isFinite(value) && value > LATENCY.slow)
}

function format(value: unknown, labels?: Record<string, string>): string {
  const text = labels || {}
  if (typeof value === 'number') return Math.round(value) + ' ms'
  if (value === 'ok') return text.ok || '可用'
  if (value === 'timeout') return text.timeout || '超时'
  if (value === 'error') return text.fail || '失败'
  return '—'
}

export const latency = { rank, isFailed, format }
