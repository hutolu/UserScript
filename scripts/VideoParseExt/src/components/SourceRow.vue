<script setup lang="ts">
import {
  mdiArrowDown,
  mdiArrowUp,
  mdiContentCopy,
  mdiDelete,
  mdiDotsHorizontal,
  mdiPencil,
} from '@mdi/js'
import { computed } from 'vue'
import {
  VBtn,
  VChip,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VMenu,
  VSwitch,
  VTooltip,
} from 'vuetify/components'
import { confirmAction } from '@hutolu/core'
import type { RemoteSource } from '../core/prefs'
import type { RemoteTestResult } from '../core/remote'
import { platformMeta } from '../core/registry'

const props = defineProps<{
  source: RemoteSource
  result?: RemoteTestResult | null
  testing: boolean
  first: boolean
  last: boolean
}>()

const emit = defineEmits<{
  toggle: [source: RemoteSource, enabled: boolean]
  test: [source: RemoteSource]
  edit: [source: RemoteSource]
  duplicate: [source: RemoteSource]
  remove: [source: RemoteSource]
  move: [source: RemoteSource, delta: number]
}>()

const platformText = computed(() => {
  if (props.source.platforms == null) return '全部平台'
  const names = props.source.platforms.map((id) => platformMeta(id).name)
  if (!names.length) return '全部平台'
  return names.length <= 2 ? names.join(' / ') : names.slice(0, 2).join(' / ') + ' 等 ' + names.length + ' 个'
})
const codeCount = computed(() => Object.keys(props.source.codes).length)
const testText = computed(() => {
  if (props.testing) return '测试中'
  const result = props.result
  if (!result) return '测试'
  return result.ok ? result.duration + 'ms' : '失败'
})
const testColor = computed(() => {
  if (props.testing) return 'secondary'
  const result = props.result
  if (!result) return undefined
  return result.ok ? 'success' : 'error'
})
const testHint = computed(() => {
  if (props.testing) return '正在测试解析源'
  const result = props.result
  if (!result) return '用当前输入链接测试这个解析源'
  return result.ok ? 'HTTP ' + result.status + ' · ' + result.host : result.error?.message || '测试失败'
})

async function askRemove() {
  // 等菜单遮罩关闭，避免确认框被菜单的 overlay 立即吞掉。
  await new Promise((resolve) => setTimeout(resolve, 0))
  const ok = await confirmAction('删除后无法恢复，请确认。', {
    title: '删除解析源「' + props.source.name + '」？',
    confirmText: '删除',
    cancelText: '取消',
    confirmColor: 'error',
    confirmIcon: mdiDelete,
  })
  if (ok) emit('remove', props.source)
}
</script>

<template>
  <VListItem
    lines="two"
    :class="{ 'text-medium-emphasis': !source.enabled }"
    @click="emit('toggle', source, !source.enabled)"
  >
    <VListItemTitle class="d-flex align-center ga-2">
      <span class="text-truncate" style="min-width: 0">{{ source.name }}</span>
      <VChip class="flex-shrink-0" size="x-small" variant="tonal">{{ platformText }}</VChip>
      <VChip v-if="codeCount" class="flex-shrink-0" size="x-small" variant="tonal" color="secondary">
        代号 {{ codeCount }}
      </VChip>
    </VListItemTitle>
    <VListItemSubtitle class="text-truncate">{{ source.template || '未填写 URL 模板' }}</VListItemSubtitle>

    <template #append>
      <div class="d-flex align-center ga-1" @click.stop>
        <VTooltip :text="testHint" location="top" content-class="htl-tooltip" open-delay="250">
          <template #activator="{ props: tipProps }">
            <VChip
              variant="tonal"
              :color="testColor"
              :disabled="testing"
              v-bind="tipProps"
              @click.stop="emit('test', source)"
            >
              <template v-if="testing" #prepend>
                <span class="htl-spinner" />
              </template>
              {{ testText }}
            </VChip>
          </template>
        </VTooltip>

        <VSwitch
          :model-value="source.enabled"
          color="primary"
          density="compact"
          hide-details
          :aria-label="source.enabled ? '停用解析源' : '启用解析源'"
          @update:model-value="emit('toggle', source, !!$event)"
          @click.stop
        />

        <VMenu location="bottom end">
          <template #activator="{ props: menuProps }">
            <VTooltip text="更多操作" location="top" content-class="htl-tooltip" open-delay="250">
              <template #activator="{ props: tipProps }">
                <VBtn
                  aria-label="更多"
                  :icon="mdiDotsHorizontal"
                  size="small"
                  density="comfortable"
                  v-bind="{ ...menuProps, ...tipProps }"
                  @click.stop
                />
              </template>
            </VTooltip>
          </template>
          <VList density="compact">
            <VListItem title="编辑" :prepend-icon="mdiPencil" @click="emit('edit', source)" />
            <VListItem title="复制" :prepend-icon="mdiContentCopy" @click="emit('duplicate', source)" />
            <VListItem
              title="上移"
              :prepend-icon="mdiArrowUp"
              :disabled="first"
              @click="emit('move', source, -1)"
            />
            <VListItem
              title="下移"
              :prepend-icon="mdiArrowDown"
              :disabled="last"
              @click="emit('move', source, 1)"
            />
            <VListItem
              title="删除"
              :prepend-icon="mdiDelete"
              class="htl-item-danger"
              @click="askRemove"
            />
          </VList>
        </VMenu>
      </div>
    </template>
  </VListItem>
</template>
