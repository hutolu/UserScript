import { computed, type Component } from 'vue'
import { panel } from './panel'

/**
 * 页面注册表。
 *
 * 核心不认识任何具体页面，只认识「一组页面定义 + 当前 key」：
 * 脚本在挂载时把「key / 标题 / 组件 / 入参 / 事件」交过来，`PanelShell` 渲染 tab，
 * `PanelOutlet` 渲染当前页。新增一页 = 脚本数组里加一项，核心零改动。
 */
export interface PanelPageDef {
  key: string
  label: string
  component: Component
  /** 页面入参。函数形式可在每次渲染时重新求值，能读到脚本的响应式状态。 */
  props?: () => Record<string, unknown>
  /** 页面事件，键名与组件 emits 同名（navigate / check / channel / restart …）。 */
  on?: () => Record<string, (...args: any[]) => void>
}

let source: (() => PanelPageDef[]) | null = null

/** 由 `mountPanel` 调用，脚本一般不直接用。重复挂载时后一次覆盖前一次。 */
export function installPanelPages(list: () => PanelPageDef[]) {
  source = list
}

/** 当前可见页面（脚本在 getter 里用 `visible` 语义自己过滤，例如未过门禁时只留「开始」）。 */
export const panelPages = computed<PanelPageDef[]>(() => (source ? source() : []))

export function resolvePage(key: string): PanelPageDef | undefined {
  return panelPages.value.find((page) => page.key === key)
}

/** 实际渲染的页面：key 不在可见集合里时回退到第一个可见页。 */
export const activePanelPage = computed<PanelPageDef | undefined>(
  () => resolvePage(panel.page) ?? panelPages.value[0],
)
