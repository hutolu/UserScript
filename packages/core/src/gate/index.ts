import { computed, reactive, watch, type ComputedRef, type Ref } from 'vue'
import {
  META,
  access,
  createConfig,
  crc32,
  crc32List,
  digest,
  readValue,
  writeValue,
  type AccessDecision,
  type PromoPayload,
} from '../lib'
import type { GateConfigItem } from "../types/GateConfigItem"

export type { GateConfigItem } from '../types/GateConfigItem'

export type GateScene = 'checking' | 'ready' | 'password' | 'refresh' | 'upgrade' | 'disabled'

export type ConfigRefreshState = 'updated' | 'same' | 'failed' | 'skipped'
export type ConfigRefresh = { state: ConfigRefreshState; version: number }

export type GateState = {
  loading: boolean
  failed: boolean
  payload: PromoPayload | null
  decision: AccessDecision | null
  error: string
  coreBusy: boolean
  /** 上次成功验证的授权码（仅本机回填输入框，不自动提交）。 */
  savedPassword: string
}

/** 脚本独立的远端配置块（GDP 的「脚本配置」）；没有就只渲染核心配置一块。 */
export type GateExtraConfigs = {
  items: () => GateConfigItem[]
  sync: (key: string) => Promise<ConfigRefresh>
}

export type GateBundle = {
  gate: GateState
  scene: ComputedRef<GateScene>
  /** 脚本级总开关：作者在脚本配置里写 `enable: false` 时为 true，整页停用。 */
  disabled: ComputedRef<boolean>
  authUntil: ComputedRef<number>
  graceUntil: ComputedRef<number>
  /** 宽限期内可跳过授权码直接使用。 */
  canSkip: ComputedRef<boolean>
  /** 强制门禁：要求授权码但列表为空，任何输入都不通过。 */
  blocked: ComputedRef<boolean>
  obtain: ComputedRef<string[]>
  configs: ComputedRef<GateConfigItem[]>
  banner: ComputedRef<PromoPayload['items'][number] | null>
  initGate(): Promise<void>
  retryGate(): Promise<void>
  submitGate(password?: string): Promise<void>
  continueGate(): void
  skipGate(): void
  syncConfig(key: string): Promise<ConfigRefresh>
  pullConfig(): Promise<ConfigRefresh>
  refreshConfig(): Promise<ConfigRefresh>
}

/** 手动刷新远端配置的最小间隔：5 分钟内只真正拉一次。 */
const CONFIG_REFRESH_GAP = 5 * 60 * 1000

const BANNER_URL = 'https://file.hovthen.com/config/cn.hutianliang.userscript/data.json'

/**
 * 门禁全套状态与动作，两个脚本共用一份实现。
 *
 * - `started` 是脚本侧的「已进入主界面」标记，门禁通过时由工厂写 true；
 * - `extraConfigs` 交给有独立远端配置的脚本（核心配置块永远有）；
 * - `pullConfig` 统一语义：本地免门禁时跳过，并恒返回刷新结果。
 */
export function createGate(options: {
  scriptId: string
  started: Ref<boolean>
  /**
   * 脚本级总开关（远端脚本配置的 `enable`）：为 true 时整个脚本停用。
   *
   * 这是作者主动下架，不是门禁：不给授权码输入、不给跳过，任何入口都不放行。
   */
  disabled?: () => boolean
  extraConfigs?: GateExtraConfigs
}): GateBundle {
  const SCRIPT_ID = options.scriptId
  const started = options.started
  const extra = options.extraConfigs
  const PASSCODE_KEY = 'hutolu-' + SCRIPT_ID + '-passcode-v1'

  const config = createConfig({
    bannerUrl: BANNER_URL,
    cacheKey: 'common-banner-v3',
    label: '广告',
    timeout: 15000,
  })

  const gate = reactive({
    loading: true,
    failed: false,
    payload: null as PromoPayload | null,
    decision: null as AccessDecision | null,
    error: '',
    /** 核心配置的同步状态。 */
    coreBusy: false,
    savedPassword: readValue<string>(PASSCODE_KEY, ''),
  })

  let record = access.touch(SCRIPT_ID, META.version) || access.readRecord(SCRIPT_ID, META.version, access.readLatest(SCRIPT_ID))

  const localBypass =
    /^(localhost|127\.0\.0\.1)$/i.test(location.hostname) && !location.search.includes('gate=1')

  /** 脚本被作者停用：优先于本地免门禁与一切判定。 */
  const disabled = computed(() => !!options.disabled?.())

  // 停用可能来自异步拉到的脚本配置：已经进了业务页也要立刻退回开始页。
  watch(disabled, (off) => {
    if (off) started.value = false
  })

  const scene = computed<GateScene>(() => {
    if (disabled.value) return 'disabled'
    if (localBypass) return 'ready'
    if (gate.loading || !gate.decision) return 'checking'
    const decision = gate.decision
    if (decision.upgradeRequired) return 'upgrade'
    if (decision.needStart && decision.passwordRequired) return 'password'
    if (decision.needStart && decision.dataState !== 'fresh') return 'refresh'
    return 'ready'
  })

  /**
   * 许可期 / 宽限期的到期时间戳（毫秒），0 = 没有。
   *
   * 许可期 = 密码授权时间 + 30 天硬到期；宽限期 = 同一基准 + 当前档宽限。
   * 基准取自访问记录，而不是「最近一次拉配置的时间」：授权状态没变，这两个期限
   * 就不会因为刷新配置（含开始页的自动同步）而往后滚动。
   */
  const authAt = computed(() => gate.decision?.record?.passwordAuthAt || 0)
  const graceFrom = computed(() => authAt.value || gate.decision?.record?.activatedAt || 0)

  const authUntil = computed(() => (authAt.value ? authAt.value + access.PASSWORD_AUTH : 0))

  const graceUntil = computed(() =>
    graceFrom.value ? graceFrom.value + (gate.decision?.graceMs || access.GRACE) : 0,
  )

  /**
   * 强制门禁：要求授权码但没有任何有效码（`crc32` 列表为空）。
   * 此时任何输入都不通过，也不允许跳过，等于暂停使用。
   */
  const blocked = computed(() => !!gate.decision?.blockedGate)

  /**
   * 宽限期内（宽限期到期时间还在未来）允许跳过授权码直接使用。
   *
   * 这条与强制门禁无关：列表为空只表示「没有码能验证通过」，宽限期内的老用户照样可以跳过，
   * 跳过本身不刷新授权锚点，不会把宽限期无限顺延。
   */
  const canSkip = computed(() => !!gate.decision?.passwordRequired && graceUntil.value > Date.now())

  /** 授权码页按钮下方的提示，来自配置的 `passcode.obtain`，按顺序逐条渲染。 */
  const obtain = computed(() => gate.decision?.gate?.obtain || [])

  /** 开始页「配置」步骤的配置块：核心配置 + 脚本自己的远端配置（如有）。 */
  const configs = computed<GateConfigItem[]>(() => [
    {
      key: 'core',
      localVersion: gate.payload?.version || 0,
      remoteVersion: gate.payload?.remoteVersion || (gate.payload && !gate.payload.fromCache ? gate.payload.version : 0),
      at: gate.payload?.at || 0,
      failed: !!gate.payload?.failed,
      error: gate.payload?.error || '',
      busy: gate.coreBusy,
    },
    ...(extra ? extra.items() : []),
  ])

  /**
   * 配置页每块配置上的「同步」按钮：按 key 分派，各自只拉自己那份。
   * 结果交给调用方展示（开始页只对手动点击弹提示，自动探测不弹）。
   */
  async function syncConfig(key: string): Promise<ConfigRefresh> {
    if (key === 'core') return pullConfig()
    if (extra) return extra.sync(key)
    return { state: 'skipped', version: 0 }
  }

  function syncAcceptedVersion(decision: AccessDecision) {
    if (!record || decision.needStart || decision.dataState !== 'fresh') return
    if (
      record.confirmedVersion === META.version &&
      record.gateMode === decision.mode &&
      record.gateFp === decision.gateFp
    ) {
      return
    }
    record = access.writeRecord(SCRIPT_ID, {
      confirmedVersion: META.version,
      maxSeenVersion: access.maxVersion(META.version, access.readLatest(SCRIPT_ID) || record.maxSeenVersion),
      activatedAt: record.activatedAt || Date.now(),
      gateMode: decision.mode,
      gateFp: decision.gateFp,
      passwordAuthAt: record.passwordAuthAt || 0,
    })
  }

  /**
   * 用新的远端载荷重算判定。
   *
   * `settle` 决定这次重算能不能「顺手放行」：只有首次加载 / 重试这类整页初始化才允许，
   * 开始页里单独同步某一块配置时必须传 false——否则用户只是点了下「刷新」，
   * 判定一旦变成不用进门禁就会把 `started` 置 true，面板立刻从「开始」跳到业务页，
   * 当前所在的步骤（配置 / 授权码）被直接丢掉。
   *
   * 反向也成立：初始化时若拉到的新配置让判定变成「需要开始页」（门槛改了、授权到期），
   * 已经进入业务页的要退回开始页，让用户重新确认。
   */
  function decide(payload: PromoPayload | null, loading: boolean, failed: boolean, settle = true) {
    gate.payload = payload
    gate.failed = failed
    gate.decision = access.evaluate({
      now: Date.now(),
      version: META.version,
      record,
      payload,
      loading,
      failed,
    })
    if (!settle || loading || !gate.decision || disabled.value) return
    if (!gate.decision.needStart) {
      started.value = true
      syncAcceptedVersion(gate.decision)
    } else {
      started.value = false
    }
  }

  /**
   * 初始化门禁：先用本地缓存立刻判定，再拉一次配置做内容比对。
   *
   * 配置缓存（`createConfig` 构造时已读入）在 TTL 内不联网，过期才真正请求远端，
   * 因此「每次打开面板都先进开始页」不会再发生：缓存过期也照样放行，
   * 只有拉到的新配置真的改了门槛（`configChanged`）或授权到期，才会退回开始页。
   */
  async function initGate() {
    // 脚本停用：连配置都不用等，直接停在停用页
    if (disabled.value) {
      gate.loading = false
      return
    }
    if (localBypass) {
      gate.loading = false
      started.value = true
      return
    }
    // 有本地缓存就先判定（可能直接进业务页），没有才显示「正在检查配置」。
    const cached = config.get()
    gate.loading = !cached
    if (cached) decide(cached, false, !!cached.failed)

    const payload = await config.load(false)
    gate.loading = false
    decide(payload, false, payload.failed)
  }

  async function retryGate() {
    gate.loading = true
    gate.error = ''
    const payload = await config.load(true)
    gate.loading = false
    decide(payload, false, payload.failed)
  }

  /**
   * 强制拉取远端配置：不看本地缓存的 TTL，也不看 5 分钟间隔（开始页按钮用）。
   * 有没有更新只看配置里的 `version` 数字（和本地缓存比），不看抓取时间。
   * 拉取失败保留现有判定、继续用本地缓存，不把正在使用的人踢回门禁页。
   *
   * 本地免门禁（localBypass）只影响「要不要进门禁」，不影响「取不取最新数据」：
   * 开始页预览里的同步按钮照样能拉（走 harness 的夹具/代理），否则点了毫无反应。
   *
   * 只更新数据、不放行：同步按钮是「拿最新内容」，不是「同意并继续」，
   * 判定变化（例如不需要再进门禁）不能顺手把页面推走，步骤由用户自己点底部按钮前进。
   */
  async function pullConfig(): Promise<ConfigRefresh> {
    const before = gate.payload?.version || 0
    if (gate.coreBusy) return { state: 'skipped', version: before }
    gate.coreBusy = true
    const payload = await config.load(true)
    gate.coreBusy = false
    if (payload.failed) {
      return { state: 'failed', version: payload.version || before }
    }
    decide(payload, false, false, false)
    return { state: payload.changed ? 'updated' : 'same', version: payload.version }
  }

  /** 「检查更新」顺带强制拉一次远端配置（广告位 + 门槛），5 分钟内只真正拉一次；重复点击直接跳过。 */
  let configRefreshedAt = 0
  async function refreshConfig(): Promise<ConfigRefresh> {
    const version = gate.payload?.version || 0
    const now = Date.now()
    if (now - configRefreshedAt < CONFIG_REFRESH_GAP) return { state: 'skipped', version }
    const result = await pullConfig()
    // 真正发起拉取才记时间戳：coreBusy 被跳过时不能白占这一次 5 分钟配额
    if (result.state !== 'skipped') configRefreshedAt = now
    return result
  }

  async function passwordOk(gateConfig: AccessDecision['gate'], password: string): Promise<boolean> {
    if (!gateConfig) return true
    if (gateConfig.password) return password === gateConfig.password
    // 配置了多个授权码时，命中任意一个即通过
    const codes = crc32List(gateConfig.crc32)
    if (codes.length) return codes.includes(crc32(password))
    if (gateConfig.sha256) return (await digest(password)) === gateConfig.sha256.toLowerCase()
    // 门禁开着却没有任何可用凭据 = 强制门禁：任何授权码都不通过
    return false
  }

  function approve(passwordVerified = false, keepAnchor = false) {
    const decision = gate.decision
    const latest = access.readLatest(SCRIPT_ID)
    record = access.writeRecord(SCRIPT_ID, {
      confirmedVersion: META.version,
      maxSeenVersion: access.maxVersion(META.version, latest || record?.maxSeenVersion || ''),
      // 跳过授权码不刷新授权锚点，避免宽限期被无限顺延
      activatedAt: keepAnchor ? record?.activatedAt || Date.now() : Date.now(),
      gateMode: decision?.mode || 'none',
      gateFp: decision?.gateFp || 'none',
      passwordAuthAt: passwordVerified ? Date.now() : record?.passwordAuthAt || 0,
    })
    started.value = true
  }

  /**
   * 开始页的主操作。步骤顺序是「授权（用户协议） → 配置 → 使用（授权码）」：
   * 最后一步校验授权码，通过就写记录并进入主界面；不需要授权码时直接放行。
   */
  async function submitGate(password = '') {
    if (gate.loading) return
    // 脚本停用：不给任何入口
    if (disabled.value) return
    if (scene.value === 'upgrade') {
      const href = gate.decision?.gate?.installUrl || META.installUrl
      if (href) window.open(href, '_blank', 'noopener')
      return
    }
    // 最后一步「使用」= 授权码验证：校验通过就直接放行（成功口令只留本机回填，不自动提交）。
    if (scene.value === 'password') {
      // 强制门禁（列表为空）不给任何入口，这里只做兜底，正常界面不会走到。
      if (blocked.value) {
        gate.error = '当前没有可用的授权码'
        return
      }
      const ok = await passwordOk(gate.decision?.gate || null, password)
      if (!ok) {
        gate.error = '授权码不正确'
        return
      }
      gate.error = ''
      // 只在本机记住最后一次成功验证的授权码，用于下次进开始页时回填（不自动提交）。
      if (password) {
        writeValue(PASSCODE_KEY, password)
        gate.savedPassword = password
      }
      approve(true)
      return
    }
    approve(false)
  }

  function continueGate() {
    if (disabled.value) return
    if (gate.decision?.canContinue) approve(false)
  }

  /** 跳过授权码：只在宽限期内可用，保留授权锚点。 */
  function skipGate() {
    if (disabled.value) return
    if (!canSkip.value) return
    approve(false, true)
  }

  const banner = computed(() => {
    const items = gate.payload?.items || []
    if (!items.length) return null
    return items[Math.floor(Math.random() * items.length)]
  })

  return {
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
  }
}
