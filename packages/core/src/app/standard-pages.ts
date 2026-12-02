import { computed, ref, type ComputedRef, type Ref } from 'vue'
import AboutPage from '../ui/pages/about/AboutPage.vue'
import StartGate from '../ui/pages/gate/StartGate.vue'
import { CORE_CREDITS, type Credit } from '../lib/credits'
import { META } from '../lib/meta'
import { showToast } from '../composables/toast'
import { setPage } from './panel'
import { installScriptMeta } from './script-meta'
import type { PanelPageDef } from './pages'
import type { AboutIdentity } from '../types/AboutIdentity'
import type { AboutLink } from '../types/AboutLink'
import type { AboutUpdate } from '../types/AboutUpdate'
import type { ConfigRefresh, GateBundle } from '../gate'

/** 检查更新的原始结果（脚本自己实现，核心只负责把结果转成显示数据）。 */
export type UpdateCheckResult = {
  kind: 'latest' | 'newer' | 'older'
  remote?: string
  href?: string
} | null

/** 页面装配的脚本差异项：业务页表、关于页外链、手动检查是否顺带刷配置。 */
export type StandardPagesOptions = {
  /** 门禁通过后的业务页表（不含 start/about；各页自带 props/on）。 */
  pages: () => PanelPageDef[]
  /** 关于页额外外链（交流群、文档等）；缺省没有。 */
  aboutLinks?: () => AboutLink[]
  /** 手动检查更新时顺带强拉一次远端配置（GDP 有独立脚本配置时用）；缺省不拉。 */
  refreshOnCheck?: () => Promise<ConfigRefresh>
  /** 脚本元数据与关于页显示数据。 */
  slug: string
  title: string
  version: string
  identity: AboutIdentity
  description?: string
  /** 头部 logo：业务品牌图标名与仓库内 icon.svg 的内联地址。 */
  brand?: string
  icon?: string
  /** 脚本差异行为。 */
  started: Ref<boolean>
  prefs: { channel?: string }
  save(): void
  checkUpdate(channel: string): Promise<UpdateCheckResult>
}

export type StandardPages = {
  panelPageList(): PanelPageDef[]
  autoCheckOnAbout(activeKey: string): void
  checkForUpdates(): Promise<void>
  setDonateMode(mode: 'reward' | 'codes'): void
  adItem: ComputedRef<{ tag: string; text: string; href: string; src: string; alt: string }>
}

/**
 * 标准面板装配：开始页 / 关于页 / 检查更新 / 广告位内容，两个脚本共用一份实现。
 * 脚本只交差异项（业务页表、外链、是否顺带刷配置）与自身元数据。
 */
export function createStandardPages(
  gateBundle: Pick<
    GateBundle,
    | 'gate'
    | 'scene'
    | 'authUntil'
    | 'graceUntil'
    | 'canSkip'
    | 'blocked'
    | 'obtain'
    | 'configs'
    | 'banner'
    | 'submitGate'
    | 'retryGate'
    | 'continueGate'
    | 'skipGate'
    | 'syncConfig'
  >,
  options: StandardPagesOptions,
): StandardPages {
  const { started, prefs, save } = options
  const refreshOnCheck = options.refreshOnCheck

  installScriptMeta(() => ({
    id: options.slug,
    name: options.title,
    version: options.version,
    channel: META.channel,
    repo: META.repo?.repo,
    brand: options.brand,
    icon: options.icon,
    built: META.buildTime,
  }))

  const aboutDonateMode = ref<'reward' | 'codes'>('reward')
  const channel = ref(prefs.channel || META.channel)
  const checking = ref(false)
  /** 最近一次手动检查完成的时间戳；0 = 本次会话还没手动查过。 */
  const checkAt = ref(0)
  /** 检查结果只有数据：kind / 远端版本 / 目标通道，句子由关于页的组件写。 */
  const update = ref<AboutUpdate | null>(null)
  let autoChecked = false

  async function doCheck(manual = true) {
    if (checking.value) return
    const key = channel.value
    if (manual) autoChecked = true
    checking.value = true
    // 手动检查顺带强制拉一次远端配置（广告位 + 门槛），5 分钟内只拉一次；
    // 有没有更新只看配置里的 version 数字。
    if (manual && refreshOnCheck) {
      void refreshOnCheck()
        .then((result) => {
          if (result.state === 'updated') showToast('配置已更新至 v' + result.version, 'success')
          else if (result.state === 'same') showToast('配置已是最新（v' + result.version + '）', 'info')
          else if (result.state === 'failed') showToast('远端配置拉取失败', 'warning')
        })
        .catch(() => {
          /* 配置刷新失败不影响版本检查结果 */
        })
    }
    const raw = await options.checkUpdate(key)
    if (key !== channel.value) {
      checking.value = false
      doCheck(manual)
      return
    }
    checking.value = false
    const result: AboutUpdate | null = raw
      ? {
          kind: raw.kind,
          remote: raw.remote,
          cross: key !== META.channel,
          target: key,
          href: key !== META.channel ? META.channels[key] || raw.href : raw.href,
        }
      : null
    if (!result) autoChecked = false
    if (!manual) {
      update.value = result && (result.kind === 'newer' || result.cross) ? result : null
      return
    }
    update.value = result
    checkAt.value = Date.now()
  }

  function changeChannel(key: string) {
    channel.value = key
    prefs.channel = key === META.channel ? '' : key
    save()
    update.value = null
    doCheck()
  }

  /** 关于页连点图标回到开始页。 */
  function previewStart() {
    started.value = false
    setPage('start')
  }

  const aboutPage: PanelPageDef = {
    key: 'about',
    label: '关于',
    component: AboutPage,
    props: () => ({
      meta: {
        title: options.title,
        version: options.version,
        buildTime: META.buildTime,
        description: META.description || options.description,
      },
      identity: options.identity,
      links: options.aboutLinks ? options.aboutLinks() : [],
      credits: CORE_CREDITS as Credit[],
      channel: channel.value,
      checking: checking.value,
      checkedAt: checkAt.value,
      update: update.value,
      donateMode: aboutDonateMode.value,
    }),
    on: () => ({
      check: () => doCheck(),
      channel: (key: string) => changeChannel(key),
      restart: previewStart,
      'update:donateMode': (value: 'reward' | 'codes') => {
        aboutDonateMode.value = value
      },
    }),
  }

  const startPage: PanelPageDef = {
    key: 'start',
    label: '开始',
    component: StartGate,
    props: () => ({
      scene: gateBundle.scene.value,
      busy: gateBundle.gate.loading,
      error: gateBundle.gate.error,
      canContinue: !!gateBundle.gate.decision?.canContinue,
      authUntil: gateBundle.authUntil.value,
      graceUntil: gateBundle.graceUntil.value,
      obtain: gateBundle.obtain.value,
      configs: gateBundle.configs.value,
      passwordRequired: !!gateBundle.gate.decision?.passwordRequired,
      savedPassword: gateBundle.gate.savedPassword,
      canSkip: gateBundle.canSkip.value,
      blocked: gateBundle.blocked.value,
    }),
    on: () => ({
      primary: () => gateBundle.submitGate(),
      retry: gateBundle.retryGate,
      continue: gateBundle.continueGate,
      /** 配置块同步：手动点击完成后弹提示（与检查更新的提示语一致），自动探测不弹。 */
      sync: (key: string, manual?: boolean) => {
        void gateBundle.syncConfig(key).then((result) => {
          if (!manual) return
          if (result.state === 'updated') showToast('配置已更新至 v' + result.version, 'success')
          else if (result.state === 'same') showToast('配置已是最新（v' + result.version + '）', 'info')
          else if (result.state === 'failed') showToast('远端配置拉取失败', 'warning')
        })
      },
      password: (value: string) => gateBundle.submitGate(value),
      /** 宽限期内跳过授权码：直接开始使用。 */
      skip: () => gateBundle.skipGate(),
    }),
  }

  return {
    panelPageList: () =>
      started.value ? [...options.pages(), aboutPage] : [startPage, aboutPage],

    /** 切到关于页时静默检查一次更新（每会话一次）。 */
    autoCheckOnAbout(activeKey: string) {
      if (activeKey !== 'about' || !started.value || autoChecked) return
      autoChecked = true
      doCheck(false)
    },

    /** 广告位 `@update` 动作复用关于页的检查逻辑。 */
    checkForUpdates() {
      return doCheck()
    },

    /** 广告位 `@donate?mode=codes` 指定打赏页签。 */
    setDonateMode(mode: 'reward' | 'codes') {
      aboutDonateMode.value = mode
    },

    /** 广告位内容：远端 banner 优先，没有就退回打赏提示。 */
    adItem: computed(
      () =>
        gateBundle.banner.value || {
          tag: '打赏',
          text: '喜欢这个脚本吗？打赏作者',
          href: '@donate',
          src: '',
          alt: '',
        },
    ),
  }
}
