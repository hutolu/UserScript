<script setup lang="ts">
import { mdiArchiveArrowDownOutline, mdiClose, mdiCloudDownload, mdiFileDocumentOutline, mdiFolderDownloadOutline, mdiLinkVariant, mdiRefresh } from '@mdi/js'
import { computed } from 'vue'
import {
  VBtn,
  VBtnToggle,
  VCard,
  VIcon,
  VProgressCircular,
  VTooltip,
  VVirtualScroll,
  VBottomSheet,
} from 'vuetify/components'
import { formatSize } from '@hutolu/core'
import {
  bindCustomDirect,
  bindCustomSource,
  closeCustom,
  closeDirSheet,
  dirCustom,
  dirJob,
  reloadDirFiles,
  saveArchiveFallback,
  setGlobalRoute,
} from '../../dirJob'
import type { DirRoute } from '../../core/dirDownload'
import DirFileRow from './DirFileRow.vue'
import DownloadActions from './DownloadActions.vue'
import DownloadProgress from './DownloadProgress.vue'
import SourcePicker from './SourcePicker.vue'

/** 当前自定义面板绑定的那条文件：标题只显示它的文件名。 */
const customName = computed(() => dirCustom.id.split('/').pop() || dirCustom.id)

const customItem = computed(() => dirJob.items.find((entry) => entry.id === dirCustom.id))

/** 当前绑定的分流源模板，用于在列表里高亮。 */
const currentAssigned = computed(() => (customItem.value?.route === 'shard' ? customItem.value.assigned : ''))

/** 当前走的是直连时高亮「官方直连」。 */
const currentDirect = computed(() => customItem.value?.route === 'direct')

/** 目录下载面板：标题 / 读取中 / 读取失败 / 下载方式 + 进度 + 文件列表 + 底部动作。 */
const metaLine = computed(() => {
  const parts: string[] = []
  if (dirJob.phase === 'loading' || dirJob.phase === 'closed') return '正在读取目录文件…'
  parts.push(dirJob.counts.total + ' 个文件')
  if (dirJob.totalBytes) parts.push('总 ' + formatSize(dirJob.totalBytes))
  if (dirJob.via === 'html') parts.push('页面读取')
  if (dirJob.skipped.length) parts.push('跳过 ' + dirJob.skipped.length + ' 项')
  return parts.join(' · ')
})
</script>

<template>
  <VBottomSheet
    :model-value="dirJob.sheet"
    max-height="82vh"
    contained
    :retain-focus="false"
    :persistent="dirJob.phase === 'running'"
    @update:model-value="(open: boolean) => { if (!open) closeDirSheet() }"
  >
    <VCard variant="flat" class="pa-4 d-flex flex-column ga-3">
      <!-- 选源模式：这个弹层的唯一作用就是给某一条文件换下载源，别的一概不出现。 -->
      <template v-if="dirCustom.id">
        <div class="d-flex align-start ga-2">
          <div class="text-subtitle-1 d-flex align-center ga-2 flex-grow-1" style="min-width: 0">
            <VIcon :icon="mdiFileDocumentOutline" />
            <span class="text-truncate">{{ customName }}</span>
          </div>
          <VTooltip text="关闭" location="top" content-class="htl-tooltip" open-delay="250">
            <template #activator="{ props: tipProps }">
              <VBtn
                :icon="mdiClose"
                aria-label="关闭"
                size="small"
                density="comfortable"
                v-bind="tipProps"
                @click="closeCustom"
              />
            </template>
          </VTooltip>
        </div>
        <SourcePicker
          v-model:query="dirCustom.query"
          :sources="dirJob.pool"
          :active="currentAssigned"
          :direct="true"
          :direct-active="currentDirect"
          :disabled="dirJob.singleBusy"
          @pick="bindCustomSource"
          @direct="bindCustomDirect"
        />
      </template>

      <template v-else>
        <div class="d-flex align-start ga-2">
          <div class="flex-grow-1" style="min-width: 0">
            <div class="text-subtitle-1 d-flex align-center ga-2">
              <VIcon :icon="mdiFolderDownloadOutline" />
              <span class="text-truncate">{{ dirJob.title || '下载目录' }}</span>
            </div>
            <div class="text-caption text-medium-emphasis">{{ metaLine }}</div>
          </div>
          <VTooltip text="关闭" location="top" content-class="htl-tooltip" open-delay="250">
            <template #activator="{ props: tipProps }">
              <VBtn
                :icon="mdiClose"
                aria-label="关闭"
                size="small"
                density="comfortable"
                v-bind="tipProps"
                @click="closeDirSheet"
              />
            </template>
          </VTooltip>
        </div>

        <div v-if="dirJob.phase === 'loading'" class="d-flex align-center ga-2 py-2 text-caption">
          <VProgressCircular indeterminate size="14" width="2" />
          <span>{{ dirJob.note || '正在读取目录文件…' }}</span>
        </div>

        <div v-else-if="dirJob.phase === 'error'" class="d-flex flex-column ga-2">
          <div class="text-body-2 text-error">{{ dirJob.error }}</div>
          <div class="text-caption text-medium-emphasis">可以重试读取，或用整仓归档提取当前目录。</div>
          <div class="d-flex ga-2">
            <VBtn variant="tonal" :prepend-icon="mdiRefresh" @click="reloadDirFiles">重试读取</VBtn>
            <VBtn variant="tonal" :prepend-icon="mdiArchiveArrowDownOutline" @click="saveArchiveFallback">
              整包归档提取
            </VBtn>
            <VBtn variant="text" @click="closeDirSheet">关闭</VBtn>
          </div>
        </div>

        <template v-else>
          <div v-if="dirJob.note" class="text-caption text-medium-emphasis">{{ dirJob.note }}</div>

          <div class="d-flex align-center ga-2">
            <span class="text-caption text-medium-emphasis">下载方式</span>
            <VBtnToggle
              :model-value="dirJob.route"
              mandatory
              variant="flat"
              density="compact"
              aria-label="下载方式"
              :disabled="dirJob.phase === 'running'"
              @update:model-value="setGlobalRoute($event as DirRoute)"
            >
              <VBtn value="direct" :prepend-icon="mdiLinkVariant">直连</VBtn>
              <VBtn value="shard" :prepend-icon="mdiCloudDownload" :disabled="!dirJob.pool.length">分流</VBtn>
            </VBtnToggle>
          </div>

          <DownloadProgress />

          <div class="htl-dl-list">
            <VVirtualScroll :items="dirJob.items" :item-height="64" height="300">
              <template #default="{ item }">
                <DirFileRow :item="item" />
              </template>
            </VVirtualScroll>
          </div>

          <DownloadActions />
        </template>
      </template>
    </VCard>
  </VBottomSheet>
</template>
