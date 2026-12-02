<script setup lang="ts">
import { mdiPlus, mdiSpeedometer } from '@mdi/js'
import { computed, ref, shallowRef, watch } from 'vue'
import { FabMenu, type FabAction, showToast } from '@hutolu/core'
import {
  addCustomSource,
  latency,
  prefs,
  removeSource,
  restoreSource,
  sortByLatency,
  sources,
  target,
  testAll,
  testSource,
  testing,
  testingMap,
  toggleSource,
  updateSource,
} from '../state'
import type { SourceItem, SourceMode } from '../core/types'
import ManageFilters from '../components/SourceFilters.vue'
import SourceFormSheet from '../components/source/SourceFormSheet.vue'
import SourceList from '../components/SourceList.vue'

const expanded = ref(false)
const keyword = ref('')
const modeFilter = ref('all')
const statusFilter = ref('all')
const typeFilter = ref('all')
const originFilter = ref('all')
const sheetOpen = ref(false)
const sheetItem = ref<SourceItem | null>(null)

const filtered = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  return sources.value.filter((item) => {
    if (query && !(item.title + ' ' + item.template).toLowerCase().includes(query)) return false
    if (typeFilter.value !== 'all' && !item.tags.includes(typeFilter.value)) return false
    if (modeFilter.value === 'redirect' && item.mode !== 'redirect') return false
    if (modeFilter.value === 'download' && item.mode === 'redirect') return false
    if (statusFilter.value === 'enabled' && (item.disabled || item.removed)) return false
    if (statusFilter.value === 'disabled' && (!item.disabled || item.removed)) return false
    if (statusFilter.value === 'removed' && !item.removed) return false
    if (originFilter.value === 'custom' && !item.custom) return false
    if (originFilter.value === 'builtin' && item.custom) return false
    return true
  })
})
/** 测速期间冻结当前显示顺序：整表重排会触发上百行位移动画卡住主线程；结束后一次性按延迟归位。 */
const frozenOrder = shallowRef<Map<string, number> | null>(null)
const list = computed(() => {
  const items = filtered.value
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
  list.value.forEach((item, index) => order.set(item.template, index))
  frozenOrder.value = order
})

const summary = computed(
  () =>
    '共 ' +
    sources.value.length +
    ' 个来源 · 当前 ' +
    list.value.length +
    ' · 已禁用 ' +
    prefs.disabled.length +
    ' · 已移除 ' +
    prefs.removed.length,
)

const fabActions = computed<FabAction[]>(() => [
  {
    key: 'test',
    icon: mdiSpeedometer,
    label: '延迟测试',
    color: 'secondary',
    loading: testing.value,
    onClick: () => {
      testAll()
    },
  },
  {
    key: 'create',
    icon: mdiPlus,
    label: '新建加速源',
    color: 'primary',
    onClick: () => openSheet(null),
  },
])

function openSheet(item: SourceItem | null) {
  sheetItem.value = item
  sheetOpen.value = true
}

function saveSheet(payload: { title: string; url: string; type: string[]; mode: SourceMode }) {
  const editing = !!sheetItem.value
  const ok = sheetItem.value
    ? updateSource(sheetItem.value, payload)
    : addCustomSource(payload)
  if (!ok) return
  sheetOpen.value = false
  showToast(editing ? '已保存加速源' : '已添加加速源', 'success')
}

function toggle(item: SourceItem) {
  if (item.removed) return
  toggleSource(item, item.disabled)
}

function removeItem(item: SourceItem) {
  const custom = item.custom
  removeSource(item)
  showToast(custom ? '已删除 ' + item.title : '已移除 ' + item.title, 'success')
}

function restoreItem(item: SourceItem) {
  restoreSource(item)
  showToast('已恢复 ' + item.title, 'success')
}

function resetFilters() {
  modeFilter.value = 'all'
  statusFilter.value = 'all'
  typeFilter.value = 'all'
  originFilter.value = 'all'
  keyword.value = ''
}
</script>

<template>
  <div class="htl-page-fill d-flex flex-column ga-2">
    <div class="htl-sticky-head">
      <ManageFilters
        v-model:expanded="expanded"
        v-model:keyword="keyword"
        v-model:status="statusFilter"
        v-model:mode="modeFilter"
        v-model:type="typeFilter"
        v-model:origin="originFilter"
        :summary="summary"
      />
    </div>

    <SourceList
      :items="list"
      :latency="latency"
      :testing-map="testingMap"
      :has-target="!!target"
      @toggle="toggle"
      @test="testSource"
      @edit="openSheet"
      @remove="removeItem"
      @restore="restoreItem"
      @reset="resetFilters"
    />

    <div class="htl-fab-layer">
      <FabMenu :actions="fabActions" />
    </div>

    <SourceFormSheet v-model="sheetOpen" :item="sheetItem" @save="saveSheet" />
  </div>
</template>
