<script setup lang="ts">
import { mdiStop } from '@mdi/js'
import { computed } from 'vue'
import { VBtn, VCard, VProgressCircular, VTooltip } from 'vuetify/components'
import { cancelParse, stage } from '../../state'

/** 解析进行中：阶段名 + 停止按钮。 */
const STAGE_LABEL: Record<string, string> = {
  idle: '准备中',
  link: '识别链接',
  resolve: '展开短链',
  fetch: '读取页面',
  parse: '解析页面',
  remote: '请求解析源',
  media: '整理直链',
  done: '已完成',
  error: '已中止',
}

const stageText = computed(() => STAGE_LABEL[stage.value] || '正在解析')
</script>

<template>
  <VCard variant="flat" class="pa-3 d-flex align-center ga-2" aria-live="polite">
    <VProgressCircular indeterminate size="16" width="2" />
    <span class="text-body-2 flex-grow-1">{{ stageText }}</span>
    <VTooltip text="停止解析" location="top" content-class="htl-tooltip" open-delay="250">
      <template #activator="{ props: tipProps }">
        <VBtn
          variant="text"
          :icon="mdiStop"
          size="small"
          density="comfortable"
          aria-label="停止解析"
          v-bind="tipProps"
          @click="cancelParse"
        />
      </template>
    </VTooltip>
  </VCard>
</template>
