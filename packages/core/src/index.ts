/**
 * @hutolu/core 公共入口。
 *
 * 这是脚本唯一允许 import 的出口（`import { mountPanel } from '@hutolu/core'`），
 * 目录内部的相对引用一律指向具体模块，不在包内二次经过本文件，避免循环依赖。
 *
 * 分层：
 * - `ui/`          面板外壳与页面组件（无状态，数据由 app 层注入）
 * - `app/`         装配层：挂载、面板状态、页面注册表、标准页、脚本元信息
 * - `gate/`        门禁状态机 `createGate`
 * - `theme/`       色板 / 站点暗色探测 / Vuetify 选项
 * - `composables/` 轻量交互状态（toast / confirm / progress / 广告位动作）
 * - `lib/`         纯 TS 能力：gm、storage、net、download、zip、markdown…
 * - `lib/promo/`   授权与远端配置域：access、promo-config、file-config
 * - `types/`       共享类型；`iconsets/` 品牌图标；`styles/` 面板样式表
 * - `vendor/`      IIFE 打包入口（构建产物 core.min.js）
 */
export { default as PanelShell } from './ui/layout/PanelShell.vue'
export { default as PanelOutlet } from './ui/layout/PanelOutlet.vue'
export { default as StartGate } from './ui/pages/gate/StartGate.vue'
export type { GateConfigItem } from './types/GateConfigItem'
export type { GateConfigKey } from './types/GateConfigKey'
export { default as AboutPage } from './ui/pages/about/AboutPage.vue'
export type { AboutUpdate } from './types/AboutUpdate'
export type { AboutMeta } from './types/AboutMeta'
export type { AboutIdentity } from './types/AboutIdentity'
export type { AboutLink } from './types/AboutLink'
export { default as PromoAd } from './ui/overlays/PromoAd.vue'
export { default as ToastHost } from './ui/overlays/ToastHost.vue'
export { default as ConfirmHost } from './ui/overlays/ConfirmHost.vue'
export { default as TaskProgress } from './ui/overlays/TaskProgress.vue'
export { default as FabMenu } from './ui/FabMenu.vue'
export type { FabAction } from './types/FabAction'
export { beginProgress, updateProgress, endProgress, cancelProgress } from './composables/progress'
export { panel, openPanel, closePanel, setPage } from './app/panel'
export type { PanelPageKey } from './app/panel'
export { installPanelPages, panelPages, activePanelPage, resolvePage } from './app/pages'
export type { PanelPageDef } from './app/pages'
export { installScriptMeta, scriptMeta } from './app/script-meta'
export type { ScriptMeta } from './app/script-meta'
export { createGate } from './gate'
export type {
  GateBundle,
  GateScene,
  GateState,
  GateExtraConfigs,
  ConfigRefresh,
  ConfigRefreshState,
} from './gate'
export { createStandardPages } from './app/standard-pages'
export type { StandardPages, StandardPagesOptions, UpdateCheckResult } from './app/standard-pages'
export { usePromoAction } from './composables/promo-action'
export type { PromoHandlers } from './composables/promo-action'
export { mountPanel } from './app/mount'
export type { MountPanelOptions, PanelHandle } from './app/mount'
export {
  applyTheme,
  configureTheme,
  htlThemes,
  siteDark,
  themeState,
} from './theme'
export type { ResolvedTheme, ThemePreference, ThemeStorage } from './theme'
export { showToast } from './composables/toast'
export { confirmAction } from './composables/confirm'
export { htlVuetifyOptions } from './theme/vuetify'
export * from './lib'
