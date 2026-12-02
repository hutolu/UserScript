import { gm } from './gm'

export function readValue<T>(key: string, fallback: T): T {
  return gm.getValue(key, fallback)
}

export function writeValue(key: string, value: unknown): void {
  gm.setValue(key, value)
}

export function removeValue(key: string): void {
  const g = globalThis as Record<string, unknown>
  try {
    const legacy = g.GM_deleteValue
    if (typeof legacy === 'function') {
      ;(legacy as (key: string) => void)(key)
      return
    }
    const modern = g.GM as { deleteValue?: (key: string) => void } | undefined
    modern?.deleteValue?.(key)
  } catch {
    /* 只留内存 */
  }
}
