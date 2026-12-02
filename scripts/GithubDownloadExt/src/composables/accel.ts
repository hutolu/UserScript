import { computed, shallowRef, watch } from 'vue'
import { sortDirFiles } from '../core/dirDownload'
import { dirJob } from '../dirJob'
import {
  accelMode,
  accelQuery,
  availableSources,
  sortByLatency,
  target,
  testing,
} from '../state'
import type { SourceItem } from '../core/types'

/**
 * 加速页的派生数据：模式、筛选词、当前可用的源、目录文件任务。
 * 页头、列表、目录任务区读的都是这一份，避免各自再算一遍。
 */
export const mode = accelMode
export const keyword = accelQuery

/** 目录目标没有官方下载方式：dir 标记表示参与逐文件分流，重定向源（如 DownGit）打开落地页。 */
export const isDirTarget = computed(() => !!target.value && target.value.type === 'repo' && !!target.value.dirPath)

/** 目录目标 + 下载模式：加速页直接变成文件任务列表。 */
export const dirDownloadMode = computed(() => isDirTarget.value && mode.value === 'download')

export const modeList = computed(() =>
  (target.value ? availableSources(target.value.type, target.value) : []).filter((item) =>
    mode.value === 'download' ? item.mode === 'download' : item.mode === 'redirect',
  ),
)

/** 测速期间冻结当前显示顺序：整表重排会触发上百行位移动画卡住主线程；结束后一次性按延迟归位。 */
const frozenOrder = shallowRef<Map<string, number> | null>(null)

export const sourceList = computed<SourceItem[]>(() => {
  const items = modeList.value.filter((item) => {
    const query = keyword.value.trim().toLowerCase()
    if (!query) return true
    return (item.title + ' ' + item.host + ' ' + item.template).toLowerCase().includes(query)
  })
  const order = frozenOrder.value
  if (!order) return sortByLatency(items)
  return items.slice().sort((left, right) => (order.get(left.template) ?? 0) - (order.get(right.template) ?? 0))
})

watch(testing, (on) => {
  if (!on) {
    frozenOrder.value = null
    return
  }
  const order = new Map<string, number>()
  sourceList.value.forEach((item, index) => order.set(item.template, index))
  frozenOrder.value = order
})

/** 文件任务列表：按 正在下载 → 下载失败 → 等待下载 → 下载完成 排序，支持文件名筛选。 */
export const dirFiles = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  const items = query ? dirJob.items.filter((item) => item.path.toLowerCase().includes(query)) : dirJob.items
  return sortDirFiles(items)
})
