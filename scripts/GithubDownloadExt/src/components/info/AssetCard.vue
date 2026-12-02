<script setup lang="ts">
import { mdiDownload, mdiFilterVariant } from '@mdi/js'
import { computed, ref } from 'vue'
import {
  VBtn,
  VCard,
  VChip,
  VIcon,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VTextField,
} from 'vuetify/components'
import { formatSize } from '@hutolu/core'
import type { ReleaseAsset } from '../../core/types'
import { activeAssetName, compatibleOf, currentRelease, recommendedOf, useAsset } from '../../state'

/** 资产文件卡：过滤框 + 推荐置顶的资产列表。 */
const assetQuery = ref('')

/** 兼容资产置顶（推荐项在前、其余按匹配度），余下保持原始顺序。 */
const orderedAssets = computed<ReleaseAsset[]>(() => {
  const release = currentRelease.value
  if (!release) return []
  const recommended = recommendedOf.value
  const pinned: ReleaseAsset[] = []
  if (recommended) pinned.push(recommended)
  for (const item of compatibleOf.value) {
    if (item.name !== recommended?.name) pinned.push(item)
  }
  const pinnedNames = new Set(pinned.map((item) => item.name))
  return [...pinned, ...release.assets.filter((asset) => !pinnedNames.has(asset.name))]
})

const assetRows = computed(() => {
  const query = assetQuery.value.trim().toLowerCase()
  if (!query) return orderedAssets.value
  return orderedAssets.value.filter((item) => item.name.toLowerCase().includes(query))
})

function openAsset(asset: ReleaseAsset) {
  window.open(asset.url, '_blank', 'noopener')
}
</script>

<template>
  <VCard v-if="currentRelease" class="pa-3">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiDownload" />
      <span class="text-subtitle-2 flex-grow-1">资产文件</span>
    </div>
    <VTextField
      v-model="assetQuery"
      class="mt-2"
      placeholder="过滤资产文件…"
      aria-label="过滤资产文件"
      variant="outlined"
      hide-details
      autocomplete="off"
      spellcheck="false"
      :prepend-inner-icon="mdiFilterVariant"
    />
    <VList class="py-0 mt-1 htl-pick-list">
      <TransitionGroup name="htl-list" tag="div">
        <VListItem
          v-for="asset in assetRows"
          :key="asset.name"
          lines="one"
          :active="activeAssetName === asset.name"
          @click="useAsset(asset)"
        >
          <VListItemTitle class="text-truncate">{{ asset.name }}</VListItemTitle>
          <VListItemSubtitle v-if="asset.size > 0">{{ formatSize(asset.size) }}</VListItemSubtitle>
          <template #append>
            <VChip v-if="recommendedOf?.name === asset.name" variant="tonal" color="primary">
              推荐
            </VChip>
            <VBtn
              class="ms-1"
              :icon="mdiDownload"
              size="small"
              density="comfortable"
              aria-label="下载原文件"
              @click.stop="openAsset(asset)"
            />
          </template>
        </VListItem>
        <VListItem v-if="!assetRows.length" key="empty">
          <VListItemTitle class="text-caption">
            {{ currentRelease.assets.length ? '无匹配资产' : '暂无资产' }}
          </VListItemTitle>
        </VListItem>
      </TransitionGroup>
    </VList>
  </VCard>
</template>
