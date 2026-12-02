<script setup lang="ts">
import {
  mdiChevronDown,
  mdiCursorDefault,
  mdiDownload,
  mdiFileDocumentOutline,
  mdiLinkVariant,
  mdiSourceRepository,
  mdiTag,
} from '@mdi/js'
import { computed, ref } from 'vue'
import { VBtn, VCard, VChip, VList, VListItem, VMenu, VTooltip } from 'vuetify/components'
import { showToast } from '@hutolu/core'
import { downloadSource } from '../../core/download'
import { buildUrl, parseTarget } from '../../core/target'
import { prefs, target } from '../../state'
import type { SourceItem, SourceMode } from '../../core/types'

/** 预览卡：把模板套到测试目标上算出真实地址，并可当场试一次下载 / 重定向。 */
const props = defineProps<{ template: string; mode: SourceMode }>()

const testTargetOptions = [
  { key: 'current', label: '当前链接' },
  { key: 'release', label: 'Release 资产' },
  { key: 'file', label: '单文件 / Raw' },
  { key: 'repo', label: '整仓' },
] as const
type TestTargetKey = (typeof testTargetOptions)[number]['key']

const TEST_TARGET_ICONS: Record<TestTargetKey, string> = {
  current: mdiCursorDefault,
  release: mdiTag,
  file: mdiFileDocumentOutline,
  repo: mdiSourceRepository,
}

const testTargetKey = ref<TestTargetKey>('current')
const testing = ref(false)

function testTargetIcon(key: TestTargetKey) {
  return TEST_TARGET_ICONS[key]
}

function targetFor(key: TestTargetKey) {
  if (key === 'current') return target.value
  const href = (prefs.settings.probes[key] || '').trim()
  return href ? parseTarget(href) : null
}

const previewTarget = computed(() => targetFor(testTargetKey.value))
const testTargetLabel = computed(
  () => testTargetOptions.find((item) => item.key === testTargetKey.value)?.label || '当前链接',
)
const testTitle = computed(() => {
  if (!previewTarget.value) return '未选择测试链接 · ' + testTargetLabel.value
  return (props.mode === 'redirect' ? '测试重定向' : '测试下载') + ' · ' + testTargetLabel.value
})

const preview = computed(() => {
  const value = props.template.trim()
  if (!value) return ''
  try {
    return buildUrl(value, previewTarget.value)
  } catch {
    return value
  }
})

const testSourceItem = computed<SourceItem>(() => ({
  title: '测试加速源',
  host: '',
  url: props.template,
  template: props.template,
  disabled: false,
  type: ['release', 'file', 'repo'],
  tags: ['release', 'file', 'repo'],
  mode: props.mode,
  custom: true,
  removed: false,
}))

async function testPreview() {
  const activeTarget = previewTarget.value
  if (!activeTarget || !props.template.trim() || testing.value) return
  testing.value = true
  try {
    await downloadSource(testSourceItem.value, activeTarget)
    showToast(props.mode === 'redirect' ? '已打开落地页' : '已开始下载', 'success')
  } catch (error) {
    showToast('测试失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    testing.value = false
  }
}
</script>

<template>
  <VCard v-if="preview" variant="tonal" class="d-flex align-center ga-3 pa-2">
    <div class="flex-grow-1">
      <div class="d-flex align-center justify-space-between ga-2 mb-1">
        <span class="text-caption text-medium-emphasis">
          预览 · {{ props.mode === 'redirect' ? '重定向' : '下载' }}
        </span>
        <VMenu location="top end">
          <template #activator="{ props: menuProps }">
            <VChip
              :append-icon="mdiChevronDown"
              density="default"
              link
              aria-label="选择测试目标"
              v-bind="menuProps"
            >
              <span class="text-truncate">{{ testTargetLabel }}</span>
            </VChip>
          </template>
          <VList>
            <VListItem
              v-for="option in testTargetOptions"
              :key="option.key"
              :title="option.label"
              :prepend-icon="testTargetIcon(option.key)"
              :active="testTargetKey === option.key"
              color="primary"
              :disabled="!targetFor(option.key)"
              @click="testTargetKey = option.key"
            >
              <template v-if="testTargetKey === option.key" #append>
                <VChip variant="elevated" color="primary">当前</VChip>
              </template>
            </VListItem>
          </VList>
        </VMenu>
      </div>
      <div class="text-caption text-medium-emphasis" style="overflow-wrap: anywhere">{{ preview }}</div>
    </div>

    <VTooltip :text="testTitle" location="top" content-class="htl-tooltip" open-delay="250">
      <template #activator="{ props: tipProps }">
        <VBtn
          :icon="props.mode === 'redirect' ? mdiLinkVariant : mdiDownload"
          size="small"
          density="comfortable"
          color="primary"
          :loading="testing"
          :disabled="!previewTarget || !props.template.trim()"
          :aria-label="props.mode === 'redirect' ? '测试重定向' : '测试下载'"
          v-bind="tipProps"
          @click="testPreview"
        />
      </template>
    </VTooltip>
  </VCard>
</template>
