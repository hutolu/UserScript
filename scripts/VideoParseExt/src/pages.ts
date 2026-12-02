import { META, createStandardPages, setPage } from '@hutolu/core'
// 仓库内脚本同目录的图标：构建期内联成 data URI，作为关于页头部 logo 的主图。
import iconSvg from '../icon.svg?raw'
import { PACKAGE } from './package'
import { checkUpdate, prefs, save, started } from './state'
import {
  authUntil,
  banner,
  blocked,
  canSkip,
  configs,
  continueGate,
  gate,
  graceUntil,
  obtain,
  retryGate,
  scene,
  skipGate,
  submitGate,
  syncConfig,
} from './gate'
import ParsePage from './pages/ParsePage.vue'
import ManagePage from './pages/ManagePage.vue'
import SettingsPage from './pages/SettingsPage.vue'

/**
 * 页面表：开始页 / 关于页 / 检查更新 / 广告位内容由核心统一装配（createStandardPages），
 * 本文件只交出本脚本的差异项：业务页表与元数据。
 */
const { panelPageList, autoCheckOnAbout, checkForUpdates, setDonateMode, adItem } =
  createStandardPages(
    {
      gate,
      scene,
      authUntil,
      graceUntil,
      canSkip,
      blocked,
      obtain,
      configs,
      banner,
      submitGate,
      retryGate,
      continueGate,
      skipGate,
      syncConfig,
    },
    {
      pages: () => [
        { key: 'parse', label: '解析', component: ParsePage, on: () => ({ navigate: (key: string) => setPage(key) }) },
        { key: 'manage', label: '整理', component: ManagePage, on: () => ({ navigate: (key: string) => setPage(key) }) },
        { key: 'settings', label: '设置', component: SettingsPage },
      ],
      slug: PACKAGE.slug,
      title: META.title || '视频无水印解析',
      version: META.version || __HTL_VERSION__,
      identity: PACKAGE.identity,
      description: PACKAGE.description,
      icon: 'data:image/svg+xml,' + encodeURIComponent(iconSvg),
      started,
      prefs,
      save,
      checkUpdate: (channel) => checkUpdate(channel),
    },
  )

export { panelPageList, autoCheckOnAbout, checkForUpdates, setDonateMode, adItem }
