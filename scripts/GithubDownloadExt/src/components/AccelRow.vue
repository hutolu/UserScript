<script setup lang="ts">
import { mdiClose, mdiDownload, mdiLinkVariant } from '@mdi/js'
import { computed } from 'vue'
import {
  VBtn,
  VChip,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VTooltip,
} from 'vuetify/components'
import { latency as latencyApi } from '@hutolu/core'
import type { SourceItem } from '../core/types'
import { latencyColor } from '../colors'

const props = defineProps<{
  item: SourceItem
  latency: Record<string, unknown>
  testingMap: Record<string, boolean>
  hasTarget: boolean
  /** 选源等「换绑」场景不展示前导的下载/链接图标。 */
  noIcon?: boolean
}>()

const emit = defineEmits<{
  open: [item: SourceItem]
  test: [item: SourceItem]
  disable: [item: SourceItem]
}>()

const value = computed(() => props.latency[props.item.template])
const testing = computed(() => !!props.testingMap[props.item.template])
const failed = computed(() => latencyApi.isFailed(value.value))
const hint = computed(() => {
  if (!props.hasTarget) return '请先在信息页解析链接'
  if (testing.value) return '正在测速…'
  return value.value != null ? '点击重新测速' : '点击测速'
})
const text = computed(() => (value.value != null ? latencyApi.format(value.value) : '测速'))
</script>

<template>
  <VListItem
    lines="one"
    :prepend-icon="props.noIcon ? undefined : item.mode === 'redirect' ? mdiLinkVariant : mdiDownload"
    @click="emit('open', item)"
  >
    <VListItemTitle>{{ item.title }}</VListItemTitle>
    <VListItemSubtitle>{{ item.template }}</VListItemSubtitle>
    <template #append>
      <div class="d-flex align-center ga-1">
        <VTooltip
          v-if="failed"
          text="禁用该加速源"
          location="top"
          content-class="htl-tooltip"
          open-delay="250"
        >
          <template #activator="{ props: tipProps }">
            <VBtn
              :icon="mdiClose"
              color="error"
              size="small"
              density="comfortable"
              aria-label="禁用该加速源"
              v-bind="tipProps"
              @click.stop="emit('disable', item)"
            />
          </template>
        </VTooltip>
        <VTooltip :text="hint" location="top" content-class="htl-tooltip" open-delay="250">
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
              {{ text }}
            </VChip>
          </template>
        </VTooltip>
      </div>
    </template>
  </VListItem>
</template>