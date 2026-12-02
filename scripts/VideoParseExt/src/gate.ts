import { createGate } from '@hutolu/core'
import { PACKAGE } from './package'
import { started } from './state'

/**
 * 门禁：状态与动作全部来自核心的 createGate。
 * 本脚本没有独立的远端脚本配置（解析规则随版本发布），只有核心配置一块。
 */
export const {
  gate,
  scene,
  authUntil,
  graceUntil,
  canSkip,
  blocked,
  obtain,
  configs,
  banner,
  initGate,
  retryGate,
  submitGate,
  continueGate,
  skipGate,
  syncConfig,
} = createGate({
  scriptId: PACKAGE.slug,
  started,
})
