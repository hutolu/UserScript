<script setup lang="ts">
import {
  mdiAccountCircleOutline,
  mdiCircle,
  mdiFolderMultipleOutline,
  mdiOpenInNew,
  mdiPlayCircleOutline,
  mdiRefresh,
} from '@mdi/js'
import { computed } from 'vue'
import { VBtn, VChip, VIcon } from 'vuetify/components'
import { categoryColor } from '../../colors'
import { CATEGORY_LABEL } from '../../core/registry'
import { locationHit, locationUrl, refreshFromLocation, running } from '../../state'
import { follow, hostOf } from './helpers'

/** 当前页头部：平台 + 分类 + 页面地址 + 内容 ID。 */
const pageUrl = computed(() => locationUrl.value)
const host = computed(() => hostOf(pageUrl.value))
const path = computed(() => {
  try {
    return new URL(pageUrl.value).pathname
  } catch {
    return ''
  }
})
const pageKind = computed(() => locationHit.value?.pageKind || 'work')
const kindIcon = computed(() =>
  pageKind.value === 'user'
    ? mdiAccountCircleOutline
    : pageKind.value === 'collection'
      ? mdiFolderMultipleOutline
      : mdiPlayCircleOutline,
)
</script>

<template>
  <div v-if="locationHit" class="d-flex align-center justify-space-between ga-2">
    <div class="d-flex align-center flex-wrap ga-2">
      <VIcon :icon="mdiCircle" size="8" :color="categoryColor(locationHit.platform.category)" />
      <span class="text-subtitle-1">{{ locationHit.platform.name }}</span>
      <VChip variant="tonal">{{ CATEGORY_LABEL[locationHit.platform.category] }}</VChip>
      <VChip variant="outlined">{{ locationHit.platform.id }}</VChip>
      <VChip v-if="locationHit.platform.mode === 'info-only'" variant="outlined">仅信息</VChip>
    </div>
    <VBtn
      variant="text"
      aria-label="识别当前页"
      :icon="mdiRefresh"
      size="small"
      density="comfortable"
      :loading="running"
      :disabled="running"
      @click="refreshFromLocation()"
    />
  </div>

  <a
    class="d-flex align-center ga-1 text-caption text-medium-emphasis text-decoration-none"
    :href="pageUrl"
    rel="noopener noreferrer"
    @click.prevent="follow(pageUrl)"
  >
    <span>{{ host }}</span><span class="text-truncate">{{ path }}</span>
    <VIcon :icon="mdiOpenInNew" size="small" />
  </a>

  <div v-if="locationHit" class="d-flex align-center justify-space-between ga-2 text-caption text-medium-emphasis">
    <span class="d-flex align-center ga-1">
      <VIcon :icon="kindIcon" size="small" />
      <span>
        <template v-if="pageKind === 'user'">用户</template>
        <template v-else-if="pageKind === 'collection'">合集</template>
        <template v-else>作品</template>
        ID
      </span>
      <code class="text-truncate">{{ locationHit.id }}</code>
    </span>
    <span v-if="locationHit.platform.overseas">需网络可达</span>
  </div>
</template>
