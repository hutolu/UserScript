<script setup lang="ts">
import { mdiTag } from '@mdi/js'
import { computed } from 'vue'
import { VCard, VIcon, VListItem, VSelect } from 'vuetify/components'
import { currentRelease, isLatest, isReleaseContext, latestRelease, releases, selectRelease, target } from '../../state'

/** 资产信息卡：发行版下拉 + 「当前不是最新」提示 + 发布日期。 */
const parsed = computed(() => target.value)

const refText = computed(() => {
  const value = parsed.value
  if (!value) return ''
  if (value.type === 'repo' && (!value.ref || value.ref === 'HEAD')) return 'main'
  return value.tag || value.ref || value.branch || 'HEAD'
})

const versionItems = computed(() =>
  isReleaseContext.value
    ? releases.value.map((item) => ({ title: item.tag, value: item.tag, latest: item.latest }))
    : [{ title: refText.value, value: refText.value, latest: false }],
)

const versionValue = computed(() =>
  isReleaseContext.value ? currentRelease.value?.tag || refText.value : refText.value,
)

const releaseDate = computed(() =>
  currentRelease.value?.publishedAt ? currentRelease.value.publishedAt.slice(0, 10) : '',
)

function onVersion(value: string) {
  if (isReleaseContext.value) void selectRelease(value)
}

function switchLatest() {
  if (latestRelease.value) void selectRelease(latestRelease.value.tag)
}
</script>

<template>
  <VCard v-if="parsed && versionItems.length > 1" class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiTag" />
      <span class="text-subtitle-2">资产信息</span>
    </div>
    <VSelect
      :label="parsed.type === 'release' ? '版本' : '分支'"
      :items="versionItems"
      :model-value="versionValue"
      variant="outlined"
      hide-details
      @update:model-value="onVersion"
    >
      <template #item="{ props: itemProps, item }">
        <VListItem v-bind="itemProps" :title="undefined">
          <template #title>
            {{ item.title }}<span v-if="item.latest" class="text-primary"> · 最新</span>
          </template>
        </VListItem>
      </template>
    </VSelect>
    <div
      v-if="latestRelease && currentRelease && !isLatest"
      class="text-caption text-medium-emphasis text-no-wrap text-truncate"
    >
      当前不是最新发行版（<span
        class="text-primary font-weight-bold"
        role="button"
        aria-label="切换到最新发行版"
        style="cursor: pointer"
        @click="switchLatest"
      >切换到最新 {{ latestRelease.tag }}</span>）
    </div>
    <div v-if="releaseDate" class="text-caption text-medium-emphasis">{{ releaseDate }} 更新</div>
  </VCard>
</template>
