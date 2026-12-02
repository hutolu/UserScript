<script setup lang="ts">
import {
  mdiArrowRight,
  mdiCircle,
  mdiLinkVariant,
  mdiPlayCircleOutline,
  mdiWeb,
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { VBtn, VExpandTransition, VIcon, VSheet, VSpacer, VTextarea, VTooltip } from 'vuetify/components'
import { showToast } from '@hutolu/core'
import { categoryColor } from '../../colors'
import { parseShareText } from '../../core/link'
import { platformMeta } from '../../core/registry'
import { expandParseTemplate, type ParseVariableKey, type ParseVariables } from '../../core/target'
import LinkActions from './LinkActions.vue'
import SourceKindChips from './SourceKindChips.vue'
import type { SourceOption } from './types'
import VariablePanel from './VariablePanel.vue'

/** 链接输入：多行输入框 + 一键取值 chip + 粘贴/变量/清空 + 解析后的地址与识别到的平台。 */
const props = withDefaults(
  defineProps<{ modelValue: string; variables: ParseVariables; running?: boolean }>(),
  { running: false },
)
const emit = defineEmits<{
  'update:modelValue': [value: string]
  refresh: []
  parse: []
}>()

type SourceKey = 'page' | 'player' | 'media'
const sourceOptions: (SourceOption & { key: SourceKey; variable: ParseVariableKey })[] = [
  { key: 'player', label: '当前播放', icon: mdiPlayCircleOutline, variable: 'player.url' },
  { key: 'media', label: '媒体地址', icon: mdiLinkVariant, variable: 'media.url' },
  { key: 'page', label: '当前页面', icon: mdiWeb, variable: 'page.url' },
]

const source = ref<SourceKey | null>(null)
const varsOpen = ref(false)

const expanded = computed(() => {
  try {
    return expandParseTemplate(props.modelValue, props.variables)
  } catch {
    return ''
  }
})

const detected = computed(() => {
  const ids = [
    ...new Set(
      parseShareText(expanded.value)
        .filter((hit) => hit.supported && hit.platform)
        .map((hit) => hit.platform!),
    ),
  ]
  return ids.slice(0, 4).map((id) => platformMeta(id))
})

const extra = computed(() =>
  Math.max(
    0,
    new Set(parseShareText(expanded.value).filter((hit) => hit.supported).map((hit) => hit.platform)).size -
      detected.value.length,
  ),
)

watch(
  () => props.modelValue,
  (value) => {
    source.value = sourceOptions.find((item) => value.trim() === '<' + item.variable + '>')?.key || null
  },
  { immediate: true },
)

function selectSource(key: string): void {
  const option = sourceOptions.find((item) => item.key === key)
  if (!option) return
  source.value = key as SourceKey
  emit('update:modelValue', '<' + option.variable + '>')
  emit('refresh')
}

function insertVariable(key: ParseVariableKey): void {
  emit('update:modelValue', props.modelValue + '<' + key + '>')
}

async function paste() {
  try {
    const text = await navigator.clipboard.readText()
    if (!text.trim()) {
      showToast('剪贴板里没有链接', 'warning')
      return
    }
    emit('update:modelValue', text)
  } catch {
    showToast('无法读取剪贴板，请长按输入框粘贴', 'warning')
  }
}

function clear() {
  emit('update:modelValue', '')
}
</script>

<template>
  <div class="d-flex flex-column ga-2">
    <VTextarea
      :model-value="props.modelValue"
      placeholder="粘贴分享文本、口令或链接"
      variant="outlined"
      rows="2"
      auto-grow
      hide-details
      autocomplete="off"
      spellcheck="false"
      aria-label="分享文本、口令或链接"
      @update:model-value="emit('update:modelValue', String($event))"
      @keydown.ctrl.enter.prevent="emit('parse')"
      @keydown.meta.enter.prevent="emit('parse')"
    >
      <template #append-inner>
        <VTooltip text="解析" location="top" content-class="htl-tooltip" open-delay="250">
          <template #activator="{ props: tipProps }">
            <VBtn
              color="primary"
              :icon="mdiArrowRight"
              size="small"
              density="comfortable"
              :loading="props.running"
              :disabled="props.running"
              aria-label="解析"
              v-bind="tipProps"
              @click="emit('parse')"
            />
          </template>
        </VTooltip>
      </template>
    </VTextarea>

    <div class="d-flex align-center flex-wrap ga-1">
      <SourceKindChips :options="sourceOptions" :selected="source" @select="selectSource" />
      <VSpacer />
      <LinkActions
        v-model:vars-open="varsOpen"
        :running="props.running"
        :has-value="!!props.modelValue"
        @paste="paste"
        @clear="clear"
      />
    </div>

    <VSheet v-if="expanded && expanded !== props.modelValue" border class="pa-2 d-flex flex-column ga-1">
      <div class="text-caption text-medium-emphasis">解析地址</div>
      <span class="text-caption text-truncate">{{ expanded }}</span>
    </VSheet>

    <div
      v-if="detected.length"
      class="d-flex flex-wrap align-center ga-3 text-caption text-medium-emphasis"
      aria-live="polite"
    >
      <span v-for="item in detected" :key="item.id" class="d-inline-flex align-center ga-1">
        <VIcon :icon="mdiCircle" size="8" :color="categoryColor(item.category)" />
        {{ item.name }}
      </span>
      <span v-if="extra" class="d-inline-flex align-center ga-1">+{{ extra }}</span>
    </div>

    <VExpandTransition>
      <VariablePanel v-show="varsOpen" :variables="props.variables" @insert="insertVariable" />
    </VExpandTransition>
  </div>
</template>
