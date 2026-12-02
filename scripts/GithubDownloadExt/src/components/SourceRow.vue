<script setup lang="ts">
import { mdiDelete, mdiDotsHorizontal, mdiPencil, mdiRestore } from '@mdi/js'
import { computed } from 'vue'
import {
  VBtn,
  VChip,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VMenu,
  VTooltip,
} from 'vuetify/components'
import { confirmAction, latency as latencyApi } from '@hutolu/core'
import type { SourceItem } from '../core/types'
import { latencyColor } from '../colors'

const props = defineProps<{
  item: SourceItem
  latency: Record<string, unknown>
  testingMap: Record<string, boolean>
  hasTarget: boolean
}>()

const emit = defineEmits<{
  toggle: [item: SourceItem]
  test: [item: SourceItem]
  edit: [item: SourceItem]
  remove: [item: SourceItem]
  restore: [item: SourceItem]
}>()

let moreEl: HTMLElement | null = null

function setMoreEl(el: unknown) {
  const node = (el as { $el?: unknown } | null)?.$el ?? el
  moreEl = node instanceof HTMLElement ? node : null
}

const value = computed(() => props.latency[props.item.template])
const testing = computed(() => !!props.testingMap[props.item.template])

const hint = computed(() => {
  if (!props.hasTarget) return '请先在信息页解析链接'
  if (testing.value) return '正在测速'
  return value.value != null ? '点击重新测速' : '点击测速'
})

const latencyText = computed(() => (value.value != null ? latencyApi.format(value.value) : '测速'))

async function askRemove() {
  await new Promise((resolve) => setTimeout(resolve, 0))
  const ok = await confirmAction(
    props.item.custom
      ? '将永久删除这个自定义加速源，无法恢复。'
      : '将从列表中移除，可在“可恢复”中找回。',
    {
      title: '删除加速源？',
      confirmText: '删除',
      cancelText: '取消',
      confirmColor: 'error',
      confirmIcon: mdiDelete,
      anchor: moreEl,
    },
  )
  if (ok) emit('remove', props.item)
}
</script>

<template>
  <VListItem
    lines="one"
    :active="!item.disabled && !item.removed"
    :class="{ 'text-medium-emphasis': item.disabled || item.removed }"
    @click="emit('toggle', item)"
  >
    <VListItemTitle class="d-flex align-center ga-2">
      <span class="text-truncate" style="min-width: 0">{{ item.title }}</span>
      <VChip
        class="flex-shrink-0"
        variant="tonal"
        :color="item.mode === 'redirect' ? 'secondary' : 'primary'"
      >
        {{ item.mode === 'redirect' ? '重定向' : '下载' }}
      </VChip>
      <VChip v-if="item.custom" class="flex-shrink-0" variant="tonal">自定义</VChip>
    </VListItemTitle>
    <VListItemSubtitle>{{ item.template }}</VListItemSubtitle>
    <template #append>
      <div class="d-flex align-center ga-1" @click.stop>
        <VTooltip
          v-if="!item.removed"
          :text="hint"
          location="top"
          content-class="htl-tooltip"
          open-delay="250"
        >
          <template #activator="{ props: tipProps }">
            <VChip
              variant="tonal"
              :color="latencyColor(value)"
              :disabled="!hasTarget || testing"
              v-bind="tipProps"
              @click.stop="emit('test', item)"
            >
              <template v-if="testing" #prepend>
                <span class="htl-spinner" />
              </template>
              {{ latencyText }}
            </VChip>
          </template>
        </VTooltip>
        <VMenu location="bottom end">
          <template #activator="{ props: menuProps }">
            <VTooltip text="更多操作" location="top" content-class="htl-tooltip" open-delay="250">
              <template #activator="{ props: tipProps }">
                <VBtn
                  :ref="setMoreEl"
                  class="ui-more-btn"
                  :data-template="item.template"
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
          <VList>
            <VListItem title="编辑" :prepend-icon="mdiPencil" @click="emit('edit', item)" />
            <VListItem v-if="item.removed" title="恢复" :prepend-icon="mdiRestore" @click="emit('restore', item)" />
            <VListItem
              v-else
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
