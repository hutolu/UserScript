<script setup lang="ts">
import { mdiFilterVariant, mdiFolder, mdiFolderDownloadOutline } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import {
  VBtn,
  VCard,
  VChip,
  VIcon,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VProgressCircular,
  VTextField,
  VTooltip,
} from 'vuetify/components'
import { showToast } from '@hutolu/core'
import { openDirDownload } from '../../dirJob'
import { downloadFile } from '../../core/download'
import { CANONICAL_ORIGIN, contentPath, parseTarget } from '../../core/target'
import { loadTree, rawFileUrl, type TreeEntry } from '../../core/tree'
import { dirScope, openTarget, planOf, target } from '../../state'
import DirEntryRow from './DirEntryRow.vue'

/** 目录内容卡：只列当前目录的子文件（子目录可点进去），支持整目录下载与单文件下载。 */
const treeEntries = ref<TreeEntry[]>([])
const treePhase = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const treeError = ref('')
const treeQuery = ref('')
const treeBusy = ref(false)
const treeBusyPath = ref('')
let treeToken = 0

/** 目录作用域（state 共享）对应的目录目标（含正确的 tree 页地址与归档地址）。 */
const treeTarget = computed(() => {
  const ctx = dirScope.value
  if (!ctx) return null
  const dir = ctx.dirPath ? '/' + ctx.dirPath.split('/').filter(Boolean).map(encodeURIComponent).join('/') : ''
  return parseTarget(
    CANONICAL_ORIGIN + '/' + ctx.owner + '/' + ctx.repo + '/tree/' + encodeURIComponent(ctx.ref || 'HEAD') + dir,
  )
})

const treeRows = computed(() => {
  const query = treeQuery.value.trim().toLowerCase()
  const files = treeEntries.value.filter((entry) => entry.type === 'file')
  if (!query) return files
  return files.filter((entry) => (entry.name + ' ' + entry.path).toLowerCase().includes(query))
})

const isContextDirActive = computed(() => {
  const value = target.value
  return !!value && value.type === 'repo' && !!dirScope.value && value.dirPath === dirScope.value.dirPath
})

async function loadDirectory() {
  const listing = treeTarget.value
  if (!listing) return
  const token = ++treeToken
  treePhase.value = 'loading'
  treeError.value = ''
  try {
    const entries = await loadTree(listing)
    if (token !== treeToken) return
    treeEntries.value = entries
    treePhase.value = 'ready'
  } catch (error) {
    if (token !== treeToken) return
    treePhase.value = 'error'
    treeError.value = String((error as Error)?.message || error)
  }
}

/** 点子项：文件 = 在目录作用域内选中下载目标（blob 目标，作用域不变），子目录 = 进入该目录（tree 目标）。 */
function selectEntry(entry: TreeEntry) {
  const value = dirScope.value
  if (!value) return
  const base =
    CANONICAL_ORIGIN +
    '/' +
    value.owner +
    '/' +
    value.repo +
    '/' +
    (entry.type === 'directory' ? 'tree/' : 'blob/') +
    encodeURIComponent(value.ref || 'HEAD')
  const path = entry.path.split('/').filter(Boolean).map(encodeURIComponent).join('/')
  openTarget(base + '/' + path)
}

function selectContextDir() {
  const listing = treeTarget.value
  if (!listing?.pageUrl) return
  openTarget(listing.pageUrl)
}

async function downloadTreeFile(entry: TreeEntry) {
  const listing = treeTarget.value
  if (!listing || treeBusy.value) return
  treeBusyPath.value = entry.path
  treeBusy.value = true
  try {
    // 单文件走设置里的下载方式（GM_download 才有进度弹窗，另外两种由浏览器立刻接管）
    const outcome = await downloadFile(rawFileUrl(listing, entry.path), entry.name, planOf('dir'))
    showToast(outcome === 'opened' ? '已在新标签页打开' : '已开始下载', 'success')
  } catch (error) {
    showToast('文件下载失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    treeBusy.value = false
    treeBusyPath.value = ''
  }
}

/** 正在选中的子文件路径（用于高亮）。 */
const activePath = computed(() => {
  const value = target.value
  return value && value.type === 'file' ? contentPath(value) : ''
})

// 作用域变化才重建列表：子文件选中（目标切换但作用域不变）时列表与筛选都保留
watch(
  dirScope,
  (scope) => {
    treeToken++
    treeQuery.value = ''
    if (scope) {
      void loadDirectory()
    } else {
      treeEntries.value = []
      treePhase.value = 'idle'
      treeError.value = ''
    }
  },
  { immediate: true },
)
</script>

<template>
  <VCard class="pa-3">
    <div class="d-flex align-center flex-wrap ga-3">
      <div class="d-flex align-center ga-2 text-subtitle-1">
        <VIcon :icon="mdiFolder" />
        <span>目录内容</span>
      </div>
      <VTextField
        v-model="treeQuery"
        class="flex-grow-1"
        variant="outlined"
        rounded="pill"
        hide-details
        placeholder="过滤目录内文件…"
        aria-label="过滤目录内文件"
        autocomplete="off"
        spellcheck="false"
        :disabled="treePhase === 'loading' || treePhase === 'idle'"
        :prepend-inner-icon="mdiFilterVariant"
      />
    </div>

    <div v-if="dirScope" class="d-flex align-center justify-space-between ga-2 mt-2 text-caption text-medium-emphasis">
      <span class="text-truncate">{{ dirScope.dirPath ? '仓库根目录 / ' + dirScope.dirPath : '仓库根目录' }}</span>
      <VChip size="small" variant="tonal">{{ dirScope.ref || 'HEAD' }}</VChip>
    </div>

    <div v-if="treePhase === 'loading' || treePhase === 'idle'" class="d-flex align-center ga-2 py-2 text-caption">
      <VProgressCircular indeterminate size="14" width="2" />
      <span>正在读取目录内容…</span>
    </div>
    <div v-else-if="treePhase === 'error'" class="d-flex align-center ga-2 py-2 text-caption">
      <span :title="treeError">无法读取目录内容</span>
      <VBtn @click="loadDirectory">重试</VBtn>
    </div>

    <VList v-else class="mt-1 htl-pick-list">
      <TransitionGroup name="htl-list" tag="div">
        <VListItem key="dir" lines="one" :active="isContextDirActive" @click="selectContextDir">
          <template #prepend>
            <VIcon :icon="mdiFolder" color="primary" />
          </template>
          <VListItemTitle>当前目录本身</VListItemTitle>
          <VListItemSubtitle>{{ dirScope?.dirPath || '仓库根目录' }}</VListItemSubtitle>
          <template #append>
            <VTooltip text="下载整个目录" location="top" content-class="htl-tooltip" open-delay="250">
              <template #activator="{ props: tipProps }">
                <VBtn
                  aria-label="下载整个目录"
                  :icon="mdiFolderDownloadOutline"
                  size="small"
                  density="comfortable"
                  v-bind="tipProps"
                  @click.stop="openDirDownload(treeTarget, 'direct')"
                />
              </template>
            </VTooltip>
          </template>
        </VListItem>

        <DirEntryRow
          v-for="entry in treeRows"
          :key="entry.path"
          :entry="entry"
          :active="activePath === entry.path"
          :busy="treeBusy"
          :busy-path="treeBusyPath"
          @select="selectEntry(entry)"
          @download="downloadTreeFile(entry)"
        />

        <VListItem v-if="!treeEntries.length" key="empty">
          <VListItemTitle class="text-caption text-medium-emphasis">该目录为空</VListItemTitle>
        </VListItem>
        <VListItem v-else-if="!treeRows.length" key="nomatch">
          <VListItemTitle class="text-caption text-medium-emphasis">无匹配文件</VListItemTitle>
        </VListItem>
      </TransitionGroup>
    </VList>
  </VCard>
</template>
