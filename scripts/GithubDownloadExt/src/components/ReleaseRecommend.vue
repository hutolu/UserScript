<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  VBtn,
  VCard,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VProgressCircular,
} from 'vuetify/components'
import { platformLabel } from '../core/asset'
import type { ReleaseAsset } from '../core/types'
import {
  activeAssetName,
  assetProfile,
  compatibleOf,
  currentRelease,
  isLatest,
  isReleaseAsset,
  latestRelease,
  loadReleaseList,
  recommendedOf,
  releasePhase,
  selectRelease,
  selectedCompatible,
  useAsset,
} from '../state'
import CompatList from './accel/CompatList.vue'

defineProps<{ compact?: boolean }>()

/** 兼容资产默认收起；点击推荐行整行展开/收起，行尾不再放图标按钮。 */
const expanded = ref(false)

const platformText = computed(() => platformLabel(assetProfile))
/**
 * 标题：当前所选资产在推荐范围内（推荐项或兼容集）时显示当前项；
 * 否则始终显示最推荐项——绝不把不兼容的当前选择当成标题。
 */
const titleName = computed(() => {
  const recommended = recommendedOf.value
  const active = activeAssetName.value
  if (isReleaseAsset.value && active && selectedCompatible.value) return active
  if (recommended) return recommended.name
  return (isReleaseAsset.value ? active : '') || ''
})
/** 可推荐全集（推荐项 + 兼容项）去掉标题展示的那一项，就是下方要列出的其余项。 */
const alternatives = computed<ReleaseAsset[]>(() => {
  const list: ReleaseAsset[] = []
  if (recommendedOf.value) list.push(recommendedOf.value)
  for (const item of compatibleOf.value) list.push(item)
  return list.filter((item) => item.name !== titleName.value)
})

function useRecommended() {
  if (recommendedOf.value) useAsset(recommendedOf.value)
}

function switchLatest() {
  if (latestRelease.value) void selectRelease(latestRelease.value.tag)
}

/** 点推荐行：还有其它可推荐项时整行负责展开/收起下方列表。 */
function toggleCompat() {
  if (alternatives.value.length) expanded.value = !expanded.value
}

function pick(item: ReleaseAsset) {
  useAsset(item)
  expanded.value = false
}
</script>

<template>
  <VCard v-if="currentRelease || releasePhase === 'loading' || releasePhase === 'error'" class="pa-2">
    <!-- 非最新版提示合并为一行文字按钮，字号缩小后保持单行不换行 -->
    <div
      v-if="latestRelease && currentRelease && !isLatest"
      class="text-caption text-medium-emphasis text-no-wrap text-truncate mb-1"
    >
      当前不是最新发行版（<span
        class="text-primary font-weight-bold"
        role="button"
        aria-label="切换到最新发行版"
        style="cursor: pointer"
        @click="switchLatest"
      >切换到最新 {{ latestRelease.tag }}</span>）
    </div>

    <div v-if="releasePhase === 'loading' && !currentRelease" class="d-flex align-center ga-2 pa-2">
      <VProgressCircular indeterminate size="16" width="2" />
      <span class="text-caption">正在读取发行版…</span>
    </div>

    <div v-else-if="releasePhase === 'error'" class="d-flex align-center ga-2 pa-2">
      <span class="text-body-2 flex-grow-1">无法读取发行版列表</span>
      <VBtn @click="loadReleaseList">重试</VBtn>
    </div>

    <template v-else-if="currentRelease">
      <!-- 推荐项与兼容项合成一张列表：无竖条装饰、不压缩宽度（不用 nav/pick-list），推荐行整行点击展开/收起 -->
      <!-- 推荐行不做选中态：所选资产已在推荐范围内时不加 active 底色，避免整行变灰像禁用 -->
      <VList :lines="false" class="py-0">
        <VListItem @click="toggleCompat">
          <!-- 收起时单行省略，展开后完整换行 -->
          <VListItemTitle :class="[compact ? 'text-body-2' : 'text-subtitle-2', expanded ? 'htl-wrap-title' : '']">
            {{ titleName || '未识别到资产' }}
          </VListItemTitle>
          <VListItemSubtitle v-if="platformText || alternatives.length">
            {{ platformText }}<template v-if="platformText && alternatives.length"> · </template><template v-if="alternatives.length">另外有 {{ alternatives.length }} 个兼容资产</template>
          </VListItemSubtitle>
          <template #append>
            <!-- 所选资产已在推荐范围内（推荐项或兼容集）时不提示切换 -->
            <VBtn v-if="!selectedCompatible && recommendedOf" color="primary" @click.stop="useRecommended">
              使用推荐
            </VBtn>
          </template>
        </VListItem>

        <CompatList :items="alternatives" :expanded="expanded" @pick="pick" />
      </VList>
    </template>
  </VCard>
</template>
