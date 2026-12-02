<script setup lang="ts">
import {
  mdiAlertCircle,
  mdiCheckCircle,
  mdiDownload,
  mdiFileDocumentOutline,
} from '@mdi/js'
import { computed } from 'vue'
import {
  VIcon,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VTooltip,
} from 'vuetify/components'
import { formatSize } from '@hutolu/core'
import { dirJob, downloadSingle } from '../../dirJob'
import { failureKind } from '../../core/payload'
import type { DirFileItem } from '../../core/dirDownload'
import DirFileActions from './DirFileActions.vue'

/** 目录文件行：图标 + 路径 + 一行说明，右侧动作在 `DirFileActions`。 */
const props = defineProps<{ item: DirFileItem }>()

/** 正在下载（整目录批次或本行单文件）时，行内动作全部禁用。 */
const busy = computed(
  () => dirJob.phase === 'running' || dirJob.singleBusy || props.item.status === 'loading',
)

const icon = computed(() => {
  if (props.item.status === 'done') return mdiCheckCircle
  if (props.item.status === 'failed') return mdiAlertCircle
  if (props.item.status === 'saved') return mdiDownload
  return mdiFileDocumentOutline
})

const iconColor = computed(() => {
  if (props.item.status === 'done') return 'success'
  if (props.item.status === 'failed') return 'error'
  if (props.item.status === 'saved') return 'info'
  if (props.item.status === 'loading') return 'primary'
  return undefined
})

const subLine = computed(() => {
  const item = props.item
  const size = item.total || item.size
  const parts: string[] = []
  if (size) parts.push(formatSize(size))
  // 失败只给短分类（HTTP 403 / 内容异常 / 网络异常），完整原因在 tooltip 里。
  if (item.status === 'failed') parts.push(failureKind(item.error))
  else if (item.status === 'saved') parts.push('已单独保存 · 未进压缩包')
  else if (item.route === 'shard') parts.push(templateTitle(item.template || item.assigned))
  else parts.push('直连')
  return parts.join(' · ')
})

const rowHint = computed(() => {
  const item = props.item
  if (item.status === 'loading' || dirJob.phase === 'running') return ''
  if (item.status === 'failed') return '点击重试下载' + (item.error ? ' · ' + item.error : '')
  if (item.status === 'pending') return '点击下载该文件'
  if (item.status === 'saved') return '已单独保存，未进压缩包；点击可重新下载'
  return '已入包；点击可重新下载'
})

function templateTitle(template: string): string {
  if (!template) return '分流'
  return dirJob.pool.find((source) => source.template === template)?.title || '分流'
}

function onRowClick() {
  if (!busy.value) void downloadSingle(props.item.id)
}
</script>

<template>
  <VTooltip
    :text="rowHint || undefined"
    :disabled="!rowHint"
    location="top"
    content-class="htl-tooltip"
    open-delay="400"
  >
    <template #activator="{ props: tipProps }">
      <VListItem v-bind="tipProps" lines="one" @click="onRowClick">
        <template #prepend>
          <VIcon :icon="icon" :color="iconColor" />
        </template>
        <VListItemTitle>{{ props.item.path }}</VListItemTitle>
        <VListItemSubtitle>{{ subLine }}</VListItemSubtitle>
        <template #append>
          <DirFileActions :item="props.item" />
        </template>
      </VListItem>
    </template>
  </VTooltip>
</template>
