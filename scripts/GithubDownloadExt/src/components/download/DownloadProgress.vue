<script setup lang="ts">
import { computed } from 'vue'
import { VProgressLinear } from 'vuetify/components'
import { formatSize } from '@hutolu/core'
import { dirJob } from '../../dirJob'

/** 下载进度条 + 「完成 x/y / 已传 / 速度 / 剩余」。 */
const counts = computed(() => dirJob.counts)
const percent = computed(() => {
  if (!dirJob.totalBytes) return 0
  return Math.min(100, Math.round((dirJob.loadedBytes / dirJob.totalBytes) * 100))
})

const bytesLine = computed(() => {
  const loaded = formatSize(dirJob.loadedBytes)
  const total = dirJob.totalBytes ? ' / ' + formatSize(dirJob.totalBytes) : ''
  if (dirJob.phase !== 'running') return loaded + total
  const speed = dirJob.speed ? ' · ' + formatSize(dirJob.speed) + '/s' : ''
  const remain =
    dirJob.speed && dirJob.totalBytes
      ? ' · 剩余 ' + etaText(Math.max(0, dirJob.totalBytes - dirJob.loadedBytes) / dirJob.speed)
      : ''
  return loaded + total + speed + remain
})

function etaText(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return minutes ? minutes + '分' + String(rest).padStart(2, '0') + '秒' : rest + '秒'
}
</script>

<template>
  <div v-if="dirJob.phase === 'running' || dirJob.phase === 'done'" class="d-flex flex-column ga-1">
    <VProgressLinear
      :model-value="percent"
      :indeterminate="!dirJob.totalBytes"
      height="6"
      rounded
      :color="counts.failed ? 'warning' : 'primary'"
    />
    <div class="d-flex justify-space-between text-caption text-medium-emphasis">
      <span>
        完成 {{ counts.done }}/{{ counts.total }}<template v-if="counts.saved"> · 已单独 {{ counts.saved }}</template><template v-if="counts.failed"> · 失败 {{ counts.failed }}</template>
      </span>
      <span>{{ bytesLine }}</span>
    </div>
  </div>
</template>
