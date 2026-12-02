export const MS = {
  timeout: 5000,
  saveDebounce: 400,
  scanDebounce: 150,
  badgeDebounce: 150,
  closeAnim: 240,
  infoFilterDebounce: 120,
  toast: 2600,
  copyFlash: 1200,
  updateTimeout: 15000,
}

export const LATENCY = { fast: 500, normal: 1600, slow: 5000 }

/** 本地时区的 YYYY/MM/DD HH:mm:ss（补零，24 小时制）。 */
export function formatStamp(time: number): string {
  const d = new Date(time)
  const p = (n: number) => String(n).padStart(2, '0')
  return (
    d.getFullYear() +
    '/' + p(d.getMonth() + 1) +
    '/' + p(d.getDate()) +
    ' ' + p(d.getHours()) +
    ':' + p(d.getMinutes()) +
    ':' + p(d.getSeconds())
  )
}
