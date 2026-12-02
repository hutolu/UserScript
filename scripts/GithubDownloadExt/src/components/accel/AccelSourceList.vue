<script setup lang="ts">
import { mdiFilterVariant, mdiFolderDownloadOutline, mdiLinkVariant } from '@mdi/js'
import { VBtn, VCard, VEmptyState } from 'vuetify/components'
import { showToast } from '@hutolu/core'
import { isDirTarget, sourceList } from '../../composables/accel'
import { openDirDownload } from '../../dirJob'
import type { SourceItem } from '../../core/types'
import { download, latency, target, testSource, testingMap, toggleSource } from '../../state'
import AccelRow from '../AccelRow.vue'

/** 加速源列表：没有内容时按「有目标 / 没目标」给两种空态。 */
function disableSource(item: SourceItem) {
  toggleSource(item, false)
  showToast('已禁用 ' + item.title, 'info')
}

/** 目录目标的重定向源（如 DownGit）打开落地页；普通目标维持单源下载。 */
function openSource(item: SourceItem) {
  void download(item)
}
</script>

<template>
  <VCard v-if="sourceList.length" variant="flat" class="overflow-hidden">
    <div>
      <AccelRow
        v-for="item in sourceList"
        :key="item.template"
        :item="item"
        :latency="latency"
        :testing-map="testingMap"
        :has-target="!!target"
        @open="openSource"
        @test="testSource"
        @disable="disableSource"
      />
    </div>
  </VCard>

  <VEmptyState
    v-if="!sourceList.length"
    :icon="target ? mdiFilterVariant : mdiLinkVariant"
    :title="target ? (isDirTarget ? '没有可用的重定向源' : '没有符合条件的加速源') : '还没有解析到下载内容'"
    :text="target ? '换个关键词，或清空筛选后再试' : '先到「信息」页粘贴 GitHub 链接'"
  >
    <template v-if="isDirTarget" #actions>
      <VBtn color="primary" :prepend-icon="mdiFolderDownloadOutline" @click="openDirDownload(target, 'direct')">
        下载目录（直连）
      </VBtn>
    </template>
  </VEmptyState>
</template>
