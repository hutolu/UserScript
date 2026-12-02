<script setup lang="ts">
import { mdiArrowRight, mdiContentCopy, mdiDotsHorizontal, mdiOpenInNew } from '@mdi/js'
import { computed, nextTick, ref } from 'vue'
import {
  VBtn,
  VCard,
  VChip,
  VList,
  VListItem,
  VMenu,
  VTextField,
  VTooltip,
} from 'vuetify/components'
import { copyText, showToast } from '@hutolu/core'
import { CANONICAL_ORIGIN, parseTarget, targetLabel } from '../../core/target'
import { dirScope, openTarget, target } from '../../state'
import TypeChips from './TypeChips.vue'

/** 顶部链接卡：输入框 + 当前目标标题 + 复制/更多 + 副行 + 类型徽章。 */
const input = ref(target.value?.pageUrl || location.href)
const parsed = computed(() => target.value)
const parsing = ref(false)

/** 目录作用域（state 共享）对应的目录目标（含正确的 tree 页地址与归档地址）。 */
const treeTarget = computed(() => {
  const ctx = dirScope.value
  if (!ctx) return null
  const dir = ctx.dirPath ? '/' + ctx.dirPath.split('/').filter(Boolean).map(encodeURIComponent).join('/') : ''
  return parseTarget(
    CANONICAL_ORIGIN + '/' + ctx.owner + '/' + ctx.repo + '/tree/' + encodeURIComponent(ctx.ref || 'HEAD') + dir,
  )
})

/** 头部标题跟随目录作用域：选中子文件时仍显示当前目录的标题，不随下载目标变成文件而改变。 */
const headTitle = computed(() => {
  const listing = treeTarget.value
  if (listing) return targetLabel(listing)
  return parsed.value ? targetLabel(parsed.value) : ''
})

const refText = computed(() => {
  const value = parsed.value
  if (!value) return ''
  if (value.type === 'repo' && (!value.ref || value.ref === 'HEAD')) return 'main'
  return value.tag || value.ref || value.branch || 'HEAD'
})

const subLine = computed(() => {
  const value = parsed.value
  if (!value) return ''
  const parts = [refText.value]
  if (value.dirPath) parts.push(value.dirPath)
  if (value.filename) parts.push(value.owner + '/' + value.repo)
  return parts.join(' · ')
})
async function apply() {
  if (parsing.value) return
  parsing.value = true
  try {
    if (openTarget(input.value) && target.value?.pageUrl) input.value = target.value.pageUrl
    await nextTick()
  } finally {
    parsing.value = false
  }
}

async function copy() {
  const value = parsed.value
  // 目录没有官方下载地址（只有整仓归档），复制与打开都映射到目录页面本身。
  const href = value && value.type === 'repo' && value.dirPath ? value.pageUrl : value?.url || input.value
  await copyText(href)
  showToast('已复制', 'success')
}

function openPage() {
  const href = parsed.value?.pageUrl || parsed.value?.url
  if (href) window.open(href, '_blank', 'noopener')
}
</script>

<template>
  <VCard class="pa-3">
    <VTextField
      v-model="input"
      placeholder="粘贴 GitHub 链接"
      variant="outlined"
      hide-details
      @keydown.enter="apply"
    >
      <template #append-inner>
        <VTooltip text="解析链接" location="top" content-class="htl-tooltip" open-delay="250">
          <template #activator="{ props: tipProps }">
            <VBtn
              :icon="mdiArrowRight"
              :loading="parsing"
              aria-label="解析链接"
              size="small"
              density="comfortable"
              v-bind="tipProps"
              @click="apply"
            />
          </template>
        </VTooltip>
      </template>
    </VTextField>

    <template v-if="parsed">
      <div class="d-flex align-center ga-2 mt-3">
        <div class="text-subtitle-1 flex-1-1-0 htl-wrap-title">{{ headTitle }}</div>
        <VTooltip text="复制链接" location="top" content-class="htl-tooltip" open-delay="250">
          <template #activator="{ props: tipProps }">
            <VBtn
              :icon="mdiContentCopy"
              aria-label="复制链接"
              size="small"
              density="comfortable"
              v-bind="tipProps"
              @click="copy"
            />
          </template>
        </VTooltip>
        <VMenu location="bottom end">
          <template #activator="{ props: menuProps }">
            <VTooltip text="更多操作" location="top" content-class="htl-tooltip" open-delay="250">
              <template #activator="{ props: tipProps }">
                <VBtn
                  :icon="mdiDotsHorizontal"
                  aria-label="更多"
                  size="small"
                  density="comfortable"
                  v-bind="{ ...menuProps, ...tipProps }"
                />
              </template>
            </VTooltip>
          </template>
          <VList>
            <VListItem title="复制链接" :prepend-icon="mdiContentCopy" @click="copy" />
            <VListItem title="打开页面" :prepend-icon="mdiOpenInNew" @click="openPage" />
          </VList>
        </VMenu>
      </div>
      <div class="text-caption text-medium-emphasis">{{ subLine }}</div>
      <div class="d-flex flex-wrap ga-1 mt-2">
        <TypeChips />
        <VChip size="small" variant="elevated" color="primary">当前</VChip>
        <VChip v-if="parsed.type === 'repo'" size="small" variant="elevated" color="primary">默认</VChip>
      </div>
    </template>
  </VCard>
</template>
