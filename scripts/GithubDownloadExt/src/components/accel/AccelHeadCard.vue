<script setup lang="ts">
import { mdiChevronDown, mdiDownload, mdiFilterVariant, mdiLinkVariant } from '@mdi/js'
import { latency as latencyApi } from '@hutolu/core'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VChip, VList, VListItem, VMenu, VTextField } from 'vuetify/components'
import { targetLabel } from '../../core/target'
import { dirDownloadMode, keyword, mode, modeList } from '../../composables/accel'
import { dirJob } from '../../dirJob'
import { latency, target } from '../../state'

/** 加速页吸顶头：目标标题 + 类型 + 下载模式菜单 + 筛选框（占位里带统计）。 */
const value = computed(() => target.value)

/** 类型只有一枚徽章，名字写在模板里。 */
const type = computed(() => {
  const item = value.value
  if (!item) return ''
  if (item.type === 'repo' && item.dirPath) return 'dir'
  return item.type
})

/**
 * 统计条每 600ms 刷新一次：测速时 latency 每秒变化几十次，
 * 逐条触发整页重渲染会让动画与悬停掉帧。
 */
const stats = ref({ total: 0, ok: 0, tested: 0, failed: 0 })
const dirStats = ref({ done: 0, total: 0, saved: 0, failed: 0, phase: 'idle', checking: false })

function refreshStats() {
  const items = modeList.value
  stats.value = {
    total: items.length,
    ok: items.filter((item) => latency[item.template] === 'ok').length,
    tested: items.filter((item) => latency[item.template] != null).length,
    failed: items.filter((item) => latencyApi.isFailed(latency[item.template])).length,
  }
  dirStats.value = {
    done: dirJob.counts.done,
    total: dirJob.counts.total,
    saved: dirJob.counts.saved,
    failed: dirJob.counts.failed,
    phase: dirJob.phase,
    checking: dirJob.checking,
  }
}

watch([modeList, mode, () => dirJob.counts, () => dirJob.phase, () => dirJob.checking], refreshStats, {
  deep: true,
})
refreshStats()
const statsTimer = window.setInterval(refreshStats, 600)
onBeforeUnmount(() => window.clearInterval(statsTimer))

/** 统计条只做数字 → 一句话，写在最靠近输入框的地方。 */
const statsText = computed(() => {
  const s = stats.value
  const dir = dirStats.value
  if (dirDownloadMode.value) {
    if (dir.phase === 'loading') return '正在读取目录文件…'
    if (dir.phase === 'error') return '目录文件读取失败'
    const tail = dir.checking ? ' · 测速中' : dir.phase === 'running' ? ' · 下载中' : ''
    return (
      '完成 ' + dir.done + '/' + dir.total +
      (dir.saved ? ' · 已单独 ' + dir.saved : '') +
      (dir.failed ? ' · 失败 ' + dir.failed : '') +
      tail
    )
  }
  if (mode.value === 'redirect') return '共 ' + s.total + ' 个 · 可用 ' + s.ok + ' · 失败 ' + s.failed
  return '共 ' + s.total + ' 个 · 已测 ' + s.tested + (s.failed ? ' · 异常 ' + s.failed : '')
})

const placeholder = computed(
  () => statsText.value || (dirDownloadMode.value ? '按文件名筛选' : '按域名或模板筛选'),
)
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <div class="text-subtitle-1 flex-grow-1" style="min-width: 0">
        {{ value ? targetLabel(value) : '未识别到内容' }}
      </div>
      <VChip v-if="type === 'release'" size="small" variant="tonal" class="flex-shrink-0">发行版</VChip>
      <VChip v-else-if="type === 'file'" size="small" variant="tonal" class="flex-shrink-0">单文件</VChip>
      <VChip v-else-if="type === 'dir'" size="small" variant="tonal" class="flex-shrink-0">目录</VChip>
      <VChip v-else-if="type === 'repo'" size="small" variant="tonal" class="flex-shrink-0">整仓归档</VChip>
    </div>

    <div class="d-flex align-center ga-2">
      <VMenu location="bottom start">
        <template #activator="{ props: menuProps }">
          <VChip
            variant="elevated"
            density="default"
            link
            aria-label="选择下载模式"
            :append-icon="mdiChevronDown"
            :style="{ '--v-chip-height': '36px', paddingInline: '16px' }"
            v-bind="menuProps"
          >
            {{ mode === 'download' ? '下载' : '重定向' }}
          </VChip>
        </template>
        <VList class="htl-menu-fit">
          <VListItem
            title="下载"
            :prepend-icon="mdiDownload"
            :active="mode === 'download'"
            color="primary"
            @click="mode = 'download'"
          >
            <template #append>
              <VChip
                variant="elevated"
                color="primary"
                :style="mode === 'download' ? undefined : { visibility: 'hidden' }"
              >当前</VChip>
            </template>
          </VListItem>
          <VListItem
            title="重定向"
            :prepend-icon="mdiLinkVariant"
            :active="mode === 'redirect'"
            color="primary"
            @click="mode = 'redirect'"
          >
            <template #append>
              <VChip
                variant="elevated"
                color="primary"
                :style="mode === 'redirect' ? undefined : { visibility: 'hidden' }"
              >当前</VChip>
            </template>
          </VListItem>
        </VList>
      </VMenu>

      <VTextField
        v-model="keyword"
        class="htl-field-36 flex-grow-1"
        variant="outlined"
        density="compact"
        rounded="pill"
        hide-details
        :placeholder="placeholder"
        :aria-label="dirDownloadMode ? '按文件名过滤目录文件' : '按域名或模板过滤加速源'"
        autocomplete="off"
        spellcheck="false"
        :prepend-inner-icon="mdiFilterVariant"
      />
    </div>
  </VCard>
</template>
