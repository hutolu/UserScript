<script setup lang="ts">
import { mdiDownload, mdiFolderDownloadOutline, mdiLightningBolt, mdiSpeedometer, mdiStop } from '@mdi/js'
import { computed } from 'vue'
import { VFab, VIcon, VTooltip } from 'vuetify/components'
import { FabMenu, type FabAction } from '@hutolu/core'
import { dirDownloadMode, isDirTarget, mode } from '../../composables/accel'
import {
  dirJob,
  openDirDownload,
  testIncompleteFiles,
  toggleDirDownload,
} from '../../dirJob'
import { busy, target, testAll, testing } from '../../state'

/** 右下角动作：目录模式下是「下载开关 + 未完成文件测速」，普通模式是「下载目录 + 全部测速」。 */
const dirFabActions = computed<FabAction[]>(() => [
  {
    key: 'download',
    icon: dirJob.phase === 'running' ? mdiStop : mdiDownload,
    label: dirJob.phase === 'running' ? '停止下载' : dirJob.counts.done ? '继续下载' : '开始下载',
    color: dirJob.phase === 'running' ? 'error' : 'primary',
    disabled: dirJob.phase === 'loading' || dirJob.phase === 'error' || dirJob.singleBusy,
    onClick: () => toggleDirDownload(),
  },
  {
    key: 'check',
    icon: mdiSpeedometer,
    label: '测速未完成文件',
    color: 'secondary',
    loading: dirJob.checking,
    disabled: dirJob.phase === 'running' || (!dirJob.counts.failed && !dirJob.counts.pending),
    onClick: () => void testIncompleteFiles(),
  },
])
</script>

<template>
  <div v-if="dirDownloadMode" class="htl-fab-layer">
    <FabMenu :actions="dirFabActions" />
  </div>

  <div v-else class="htl-fab-layer ga-2">
    <VTooltip v-if="isDirTarget" text="下载目录" location="left" content-class="htl-tooltip" open-delay="250">
      <template #activator="{ props: tipProps }">
        <VFab
          color="primary"
          size="large"
          density="default"
          icon
          aria-label="下载目录"
          v-bind="tipProps"
          @click="openDirDownload(target, 'shard')"
        >
          <VIcon :icon="mdiFolderDownloadOutline" />
        </VFab>
      </template>
    </VTooltip>

    <VTooltip :text="testing ? '正在测速…' : '全部测速'" location="left" content-class="htl-tooltip" open-delay="250">
      <template #activator="{ props: tipProps }">
        <VFab
          color="primary"
          size="large"
          density="default"
          icon
          :loading="testing"
          :disabled="busy"
          aria-label="全部测速"
          v-bind="tipProps"
          @click="testAll(mode)"
        >
          <VIcon :icon="mdiLightningBolt" />
        </VFab>
      </template>
    </VTooltip>
  </div>
</template>
