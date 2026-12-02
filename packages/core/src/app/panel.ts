import { reactive } from 'vue'

/**
 * 面板共享状态。
 *
 * `page` 是**脚本自定义的字符串 key**（旧版这里是 'start'|'info'|'parse'|'accel'|... 的联合类型，
 * 等于让核心替某个脚本记住它的页面集合）。现在页面由脚本在挂载时通过 `pages` 注册，
 * 核心只负责「当前停在哪个 key」。
 */
/** 页面 key 只是字符串：核心不再替脚本枚举页面集合。 */
export type PanelPageKey = string

export const panel = reactive({
  open: false,
  page: '' as string,
  target: null as unknown,
})

export function openPanel(target?: unknown) {
  if (target !== undefined) panel.target = target
  panel.open = true
}

export function closePanel() {
  panel.open = false
}

/** 唯一导航写入口：页面组件、触发器、菜单命令都走这里，别再直写 `panel.page`。 */
export function setPage(page: string) {
  panel.page = page
}
