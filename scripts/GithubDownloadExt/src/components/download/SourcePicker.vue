<script setup lang="ts">
import { mdiFilterVariant } from '@mdi/js'
import { computed } from 'vue'
import { VTextField } from 'vuetify/components'
import { showToast } from '@hutolu/core'
import type { SourceItem } from '../../core/types'
import AccelRow from '../AccelRow.vue'
import { latency, prefs, testingMap, testSource, toggleSource } from '../../state'

/**
 * 加速源选择面板：和「加速」页同一种形态——上面一个过滤框，下面就是源列表。
 * 列表项直接复用 AccelRow（带测速 chip 与禁用按钮）；挑选结果交给调用方处理。
 */
const props = defineProps<{
  sources: SourceItem[]
  /** 当前已绑定的源模板，用于高亮。 */
  active?: string
  /** 正在下载时禁用点击。 */
  disabled?: boolean
  /** 列表首位加一个「官方直连」虚拟项（目录文件的直连路由）。 */
  direct?: boolean
  /** 当前走的是直连时高亮「官方直连」。 */
  directActive?: boolean
}>()

const emit = defineEmits<{
  pick: [template: string]
  direct: []
}>()

const query = defineModel<string>('query', { default: '' })

/** 官方直连的虚拟源条目：只用于在列表里占第一位的展示与选择。 */
const DIRECT_ITEM: SourceItem = {
  title: '官方直连',
  host: 'github.com',
  url: '<file.url>',
  disabled: false,
  type: ['release', 'file', 'dir', 'repo'],
  template: 'direct',
  mode: 'download',
  tags: ['release', 'file', 'dir', 'repo'],
  custom: false,
  removed: false,
}

const keyword = computed(() => query.value.trim().toLowerCase())

const showDirect = computed(() => {
  if (!props.direct) return false
  if (!keyword.value) return true
  return '官方直连 直连 github.com'.includes(keyword.value)
})

const list = computed(() => {
  const kw = keyword.value
  // 禁用/移除的源即时隐藏：pool 是目录加载时的快照，禁用状态要看 prefs。
  return props.sources.filter((source) => {
    if (prefs.disabled.includes(source.template) || prefs.removed.includes(source.template)) return false
    if (!kw) return true
    return (source.title + ' ' + source.host + ' ' + source.template).toLowerCase().includes(kw)
  })
})

function onOpen(item: SourceItem) {
  if (item.template === DIRECT_ITEM.template) emit('direct')
  else emit('pick', item.template)
}

function onTest(item: SourceItem) {
  void testSource(item)
}

function onDisable(item: SourceItem) {
  toggleSource(item, false)
  showToast('已禁用 ' + item.title, 'info')
}
</script>

<template>
  <div class="d-flex flex-column ga-2" :style="disabled ? 'pointer-events: none; opacity: .6' : ''">
    <VTextField
      v-model="query"
      class="htl-field-36"
      variant="outlined"
      density="compact"
      rounded="pill"
      hide-details
      :prepend-inner-icon="mdiFilterVariant"
      placeholder="过滤加速源"
      aria-label="过滤加速源"
      autocomplete="off"
      spellcheck="false"
    />
    <div class="overflow-y-auto" style="max-height: 260px">
      <AccelRow
        v-if="showDirect"
        :item="DIRECT_ITEM"
        :latency="latency"
        :testing-map="testingMap"
        has-target
        no-icon
        :class="directActive ? 'text-primary' : ''"
        @open="onOpen"
        @test="onTest"
        @disable="onDisable"
      />
      <AccelRow
        v-for="source in list"
        :key="source.template"
        :item="source"
        :latency="latency"
        :testing-map="testingMap"
        has-target
        no-icon
        :class="source.template === active ? 'text-primary' : ''"
        @open="onOpen"
        @test="onTest"
        @disable="onDisable"
      />
    </div>
    <div v-if="!list.length && !showDirect" class="text-caption text-medium-emphasis">没有匹配的加速源</div>
  </div>
</template>
