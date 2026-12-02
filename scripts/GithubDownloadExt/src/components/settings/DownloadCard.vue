<script setup lang="ts">
import { computed, ref } from 'vue'
import { mdiDownload, mdiLockOutline, mdiMemory, mdiOpenInNew, mdiTrayArrowDown } from '@mdi/js'
import {
  VCard,
  VChip,
  VIcon,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
} from 'vuetify/components'
import { downloadModes } from '@hutolu/core'
import type { DownloadMode } from '@hutolu/core'
import { downloadPlans, toggleDownloadMode } from '../../state'
import type { AssetType } from '../../core/types'

/** 下载计划按文件类型分开设置：点选顺序即优先级，第一项主要、第二项兜底。 */
const icons: Record<DownloadMode, string> = {
  tab: mdiOpenInNew,
  direct: mdiDownload,
  gm: mdiTrayArrowDown,
  memory: mdiMemory,
}

/** 目录压缩包必须整份取回再裁剪，只能交给 GM_download，因此该项策略固定、不可更改。 */
const LOCKED_MODE: DownloadMode = 'gm'

const types: Array<{ key: AssetType; label: string }> = [
  { key: 'release', label: '发行版' },
  { key: 'file', label: '单文件' },
  { key: 'dir', label: '目录' },
  { key: 'repo', label: '整仓归档' },
]
const activeType = ref<AssetType>('release')
/** 目录策略固定为 GM_download，列表只读。 */
const locked = computed(() => activeType.value === 'dir')

/** 右侧标签：常规类型显示主要/兜底，目录锁定时只标出固定的那一项。 */
function tagOf(mode: DownloadMode): '主要' | '兜底' | '固定' | '' {
  if (locked.value) return mode === LOCKED_MODE ? '固定' : ''
  const plan = downloadPlans.value[activeType.value] || []
  const index = plan.indexOf(mode)
  return index === 0 ? '主要' : index === 1 ? '兜底' : ''
}

function pick(mode: DownloadMode): void {
  if (locked.value) return
  toggleDownloadMode(activeType.value, mode)
}
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiTrayArrowDown" />
      <span class="text-subtitle-1">下载方式</span>
    </div>
    <div class="text-caption text-medium-emphasis">
      请根据实际情况选用合适的下载策略
    </div>
    <div class="d-flex flex-wrap ga-2" role="group" aria-label="文件类型">
      <VChip
        v-for="item in types"
        :key="item.key"
        size="small"
        density="default"
        :variant="activeType === item.key ? 'elevated' : undefined"
        :color="activeType === item.key ? 'primary' : undefined"
        :aria-pressed="activeType === item.key"
        @click="activeType = item.key"
      >
        {{ item.label }}
      </VChip>
    </div>
    <div v-if="locked" class="d-flex align-center ga-2 text-caption text-medium-emphasis">
      <VIcon :icon="mdiLockOutline" size="16" />
      <span>目录打包下载因其特殊实现方式，此策略暂不支持更改</span>
    </div>
    <div role="group" aria-label="下载方式" :aria-disabled="locked || undefined">
      <VList class="py-0 htl-pick-list" density="compact">
        <VListItem
          v-for="option in downloadModes"
          :key="option.value"
          :lines="tagOf(option.value) ? 'two' : 'one'"
          role="checkbox"
          :active="!!tagOf(option.value)"
          :aria-checked="!!tagOf(option.value)"
          :disabled="locked"
          @click="pick(option.value)"
        >
          <template #prepend>
            <VIcon :icon="icons[option.value]" />
          </template>
          <VListItemTitle>{{ option.title }}</VListItemTitle>
          <VListItemSubtitle v-if="tagOf(option.value)">{{ option.hint }}</VListItemSubtitle>
          <template #append>
            <VChip
              v-if="tagOf(option.value)"
              size="small"
              variant="tonal"
              :color="tagOf(option.value) === '兜底' ? undefined : 'primary'"
            >
              {{ tagOf(option.value) }}
            </VChip>
          </template>
        </VListItem>
      </VList>
    </div>
  </VCard>
</template>
