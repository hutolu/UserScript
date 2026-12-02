import { openPage } from '../../state'

/** 页内链接一律走脚本自己的打开逻辑（同标签打开 / 交给 GM 处理）。 */
export function follow(url: string): void {
  if (url) openPage(url)
}

/** 只显示域名（去掉 www.），解析失败就原样返回。 */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
