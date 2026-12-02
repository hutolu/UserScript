import { watch, watchEffect, type Component } from 'vue'
import { createVuetify } from 'vuetify'
import type { DefaultsInstance } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createMakoo, inject } from '@makoojs/core'
import { createVueAdapter, VuePlugin } from '@makoojs/vue'
import { htlDisplayOptions, htlVuetifyOptions } from '../theme/vuetify'
import { attachThemeRuntime, htlThemes } from '../theme'
import { MS } from '../lib/time'
import { gm } from '../lib/gm'
import { openPanel, panel, setPage } from './panel'
import { installPanelPages, type PanelPageDef } from './pages'

/**
 * 统一挂载入口。
 *
 * 之前两个脚本各抄一份 120 行的「建宿主 → shadow → 注入 CSS → createVuetify →
 * createMakoo → core.apply → panel.open watch → 菜单命令」，除了 HOST_TAG 完全一致。
 * 现在这些都归核心，脚本只交「宿主标签 + 根组件 + 页面表 + 主题读写」。
 */
export interface MountPanelOptions {
  /** 宿主自定义元素标签，同时用作启动守卫的键（两脚本同页运行时互不干扰）。 */
  hostTag: string
  /** 脚本根组件（渲染 PanelShell + PanelOutlet + 底部广告 + 全局宿主）。 */
  component: Component
  /** 页面表 getter：函数形式可读取响应式状态，条件页（未过门禁）自行过滤。 */
  pages: () => PanelPageDef[]
  /** 初始页面 key；缺省取页面表第一项。 */
  defaultPage?: string
  /** 脚本自有样式（`panel.scss?style`），注入到影子根。 */
  style?: HTMLStyleElement
  /** 菜单命令行为；默认只打开面板。 */
  onMenu?: () => void
  /** 脚本级 Vuetify 默认值覆盖（合并到 `htlVuetifyOptions.defaults` 之后）。 */
  vuetify?: { defaults?: DefaultsInstance }
  /** 挂载完成回调（拿 core / vuetify / host）。 */
  onReady?: (context: { core: unknown; vuetify: unknown; host: HTMLElement; root: ShadowRoot }) => void
}

export interface PanelHandle {
  host: HTMLElement
  root: ShadowRoot
  vuetify: unknown
  core: unknown
}

/**
 * 面板内的滚轮只作用于光标下最顶层的滚动容器：到边界即停，
 * 绝不透传给下层布局，也绝不滚动外部页面。
 */
function installWheelGuard(root: ShadowRoot) {
  const isScrollable = (node: EventTarget) => {
    if (!(node instanceof HTMLElement)) return false
    const { overflowY } = getComputedStyle(node)
    if (overflowY !== 'auto' && overflowY !== 'scroll') return false
    // 内容不溢出（滚动条是摆设）的不算滚动容器，继续往外找。
    return node.scrollHeight - node.clientHeight > 1
  }
  const handleWheel = (raw: Event) => {
    const event = raw as WheelEvent
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
    const down = delta > 0
    for (const node of event.composedPath()) {
      if (!isScrollable(node)) continue
      const el = node as HTMLElement
      const atTop = el.scrollTop <= 0
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
      if ((down && atBottom) || (!down && atTop)) {
        // 该容器此方向已到边界：吞掉，不链到下层。
        event.preventDefault()
      }
      // 其余情况交给原生滚动（滚动容器自带 overscroll-behavior: contain 兜底）。
      return
    }
    // 光标下没有可滚容器（顶栏/底栏/静态弹层/遮罩）：不动，页面也不动。
    event.preventDefault()
  }
  root.addEventListener('wheel', handleWheel as EventListener, { passive: false })
}

function createShadowVueAdapter(getMount: () => HTMLElement, onError?: (error: unknown) => void) {
  const base = createVueAdapter()
  return {
    name: 'vue-shadow',
    mount(params: any) {
      const el = document.createElement('div')
      el.className = 'htl-mount'
      getMount().appendChild(el)
      const app = base.mount({ ...params, container: el })
      if (onError) app.config.errorHandler = (error: unknown) => onError(error)
      return { app, el }
    },
    unmount(handle: any) {
      base.unmount(handle.app)
      handle.el.remove()
    },
  }
}

export function mountPanel(options: MountPanelOptions): PanelHandle | null {
  const bootKey = `__htlBooted_${options.hostTag}`
  const scope = window as any
  if (scope[bootKey]) return null
  scope[bootKey] = true

  installPanelPages(options.pages)
  if (options.defaultPage) setPage(options.defaultPage)
  else if (!panel.page) setPage(options.pages()[0]?.key ?? '')

  const host = document.createElement(options.hostTag)
  host.setAttribute('popover', 'manual')
  host.setAttribute('data-turbo-permanent', '')
  document.documentElement.append(host)

  const root = host.attachShadow({ mode: 'open' })

  // `:host` 基础样式（显隐/字体/盒模型/面板动画）由 host.scss 经 @resource htl-css 注入。
  const getResourceText = (globalThis as any).GM_getResourceText
  const commonCss = typeof getResourceText === 'function' ? getResourceText('htl-css') || '' : ''
  if (commonCss) {
    const commonStyle = document.createElement('style')
    commonStyle.id = 'htl-common'
    commonStyle.textContent = commonCss
    root.append(commonStyle)
  }

  if (options.style) root.append(options.style)

  const themeStyle = document.createElement('style')
  themeStyle.id = 'htl-theme'
  root.append(themeStyle)

  const mount = document.createElement('div')
  mount.className = 'htl-mount'
  root.append(mount)

  const vuetify = createVuetify({
    components,
    directives,
    ...htlVuetifyOptions,
    defaults: {
      ...htlVuetifyOptions.defaults,
      ...options.vuetify?.defaults,
    },
    display: htlDisplayOptions,
    theme: {
      defaultTheme: 'light',
      scope: ':host',
      stylesheetId: 'htl-vuetify-theme',
      themes: { light: { ...htlThemes.light }, dark: { ...htlThemes.dark } },
    },
  })

  watchEffect(() => {
    themeStyle.textContent = vuetify.theme.styles.value
  })

  VuePlugin.use(vuetify)

  /**
   * 挂载/渲染失败时把错误写进影子根并强制打开面板：
   * 否则用户只会看到「面板打不开」，控制台里才知道原因。
   */
  const reportBootError = (error: unknown) => {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    let box = root.querySelector<HTMLElement>('.htl-boot-error')
    if (!box) {
      box = document.createElement('pre')
      box.className = 'htl-boot-error'
      box.style.cssText =
        'position:fixed;inset:0;z-index:1;margin:0;padding:16px;overflow:auto;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;background:rgb(var(--v-theme-surface, 255, 255, 255));color:rgb(var(--v-theme-error, 161, 31, 24))'
      root.append(box)
    }
    box.textContent = `[htl] 面板启动失败\n${message}\n\n${(error as Error)?.stack ?? ''}`
    host.setAttribute('data-open', '')
  }

  // 必须先于 core.apply：脚本在 onMounted 里调 configureTheme，此时 runtime 必须已就绪。
  attachThemeRuntime(vuetify.theme, host)

  const core = createMakoo()
  core.useAdapter(createShadowVueAdapter(() => mount, reportBootError) as any)
  try {
    core.apply([
      inject({
        name: 'panel',
        injectAt: 'body',
        adapter: 'vue-shadow',
        component: options.component,
      }),
    ])
  } catch (error) {
    reportBootError(error)
  }

  let closeTimer = 0
  watch(
    () => panel.open,
    (open) => {
      window.clearTimeout(closeTimer)
      closeTimer = 0
      if (open) {
        host.setAttribute('data-open', '')
        try {
          host.showPopover()
        } catch {
          /* 不支持 popover 的宿主由 data-open 控制显示 */
        }
      } else {
        // 首次 immediate 为 false 时不等待退场
        if (!host.hasAttribute('data-open')) return
        closeTimer = window.setTimeout(() => {
          try {
            host.hidePopover()
          } catch {
            /* 未打开时忽略 */
          }
          host.removeAttribute('data-open')
        }, MS.closeAnim)
      }
    },
    { immediate: true },
  )

  gm.registerMenuCommand('打开面板', options.onMenu ?? (() => openPanel()))
  installWheelGuard(root)

  // 与 gate 的 localBypass 同口径：?gate=1 是强制演示门禁，此时不自动开面板
  if (/^(localhost|127\.0\.0\.1)$/i.test(location.hostname) && !location.search.includes('gate=1')) openPanel()

  const handle: PanelHandle = { host, root, vuetify, core }
  // 按宿主标签分键：同一页面挂多个脚本时不能互相覆盖调试入口
  scope.__htl = scope.__htl || {}
  scope.__htl[options.hostTag] = handle
  options.onReady?.(handle)
  return handle
}
