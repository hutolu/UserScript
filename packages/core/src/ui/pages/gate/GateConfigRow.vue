<script setup lang="ts">
import { computed } from 'vue'
import { VBtn, VTooltip } from 'vuetify/components'
import { mdiCloudDownload, mdiCloudDownloadOutline, mdiRefresh, mdiReload } from '@mdi/js'
import { formatStamp } from '../../../lib/time'
import { CACHE_TTL, isStale } from '../../../lib/cache'
import type { GateConfigItem } from "../../../types/GateConfigItem"

/** 单块配置：名字、本地 / 远端两行、右侧一个同步图标按钮（文字进 tooltip）。 */
const props = defineProps<{ item: GateConfigItem }>()
const emit = defineEmits<{ sync: [] }>()

const stale = computed(() => isStale(props.item.at))
const localDate = computed(() => (props.item.at ? formatStamp(props.item.at).slice(0, 10) : ''))

const tone = computed(() =>
  props.item.remoteVersion && props.item.remoteVersion > (props.item.localVersion || 0)
    ? 'text-primary'
    : 'text-medium-emphasis',
)

/** 一个按钮四种状态：图标、tooltip 文字、强调色都由状态推出来，模板里不再写分支。 */
const action = computed(() => {
  if (props.item.failed) return { icon: mdiReload, label: '重试', color: 'error' }
  if (!props.item.remoteVersion) return { icon: mdiCloudDownloadOutline, label: '获取信息', color: undefined }
  if (stale.value) return { icon: mdiCloudDownload, label: '更新', color: 'primary' }
  return { icon: mdiRefresh, label: '刷新', color: undefined }
})

/** 距上次同步多久——只是单位换算，不是句子。 */
const ago = computed(() => {
  const at = props.item.at
  if (!at) return ''
  const gap = Date.now() - at
  if (gap < 60 * 1000) return '刚刚'
  if (gap < 60 * 60 * 1000) return Math.floor(gap / (60 * 1000)) + ' 分钟前'
  if (gap < CACHE_TTL) return Math.floor(gap / (60 * 60 * 1000)) + ' 小时前'
  return Math.floor(gap / CACHE_TTL) + ' 天前'
})
</script>

<template>
  <div>
    <div class="text-body-2 font-weight-medium mb-2">
      {{ props.item.key === 'core' ? '核心配置' : '脚本配置' }}
    </div>

    <div class="text-caption text-medium-emphasis">
      本地：<template v-if="props.item.localVersion">v{{ props.item.localVersion }}<template v-if="localDate"> - {{ localDate }}</template></template>
      <template v-else>无</template>
    </div>

    <div class="d-flex align-center ga-2">
      <VTooltip
        v-if="props.item.failed"
        :text="props.item.error"
        content-class="htl-tooltip"
        open-delay="250"
      >
        <template #activator="{ props: tipProps }">
          <span v-bind="tipProps" class="text-caption text-error text-truncate flex-1-1-0">
            远端：同步失败<template v-if="props.item.error"> · {{ props.item.error }}</template>
          </span>
        </template>
      </VTooltip>
      <span v-else class="text-caption" :class="tone">
        远端：<template v-if="!props.item.remoteVersion">当前无数据</template>
        <template v-else>v{{ props.item.remoteVersion }}<template v-if="ago"> - {{ ago }}</template></template>
      </span>
      <VTooltip
        v-if="props.item.syncable !== false"
        :text="action.label"
        content-class="htl-tooltip"
        open-delay="250"
      >
        <template #activator="{ props: tipProps }">
          <VBtn
            :icon="action.icon"
            :color="action.color"
            size="small"
            variant="text"
            density="comfortable"
            :loading="props.item.busy"
            :aria-label="action.label"
            v-bind="tipProps"
            @click="emit('sync')"
          />
        </template>
      </VTooltip>
    </div>
  </div>
</template>
