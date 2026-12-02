/** 配置缓存的硬过期时间：超过就必须重新拉一次（和配置自身的 TTL 对齐）。 */
export const CACHE_TTL = 24 * 60 * 60 * 1000

/** 缓存是否已经过期（超过 24 小时），过期必须重新拉。 */
export function isStale(at?: number) {
  return !!at && Date.now() - at >= CACHE_TTL
}
