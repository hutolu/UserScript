<script setup lang="ts">
import {
  mdiImageMultipleOutline,
  mdiLayersOutline,
  mdiOpenInNew,
  mdiPlayCircleOutline,
  mdiShieldCheckOutline,
} from '@mdi/js'
import { computed } from 'vue'
import { VAlert, VAvatar, VBtn, VCard, VChip, VIcon, VTooltip } from 'vuetify/components'
import { platformMeta } from '../core/registry'
import type { MediaInfo } from '../core/types'

const props = withDefaults(
  defineProps<{
    info: MediaInfo
    elapsed?: number
  }>(),
  { elapsed: 0 },
)
const emit = defineEmits<{
  open: [url: string]
}>()

const meta = computed(() => platformMeta(props.info.platform))

const kindLabel = computed(() => ({
  video: '视频',
  image: '图文',
  mixed: '混合',
  unknown: '媒体',
}[props.info.kind]))
const kindIcon = computed(() => props.info.kind === 'image'
  ? mdiImageMultipleOutline
  : props.info.kind === 'mixed'
    ? mdiLayersOutline
    : mdiPlayCircleOutline)
const watermarkFree = computed(() => !!props.info.tracks.length && props.info.tracks.every((track) => track.watermark === 'none'))
const duration = computed(() => {
  const seconds = Math.max(0, Math.floor(props.info.duration || 0))
  if (!seconds) return ''
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
})
const published = computed(() => props.info.publishedAt
  ? new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(props.info.publishedAt)
  : '')
const source = computed(() => props.info.fetchedBy === 'remote' ? '解析源' : '本地解析')
const metaLine = computed(() =>
  [props.info.platformName, props.info.author, duration.value, published.value].filter(Boolean).join(' · '),
)
const stats = computed(() => [
  { label: '播放', value: props.info.stats.play },
  { label: '点赞', value: props.info.stats.like },
  { label: '评论', value: props.info.stats.comment },
  { label: '分享', value: props.info.stats.share },
].filter((item) => item.value > 0))

function compact(value: number): string {
  if (value >= 100000000) return `${(value / 100000000).toFixed(1).replace(/\.0$/, '')}亿`
  if (value >= 10000) return `${(value / 10000).toFixed(1).replace(/\.0$/, '')}万`
  return String(value)
}
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-start ga-2">
      <VAvatar v-if="props.info.cover" :image="props.info.cover" size="56" rounded="lg" class="flex-shrink-0" />
      <div class="flex-1-1-0" style="min-width: 0">
        <div class="text-subtitle-1 htl-wrap-title">{{ props.info.title || props.info.id || props.info.platformName }}</div>
        <div class="text-caption text-medium-emphasis text-truncate">{{ metaLine }}</div>
      </div>
      <div class="d-flex flex-shrink-0 ga-1">
        <VTooltip text="打开原页" location="top" content-class="htl-tooltip" open-delay="250">
          <template #activator="{ props: tipProps }">
            <VBtn
              size="small"
              density="comfortable"
              variant="text"
              aria-label="打开原页"
              :icon="mdiOpenInNew"
              v-bind="tipProps"
              @click="emit('open', props.info.pageUrl || props.info.canonicalUrl)"
            />
          </template>
        </VTooltip>
      </div>
    </div>

    <div class="d-flex flex-wrap ga-1">
      <VChip size="small" variant="tonal" color="primary" :prepend-icon="kindIcon">
        {{ kindLabel }}
      </VChip>
      <VChip v-if="watermarkFree" size="small" variant="tonal" color="success" :prepend-icon="mdiShieldCheckOutline">
        无水印
      </VChip>
      <VChip v-if="meta.mode === 'info-only'" size="small" variant="tonal" color="warning">版权保护</VChip>
      <VChip v-if="meta.overseas" size="small" variant="outlined">需网络可达</VChip>
      <VChip size="small" variant="outlined">{{ props.info.tracks.length }} 条直链</VChip>
    </div>

    <p v-if="props.info.desc" class="text-body-2 ma-0">{{ props.info.desc }}</p>

    <div v-if="stats.length" class="d-flex flex-wrap ga-3 text-caption text-medium-emphasis">
      <span v-for="item in stats" :key="item.label">{{ item.label }} {{ compact(item.value) }}</span>
    </div>

    <VAlert
      v-if="props.info.notice"
      density="compact"
      variant="tonal"
      color="warning"
      role="status"
    >
      <template #prepend>
        <VIcon :icon="mdiShieldCheckOutline" />
      </template>
      {{ props.info.notice }}
    </VAlert>

    <VBtn
      v-if="meta.mode === 'info-only'"
      color="primary"
      variant="flat"
      block
      size="default"
      :prepend-icon="mdiOpenInNew"
      @click="emit('open', props.info.pageUrl || props.info.canonicalUrl)"
    >
      打开官方播放页
    </VBtn>

    <div class="text-caption text-medium-emphasis">
      {{ source }}<span v-if="props.elapsed"> · {{ props.elapsed }}ms</span>
    </div>
  </VCard>
</template>
