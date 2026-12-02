import { reactive } from 'vue'

/**
 * 主题集中管理。
 *
 * 色板、语义色、阴影与透明度档位全部交给 Vuetify 官方主题；
 * 脚本只需提供「偏好读/写」，两者都走脚本存储（GM），键名 hutolu-<脚本目录名>-theme-v1。
 */
export type ThemePreference = 'light' | 'dark' | 'auto'
export type ResolvedTheme = 'light' | 'dark'

export interface ThemeStorage {
  read: () => ThemePreference
  write: (value: ThemePreference) => void
}

export const htlThemes = {
  light: {
    dark: false,
    colors: {
      primary: '#3F51B5',
      secondary: '#256B68',
      info: '#0B5FA5',
      success: '#1F6B3B',
      warning: '#8A5A00',
      error: '#A11F18',
      background: '#F5F6F8',
      surface: '#FFFFFF',
      'surface-bright': '#FFFFFF',
      'surface-light': '#F5F6F8',
      'surface-variant': '#E7E9EE',
      'on-background': '#1F2328',
      'on-surface': '#1F2328',
      'on-surface-variant': '#57606A',
      'on-primary': '#FFFFFF',
      'on-info': '#FFFFFF',
      'on-success': '#FFFFFF',
      'on-warning': '#FFFFFF',
      'on-error': '#FFFFFF',
    },
    variables: {
      'theme-overlay-multiplier': 1,
      'shadow-color': '#0F172A',
      'shadow-overlay-opacity': 0.22,
    },
  },
  dark: {
    dark: true,
    colors: {
      primary: '#8C9EFF',
      secondary: '#54B6B2',
      info: '#82B7FF',
      success: '#7BD88F',
      warning: '#E3B341',
      error: '#FFB4AB',
      background: '#181818',
      surface: '#242424',
      'surface-bright': '#3A3A3A',
      'surface-light': '#2E2E2E',
      'surface-variant': '#3A3A3A',
      'on-background': '#E6E6E6',
      'on-surface': '#E6E6E6',
      'on-surface-variant': '#E0E0E0',
      'on-primary': '#1F2328',
      'on-info': '#1F2328',
      'on-success': '#1F2328',
      'on-warning': '#1F2328',
      'on-error': '#3B0907',
    },
    variables: {
      'theme-overlay-multiplier': 1,
      'shadow-color': '#000000',
      'shadow-overlay-opacity': 0.5,
    },
  },
} as const

/** 站点是否暗色：先看 data-* 信号，再看 theme class，最后按亮色处理。 */
export function siteDark(): boolean {
  const root = document.documentElement
  const signal = root.dataset.colorMode || root.dataset.theme || root.dataset.mode || ''
  if (signal === 'dark' || signal === 'light') return signal === 'dark'
  if (root.classList.contains('dark') || root.classList.contains('theme-dark')) return true
  if (root.classList.contains('light') || root.classList.contains('theme-light')) return false
  return false
}

export const themeState = reactive<{ preference: ThemePreference }>({ preference: 'auto' })

let runtime: { change: (theme: string) => void } | null = null
let hostEl: HTMLElement | null = null
let storage: ThemeStorage | null = null
let observer: MutationObserver | null = null
let switchTimer = 0
let resolvedPrev: ResolvedTheme | '' = ''

/** 由 `mountPanel` 调用：绑定 Vuetify 主题实例与宿主元素（切换过渡类加在宿主上）。 */
export function attachThemeRuntime(theme: { change: (theme: string) => void }, host: HTMLElement) {
  runtime = theme
  hostEl = host
}

export function applyTheme(value: ThemePreference) {
  themeState.preference = value
  storage?.write(value)
  const resolved: ResolvedTheme = value === 'auto' ? (siteDark() ? 'dark' : 'light') : value
  // 解析结果没变就不触发 Vuetify 重算：站点在 html 上频繁改 class/style 时
  // observer 每帧都进来，无条件 change 会白算一遍还可能闪烁
  const changed = resolved !== resolvedPrev
  if (resolvedPrev === '') {
    resolvedPrev = resolved
  } else if (changed && hostEl) {
    resolvedPrev = resolved
    hostEl.classList.add('htl-theme-switching')
    window.clearTimeout(switchTimer)
    switchTimer = window.setTimeout(() => hostEl?.classList.remove('htl-theme-switching'), 260)
  }
  if (changed) runtime?.change(resolved)
}

/**
 * 读取持久化偏好并应用，同时监听站点主题变化（仅 auto 模式下响应）。
 * 返回清理函数，页面卸载时调用。
 */
export function configureTheme(next: ThemeStorage) {
  storage = next
  applyTheme(next.read())
  // 重复初始化（热重载等）时先断开旧 observer，否则旧闭包常驻泄漏
  observer?.disconnect()
  observer = new MutationObserver(() => {
    if (themeState.preference === 'auto') applyTheme('auto')
  })
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style', 'data-color-mode', 'data-theme', 'data-mode'],
  })
  return () => {
    observer?.disconnect()
    observer = null
    window.clearTimeout(switchTimer)
  }
}
