<script setup lang="ts">
import { mdiDownload, mdiFileDocumentOutline, mdiFolder } from '@mdi/js'
import { VBtn, VIcon, VListItem, VListItemSubtitle, VListItemTitle, VTooltip } from 'vuetify/components'
import type { TreeEntry } from '../../core/tree'

/** 目录里的一行：文件或子目录，文件行右侧带一个「下载」按钮。 */
const props = defineProps<{
  entry: TreeEntry
  active: boolean
  /** 有文件正在下载时，所有下载按钮一起禁用。 */
  busy: boolean
  /** 正在下载的路径（只给这一行转圈）。 */
  busyPath: string
}>()

const emit = defineEmits<{ select: []; download: [] }>()
</script>

<template>
  <VListItem lines="one" :active="props.active" @click="emit('select')">
    <template #prepend>
      <VIcon
        :icon="props.entry.type === 'directory' ? mdiFolder : mdiFileDocumentOutline"
        :color="props.entry.type === 'directory' ? 'primary' : undefined"
      />
    </template>
    <VListItemTitle>{{ props.entry.name }}</VListItemTitle>
    <VListItemSubtitle>{{ props.entry.path }}</VListItemSubtitle>
    <template #append>
      <VTooltip
        v-if="props.entry.type === 'file'"
        :text="'下载 ' + props.entry.name"
        location="top"
        content-class="htl-tooltip"
        open-delay="250"
      >
        <template #activator="{ props: tipProps }">
          <VBtn
            :disabled="props.busy"
            :loading="props.busy && props.busyPath === props.entry.path"
            :aria-label="'下载 ' + props.entry.name"
            :icon="mdiDownload"
            size="small"
            density="comfortable"
            v-bind="tipProps"
            @click.stop="emit('download')"
          />
        </template>
      </VTooltip>
    </template>
  </VListItem>
</template>
