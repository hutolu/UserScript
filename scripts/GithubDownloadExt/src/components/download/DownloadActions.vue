<script setup lang="ts">
import { mdiDownload, mdiFolderDownloadOutline, mdiRefresh, mdiStop } from '@mdi/js'
import { computed } from 'vue'
import { VBtn } from 'vuetify/components'
import {
  cancelDirDownload,
  closeDirSheet,
  dirJob,
  retryFailed,
  saveDirZip,
  startDirDownload,
} from '../../dirJob'

/** 底部动作随下载阶段切换：开始 / 停止 + 后台 / 重试 + 保存已下载。 */
const counts = computed(() => dirJob.counts)
</script>

<template>
  <div class="d-flex ga-2">
    <template v-if="dirJob.phase === 'ready'">
      <VBtn block color="primary" :prepend-icon="mdiFolderDownloadOutline" :disabled="dirJob.singleBusy" @click="startDirDownload">
        开始下载
      </VBtn>
    </template>
    <template v-else-if="dirJob.phase === 'running'">
      <VBtn class="flex-grow-1" variant="tonal" color="error" :prepend-icon="mdiStop" @click="cancelDirDownload">
        停止
      </VBtn>
      <VBtn class="flex-grow-1" variant="tonal" @click="closeDirSheet">后台运行</VBtn>
    </template>
    <template v-else-if="dirJob.phase === 'done'">
      <VBtn v-if="counts.failed" variant="tonal" color="warning" :prepend-icon="mdiRefresh" @click="retryFailed">
        重试失败项（{{ counts.failed }}）
      </VBtn>
      <VBtn v-if="counts.done" color="primary" :prepend-icon="mdiDownload" @click="saveDirZip()">
        保存已下载
      </VBtn>
    </template>
    <VBtn variant="text" @click="closeDirSheet">关闭</VBtn>
  </div>
</template>
