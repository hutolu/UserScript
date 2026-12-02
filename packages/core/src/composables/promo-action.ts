import type { Ref } from 'vue'

/** 广告位动作的处理回调：@donate / @about / @update 之外的语义交给脚本。 */
export type PromoHandlers = {
  /** `@donate?mode=codes` 的 mode 参数已解析好。 */
  donate?: (mode: 'reward' | 'codes') => void
  about?: () => void
  update?: () => void
}

/**
 * 广告位 `@action` 的统一分派：`@动词?参数` 走 handlers，app 协议链接
 * （mailto / tel / 微信 / 支付宝等）建临时 `<a>` 触发，http(s) 新开页。
 * 两个脚本这段逐字相同，所以下沉到核心；脚本只写三个 handler。
 */
export function usePromoAction(banner: Ref<{ href?: string } | null | undefined>, handlers: PromoHandlers) {
  return function runAdAction() {
    const href = String(banner.value?.href || '')
    if (!href) return
    const action = /^@([a-z][\w-]*)(?:\?(\S*))?$/i.exec(href)
    if (action) {
      const name = action[1].toLowerCase()
      if (name === 'donate') {
        const params = new URLSearchParams(action[2] || '')
        handlers.donate?.(params.get('mode') === 'codes' ? 'codes' : 'reward')
      } else if (name === 'about') {
        handlers.about?.()
      } else if (name === 'update') {
        handlers.update?.()
      }
      return
    }
    if (/^(mailto|tel|sms|wx|weixin|alipay|alipays|mqq|whatsapp):/i.test(href)) {
      const link = document.createElement('a')
      link.href = href
      link.rel = 'noopener'
      link.style.display = 'none'
      document.body.append(link)
      link.click()
      link.remove()
      return
    }
    if (/^https?:/i.test(href)) window.open(href, '_blank', 'noopener')
  }
}
