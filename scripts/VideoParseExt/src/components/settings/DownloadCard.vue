<script setup lang="ts">
import { mdiDownload, mdiOpenInNew } from '@mdi/js'
import { VChip, VCard, VIcon, VTextField } from 'vuetify/components'
import { prefs } from '../../state'

/** 下载卡：下载方式 + 文件名模板。 */
const downloadOptions = [
  { value: 'blob', label: '直接保存' },
  { value: 'tab', label: '新标签打开' },
] as const
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-3">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiDownload" />
      <span class="text-subtitle-1">下载</span>
    </div>

    <div class="d-flex flex-column ga-1">
      <div class="text-caption text-medium-emphasis">下载方式</div>
      <div class="d-flex flex-wrap ga-1">
        <VChip
          v-for="item in downloadOptions"
          :key="item.value"
          size="small"
          density="default"
          :variant="prefs.downloadMode === item.value ? 'elevated' : undefined"
          :color="prefs.downloadMode === item.value ? 'primary' : undefined"
          :prepend-icon="item.value === 'tab' ? mdiOpenInNew : mdiDownload"
          :aria-pressed="prefs.downloadMode === item.value"
          @click="prefs.downloadMode = item.value"
        >
          {{ item.label }}
        </VChip>
      </div>
    </div>

    <VTextField
      v-model="prefs.fileName"
      label="文件名模板"
      hint="可用 {author}、{title}、{platform}、{quality}、{id}、{index}、{date}、{ext}"
      persistent-hint
      variant="outlined"
    />
  </VCard>
</template>
