<script setup lang="ts">
import {
  mdiContentCopy,
  mdiDownload,
  mdiFilterVariant,
  mdiImageMultipleOutline,
  mdiLinkVariant,
  mdiMusicNote,
  mdiOpenInNew,
  mdiPlayCircleOutline,
} from '@mdi/js'
import { computed, ref } from 'vue'
import {
  VBtn,
  VCard,
  VChip,
  VIcon,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VTextField,
  VTooltip,
} from 'vuetify/components'
import { isStreamPlaylist } from '../core/download'
import type { MediaInfo, MediaTrack } from '../core/types'

const props = withDefaults(
  defineProps<{ info: MediaInfo; recommendedId?: string }>(),
  { recommendedId: '' },
)
const emit = defineEmits<{
  copy: [track: MediaTrack]
  download: [track: MediaTrack, info: MediaInfo]
  open: [url: string]
}>()

const query = ref('')

function kindIcon(track: MediaTrack): string {
  return track.kind === 'audio' ? mdiMusicNote : track.kind === 'image' ? mdiImageMultipleOutline : mdiPlayCircleOutline
}
function qualityText(track: MediaTrack): string {
  const quality = track.quality
  const parts = [quality.label]
  if (quality.height) parts.push(`${quality.height}P`)
  else if (quality.width) parts.push(`${quality.width}px`)
  if (quality.bitrate) parts.push(`${Math.round(quality.bitrate / 1000)}kbps`)
  if (quality.codec) parts.push(quality.codec.toUpperCase())
  return [...new Set(parts.filter(Boolean))].join(' · ')
}
function expiring(track: MediaTrack): boolean {
  return !!track.expiresAt && track.expiresAt - Date.now() <= 10 * 60 * 1000
}
function subtitle(track: MediaTrack): string {
  const parts = [
    props.info.groups.length > 1 ? track.group?.label || '' : '',
    track.watermark === 'none' ? '无水印' : '可能带水印',
    isStreamPlaylist(track) ? '流媒体，需复制或打开' : '',
    expiring(track) ? '即将过期' : '',
    track.source === 'remote' ? '解析源' : '',
  ]
  return parts.filter(Boolean).join(' · ')
}

/** 推荐清晰度置顶，其余保持解析顺序（与资产列表「兼容项置顶」同一语义）。 */
const ordered = computed<MediaTrack[]>(() => {
  const tracks = props.info.tracks
  const index = tracks.findIndex((track) => track.id === props.recommendedId)
  if (index <= 0) return tracks
  return [tracks[index], ...tracks.slice(0, index), ...tracks.slice(index + 1)]
})
const rows = computed<MediaTrack[]>(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return ordered.value
  return ordered.value.filter((track) =>
    (qualityText(track) + ' ' + (track.group?.label || '') + ' ' + track.kind).toLowerCase().includes(keyword),
  )
})
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiLinkVariant" />
      <span class="text-subtitle-2 flex-grow-1">媒体直链</span>
      <VChip variant="tonal" color="primary">{{ props.info.tracks.length }}</VChip>
    </div>
    <VTextField
      v-model="query"
      variant="outlined"
      hide-details
      clearable
      placeholder="过滤清晰度或格式…"
      aria-label="过滤直链"
      autocomplete="off"
      spellcheck="false"
      :prepend-inner-icon="mdiFilterVariant"
    />
    <VList class="py-0">
      <TransitionGroup name="htl-list" tag="div">
        <VListItem v-for="track in rows" :key="track.id" lines="one">
          <template #prepend>
            <VIcon :icon="kindIcon(track)" />
          </template>
          <VListItemTitle class="d-flex align-center ga-2">
            <span class="text-truncate" style="min-width: 0">{{ qualityText(track) }}</span>
            <VChip
              v-if="track.id === props.recommendedId"
              class="flex-shrink-0"
              variant="tonal"
              color="primary"
            >
              推荐
            </VChip>
            <VChip
              v-else-if="track.watermark === 'none'"
              class="flex-shrink-0"
              variant="tonal"
              color="success"
            >
              无水印
            </VChip>
          </VListItemTitle>
          <VListItemSubtitle>{{ subtitle(track) }}</VListItemSubtitle>
          <template #append>
            <div class="d-flex align-center ga-1">
              <VTooltip text="复制直链" location="top" content-class="htl-tooltip" open-delay="250">
                <template #activator="{ props: tipProps }">
                  <VBtn
                    size="small"
                    density="comfortable"
                    variant="text"
                    aria-label="复制直链"
                    :icon="mdiContentCopy"
                    v-bind="tipProps"
                    @click="emit('copy', track)"
                  />
                </template>
              </VTooltip>
              <VTooltip
                v-if="!isStreamPlaylist(track)"
                text="下载"
                location="top"
                content-class="htl-tooltip"
                open-delay="250"
              >
                <template #activator="{ props: tipProps }">
                  <VBtn
                    size="small"
                    density="comfortable"
                    variant="text"
                    aria-label="下载"
                    :icon="mdiDownload"
                    v-bind="tipProps"
                    @click="emit('download', track, props.info)"
                  />
                </template>
              </VTooltip>
              <VTooltip v-else text="打开直链" location="top" content-class="htl-tooltip" open-delay="250">
                <template #activator="{ props: tipProps }">
                  <VBtn
                    size="small"
                    density="comfortable"
                    variant="text"
                    aria-label="打开直链"
                    :icon="mdiOpenInNew"
                    v-bind="tipProps"
                    @click="emit('open', track.url)"
                  />
                </template>
              </VTooltip>
            </div>
          </template>
        </VListItem>
        <VListItem v-if="!rows.length" key="empty" lines="one">
          <VListItemTitle class="text-caption text-medium-emphasis">
            {{ props.info.tracks.length ? '没有匹配的直链' : '没有可用的直链' }}
          </VListItemTitle>
        </VListItem>
      </TransitionGroup>
    </VList>
  </VCard>
</template>
