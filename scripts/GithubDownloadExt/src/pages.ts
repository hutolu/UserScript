import { META, createStandardPages } from '@hutolu/core'
// 仓库内脚本同目录的图标：构建期内联成 data URI，品牌图标加载失败时回退用。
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
  refreshConfig,
  retryGate,
  scene,
  skipGate,
  submitGate,
  syncConfig,
} from './gate'
import InfoPage from './pages/InfoPage.vue'
import AccelPage from './pages/AccelPage.vue'
import ManagePage from './pages/ManagePage.vue'
import SettingsPage from './pages/SettingsPage.vue'

/**
 * 页面表：开始页 / 关于页 / 检查更新 / 广告位内容由核心统一装配（createStandardPages），
 * 本文件只交出本脚本的差异项：业务页表、关于页外链、手动检查顺带刷配置、元数据。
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
        { key: 'info', label: '信息', component: InfoPage },
        { key: 'accel', label: '加速', component: AccelPage },
        { key: 'manage', label: '整理', component: ManagePage },
        { key: 'settings', label: '设置', component: SettingsPage },
      ],
      aboutLinks: () => PACKAGE.links,
      refreshOnCheck: refreshConfig,
      slug: PACKAGE.slug,
      title: META.title || 'Github 下载扩展',
      version: META.version || __HTL_VERSION__,
      identity: PACKAGE.identity,
      description: PACKAGE.description,
      brand: 'github',
      icon: 'data:image/svg+xml,' + encodeURIComponent(iconSvg),
      started,
      prefs,
      save,
      checkUpdate: (channel) => checkUpdate(channel),
    },
  )

export { panelPageList, autoCheckOnAbout, checkForUpdates, setDonateMode, adItem }
