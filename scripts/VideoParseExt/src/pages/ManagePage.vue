<script setup lang="ts">
import { mdiPlus, mdiRobotOutline, mdiSpeedometer } from '@mdi/js'
import { computed, ref } from 'vue'
import { VCard, VChip, VIcon, VSwitch } from 'vuetify/components'
import { FabMenu, type FabAction, showToast } from '@hutolu/core'
import type { RemoteSource } from '../core/prefs'
import { PLATFORMS } from '../core/registry'
import type { PlatformId } from '../core/types'
import {
  addSource,
  duplicateSource,
  moveSource,
  prefs,
  removeSource,
  save,
  sourceResults,
  sourceTesting,
  testAllSources,
  testSource,
  toggleSource,
  updateSource,
  type RemoteSourceDraft,
} from '../state'
import SourceFilters from '../components/SourceFilters.vue'
import SourceList from '../components/SourceList.vue'
import SourceFormSheet from '../components/source/SourceFormSheet.vue'

const expanded = ref(false)
const keyword = ref('')
const statusFilter = ref<'all' | 'enabled' | 'disabled'>('all')
const platformFilter = ref<PlatformId | 'all'>('all')
const sheetOpen = ref(false)
const sheetSource = ref<RemoteSource | null>(null)

const filtered = computed(() => prefs.remoteSources.filter((source) => {
  const query = keyword.value.trim().toLowerCase()
  if (query) {
    const codes = Object.values(source.codes).join(' ')
    const haystack = (source.name + ' ' + source.template + ' ' + codes).toLowerCase()
    if (!haystack.includes(query)) return false
  }
  if (statusFilter.value === 'enabled' && !source.enabled) return false
  if (statusFilter.value === 'disabled' && source.enabled) return false
  if (platformFilter.value !== 'all' && source.platforms != null && !source.platforms.includes(platformFilter.value)) return false
  return true
}))

const summary = computed(() => {
  const total = prefs.remoteSources.length
  const enabled = prefs.remoteSources.filter((source) => source.enabled).length
  const covered = new Set<PlatformId>()
  prefs.remoteSources.filter((source) => source.enabled).forEach((source) => {
    if (source.platforms == null) PLATFORMS.forEach((item) => covered.add(item.id))
    else source.platforms.forEach((id) => covered.add(id))
  })
  return '共 ' + total + ' 个解析源 · 启用 ' + enabled + ' · 覆盖 ' + covered.size + ' 个平台'
})

const remoteEnabled = computed({
  get: () => prefs.remoteEnabled,
  set: (value: boolean) => {
    prefs.remoteEnabled = value
    save()
  },
})

const fabActions = computed<FabAction[]>(() => [
  {
    key: 'test',
    icon: mdiSpeedometer,
    label: '测试全部',
    color: 'secondary',
    disabled: !prefs.remoteSources.some((source) => source.enabled && source.template.trim()),
    onClick: () => {
      void runTestAll()
    },
  },
  {
    key: 'create',
    icon: mdiPlus,
    label: '新建解析源',
    color: 'primary',
    onClick: () => openSheet(null),
  },
])

async function runTestAll(): Promise<void> {
  await testAllSources()
  const results = Object.values(sourceResults.value).filter((item) => item.ok).length
  showToast('测试完成，' + results + ' 个解析源可用', results ? 'success' : 'warning')
}

function openSheet(source: RemoteSource | null): void {
  sheetSource.value = source
  sheetOpen.value = true
}

function saveSheet(draft: RemoteSourceDraft): void {
  const editing = sheetSource.value
  const ok = editing ? updateSource(editing.id, draft) : !!addSource(draft)
  if (!ok) return
  sheetOpen.value = false
  showToast(editing ? '已保存解析源' : '已添加解析源', 'success')
}

function toggle(source: RemoteSource, enabled: boolean): void {
  toggleSource(source.id, enabled)
}

function remove(source: RemoteSource): void {
  removeSource(source.id)
  showToast('已删除 ' + source.name, 'success')
}

function duplicate(source: RemoteSource): void {
  const copy = duplicateSource(source.id)
  if (copy) showToast('已复制为 ' + copy.name, 'success')
}

function move(source: RemoteSource, delta: number): void {
  moveSource(source.id, delta)
}

async function test(source: RemoteSource): Promise<void> {
  const result = await testSource(source)
  if (!result.ok) showToast(result.error?.message || '解析源不可用', 'error')
}

function resetFilters(): void {
  statusFilter.value = 'all'
  platformFilter.value = 'all'
  keyword.value = ''
}
</script>

<template>
  <div class="htl-page-fill d-flex flex-column ga-2">
    <VCard class="pa-3 d-flex align-center justify-space-between ga-3">
      <div class="d-flex align-center ga-2" style="min-width: 0">
        <VIcon :icon="mdiRobotOutline" />
        <div style="min-width: 0">
          <div class="text-subtitle-2">本地解析失败时使用解析源</div>
          <div class="text-caption text-medium-emphasis">
            按列表顺序尝试；只发送目标链接、分享文本与自定义请求头，不携带平台 Cookie
          </div>
        </div>
      </div>
      <div class="d-flex align-center ga-2 flex-shrink-0">
        <VChip v-if="!prefs.remoteSources.length" size="x-small" variant="tonal" color="warning">
          未配置
        </VChip>
        <VSwitch
          v-model="remoteEnabled"
          color="primary"
          density="compact"
          hide-details
          aria-label="启用解析源"
        />
      </div>
    </VCard>

    <div class="htl-sticky-head">
      <SourceFilters
        v-model:expanded="expanded"
        v-model:keyword="keyword"
        v-model:status="statusFilter"
        v-model:platform="platformFilter"
        :summary="summary"
      />
    </div>

    <SourceList
      :items="filtered"
      :results="sourceResults"
      :testing="sourceTesting"
      :has-any="prefs.remoteSources.length > 0"
      @toggle="toggle"
      @test="test"
      @edit="openSheet"
      @duplicate="duplicate"
      @remove="remove"
      @move="move"
      @reset="resetFilters"
      @create="openSheet(null)"
    />

    <div class="htl-fab-layer">
      <FabMenu :actions="fabActions" />
    </div>

    <SourceFormSheet v-model="sheetOpen" :source="sheetSource" @save="saveSheet" />
  </div>
</template>
