/**
 * B 站 av 号与 BV 号离线互转（无需请求）。
 * 算法来自社区通行的 base58 变换：av170001 ↔ BV17x411w7KC、av80433022 ↔ BV1GJ411x7h7。
 */

const TABLE = 'fZodR9XQDSUm21yCkr6zBqiveYah8bt4xsWpHnJE7jL5VG3guMTKNPAwcF'
const POS = [11, 10, 3, 8, 4, 6]
const XOR = 177451812
const ADD = 8728348608

const INDEX: Record<string, number> = {}
for (let index = 0; index < TABLE.length; index += 1) INDEX[TABLE[index]] = index

/** av 号 → BV 号；接受 `AV170001` / `av170001` / `170001`，非法返回空串。 */
export function avToBv(value: string | number): string {
  const raw = String(value ?? '').trim().replace(/^av/i, '')
  if (!/^\d+$/.test(raw)) return ''
  const aid = Number(raw)
  if (!Number.isSafeInteger(aid) || aid <= 0) return ''
  const mixed = (aid ^ XOR) + ADD
  if (!Number.isSafeInteger(mixed)) return ''
  const chars = 'BV1  4 1 7  '.split('')
  for (let index = 0; index < POS.length; index += 1) {
    chars[POS[index]] = TABLE[Math.floor(mixed / 58 ** index) % 58]
  }
  return chars.join('')
}

/** BV 号 → av 数字；只接受 `BV` + 10 位，非法返回空串。 */
export function bvToAv(value: string): string {
  const bv = String(value || '').trim()
  if (!/^BV[0-9A-Za-z]{10}$/.test(bv)) return ''
  let sum = 0
  for (let index = 0; index < POS.length; index += 1) {
    const digit = INDEX[bv[POS[index]]]
    if (digit === undefined) return ''
    sum += digit * 58 ** index
  }
  const mixed = sum - ADD
  if (mixed < 0 || mixed > 0xffffffff) return ''
  const aid = mixed ^ XOR
  return aid > 0 ? String(aid) : ''
}
