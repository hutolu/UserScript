<script setup lang="ts">
import { mdiCircle, mdiRefresh } from '@mdi/js'
import { computed } from 'vue'
import { VBtn, VIcon } from 'vuetify/components'
import { detectLocation, locationUrl } from '../../state'
import { hostOf } from './helpers'

/** 没识别到平台内容时：显示当前域名 + 一个重新识别按钮。 */
const host = computed(() => hostOf(locationUrl.value))
</script>

<template>
  <div class="d-flex align-center justify-space-between ga-2">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiCircle" size="8" class="text-medium-emphasis" />
      <span class="text-subtitle-1">当前页面</span>
    </div>
    <VBtn
      variant="text"
      aria-label="重新识别当前页"
      :icon="mdiRefresh"
      size="small"
      density="comfortable"
      @click="detectLocation"
    />
  </div>
  <div class="text-caption text-medium-emphasis">{{ host }}</div>
  <div class="text-body-2 text-medium-emphasis">暂未识别到平台内容</div>
</template>
