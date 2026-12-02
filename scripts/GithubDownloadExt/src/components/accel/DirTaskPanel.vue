<script setup lang="ts">
import { mdiFilterVariant, mdiFolderDownloadOutline, mdiRefresh } from '@mdi/js'
import {
  VBtn,
  VCard,
  VEmptyState,
  VProgressCircular,
  VVirtualScroll,
} from 'vuetify/components'
import { dirFiles, keyword } from '../../composables/accel'
import { dirJob, openDirDownload, reloadDirFiles } from '../../dirJob'
import { target } from '../../state'
import DirFileRow from '../download/DirFileRow.vue'

/** 目录 + 下载模式：直接把目录里的每个文件当成一条下载任务。 */
</script>

<template>
  <VCard variant="flat" class="overflow-hidden">
    <div v-if="dirJob.phase === 'loading'" class="d-flex align-center ga-2 pa-3 text-caption">
      <VProgressCircular indeterminate size="14" width="2" />
      <span>{{ dirJob.note || '正在读取目录文件…' }}</span>
    </div>

    <div v-else-if="dirJob.phase === 'error'" class="d-flex flex-column ga-2 pa-3">
      <div class="text-body-2 text-error">{{ dirJob.error }}</div>
      <div class="d-flex ga-2 flex-wrap">
        <VBtn size="small" variant="tonal" :prepend-icon="mdiRefresh" @click="reloadDirFiles">重试读取</VBtn>
        <VBtn size="small" variant="tonal" :prepend-icon="mdiFolderDownloadOutline" @click="openDirDownload(target, 'direct')">
          打开下载面板
        </VBtn>
      </div>
    </div>

    <div v-else-if="dirFiles.length">
      <VVirtualScroll :items="dirFiles" :item-height="64" height="420">
        <template #default="{ item }">
          <DirFileRow :item="item" />
        </template>
      </VVirtualScroll>
    </div>

    <VEmptyState
      v-else
      :icon="mdiFilterVariant"
      :title="keyword ? '没有匹配的文件' : '目录里没有可下载的文件'"
      :text="keyword ? '换个关键词，或清空筛选后再试' : '换一个目录，或到「信息」页重新解析链接'"
    />
  </VCard>
</template>
