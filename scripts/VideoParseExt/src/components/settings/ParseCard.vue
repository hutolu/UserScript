<script setup lang="ts">
import { mdiFilterVariant } from '@mdi/js'
import {
  VChip,
  VCol,
  VCard,
  VIcon,
  VRow,
  VSwitch,
  VTextField,
} from 'vuetify/components'
import { prefs } from '../../state'

/** 解析卡：默认清晰度、两个开关、超时与重试。 */
const qualityOptions = [
  { value: 'origin', label: '原画' },
  { value: '1080', label: '1080P' },
  { value: '720', label: '720P' },
  { value: 'audio', label: '仅音频' },
] as const

function updateNumber(key: 'timeout' | 'retry', value: string): void {
  const number = Number(value)
  const limits: [number, number] = key === 'timeout' ? [3000, 30000] : [0, 3]
  prefs[key] = Number.isFinite(number) ? Math.min(limits[1], Math.max(limits[0], Math.round(number))) : prefs[key]
}
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-3">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiFilterVariant" />
      <span class="text-subtitle-1">解析</span>
    </div>

    <div class="d-flex flex-column ga-1">
      <div class="text-caption text-medium-emphasis">默认清晰度</div>
      <div class="d-flex flex-wrap ga-1">
        <VChip
          v-for="item in qualityOptions"
          :key="item.value"
          size="small"
          density="default"
          :variant="prefs.quality === item.value ? 'elevated' : undefined"
          :color="prefs.quality === item.value ? 'primary' : undefined"
          :aria-pressed="prefs.quality === item.value"
          @click="prefs.quality = item.value"
        >
          {{ item.label }}
        </VChip>
      </div>
    </div>

    <div class="d-flex align-center ga-3">
      <div class="flex-grow-1">
        <div class="text-body-2">优先无水印</div>
        <div class="text-caption text-medium-emphasis">自动选择无水印直链</div>
      </div>
      <VSwitch v-model="prefs.preferNoWatermark" color="primary" hide-details density="compact" aria-label="优先无水印" />
    </div>

    <div class="d-flex align-center ga-3">
      <div class="flex-grow-1">
        <div class="text-body-2">自动展开短链</div>
        <div class="text-caption text-medium-emphasis">跟随分享短链接跳转</div>
      </div>
      <VSwitch v-model="prefs.expandShort" color="primary" hide-details density="compact" aria-label="自动展开短链" />
    </div>

    <VRow density="compact">
      <VCol cols="6">
        <VTextField
          :model-value="prefs.timeout"
          label="超时"
          type="number"
          min="3000"
          max="30000"
          step="1000"
          suffix="ms"
          variant="outlined"
          hide-details
          @update:model-value="updateNumber('timeout', String($event))"
        />
      </VCol>
      <VCol cols="6">
        <VTextField
          :model-value="prefs.retry"
          label="重试"
          type="number"
          min="0"
          max="3"
          step="1"
          variant="outlined"
          hide-details
          @update:model-value="updateNumber('retry', String($event))"
        />
      </VCol>
    </VRow>
  </VCard>
</template>
