import { createGate } from '@hutolu/core'
import { PACKAGE } from './package'
import { bundle, pullScriptConfig, scriptConfig, scriptConfigState } from './config'
import { started } from './state'

/**
 * 门禁：状态与动作全部来自核心的 createGate，本文件只交出
 * 「本脚本是谁、已进入主界面的标记、以及独立的脚本配置块」。
 */
export const {
  gate,
  scene,
  disabled,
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
  pullConfig,
  refreshConfig,
} = createGate({
  scriptId: PACKAGE.slug,
  started,
  // 脚本总开关：远端脚本配置里 enable: false 时整个脚本停用（缺省启用）
  disabled: () => !bundle.enabled,
  extraConfigs: {
    items: () => [
      {
        key: 'script',
        localVersion: scriptConfig.get()?.version || 0,
        remoteVersion:
          scriptConfig.get()?.remoteVersion || (scriptConfig.get() && !scriptConfig.get()!.fromCache ? scriptConfig.get()!.version : 0),
        at: scriptConfig.get()?.at || 0,
        failed: !!scriptConfig.get()?.failed,
        error: scriptConfig.get()?.error || '',
        busy: scriptConfigState.busy,
      },
    ],
    sync: () => pullScriptConfig(),
  },
})
