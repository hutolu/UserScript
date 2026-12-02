import { latency } from '@hutolu/core'

const FAST_MS = 800

export function latencyColor(value: unknown) {
  if (value == null) return undefined
  if (latency.isFailed(value)) return 'error'
  if (value === 'ok') return 'success'
  return typeof value === 'number' && value <= FAST_MS ? 'success' : 'primary'
}
