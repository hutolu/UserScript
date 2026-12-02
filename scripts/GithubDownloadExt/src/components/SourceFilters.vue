<script setup lang="ts">
import { mdiChevronDown, mdiChevronUp, mdiFilterVariant } from '@mdi/js'
import { VBtn, VCard, VChip, VExpandTransition, VSpacer, VTextField, VTooltip } from 'vuetify/components'

const props = defineProps<{ summary: string }>()

const statusOptions = [
  { key: 'all', label: '全部' },
  { key: 'enabled', label: '已启用' },
  { key: 'disabled', label: '已禁用' },
  { key: 'removed', label: '可恢复' },
] as const
const modeOptions = [
  { key: 'all', label: '全部' },
  { key: 'download', label: '下载' },
  { key: 'redirect', label: '重定向' },
] as const
const typeOptions = [
  { key: 'all', label: '全部' },
  { key: 'release', label: '发行版' },
  { key: 'file', label: '文件' },
  { key: 'dir', label: '目录' },
  { key: 'repo', label: '仓库' },
] as const
const originOptions = [
  { key: 'all', label: '全部' },
  { key: 'builtin', label: '内置' },
  { key: 'custom', label: '自定义' },
] as const

const expanded = defineModel<boolean>('expanded', { required: true })
const keyword = defineModel<string>('keyword', { required: true })
const status = defineModel<string>('status', { required: true })
const mode = defineModel<string>('mode', { required: true })
const type = defineModel<string>('type', { required: true })
const origin = defineModel<string>('origin', { required: true })
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-center flex-wrap ga-2">
      <div class="d-flex flex-wrap ga-1">
        <VChip
          v-for="option in statusOptions"
          :key="option.key"
          size="small"
          density="default"
          :variant="status === option.key ? 'elevated' : undefined"
          :color="status === option.key ? 'primary' : undefined"
          :aria-pressed="status === option.key"
          @click="status = option.key"
        >
          {{ option.label }}
        </VChip>
      </div>
      <VSpacer />
      <VTooltip
        :text="expanded ? '收起筛选' : '展开筛选'"
        location="bottom"
        content-class="htl-tooltip"
        open-delay="250"
      >
        <template #activator="{ props: tipProps }">
          <VBtn
            :aria-expanded="expanded"
            :aria-label="expanded ? '收起筛选' : '展开筛选'"
            :icon="expanded ? mdiChevronUp : mdiChevronDown"
            size="small"
            density="comfortable"
            v-bind="tipProps"
            @click="expanded = !expanded"
          />
        </template>
      </VTooltip>
    </div>
    <VExpandTransition>
      <div v-show="expanded" class="d-flex flex-column ga-2">
        <div class="d-flex flex-wrap ga-1">
          <VChip
            v-for="option in modeOptions"
            :key="option.key"
            size="small"
            density="default"
            :variant="mode === option.key ? 'elevated' : undefined"
            :color="mode === option.key ? 'primary' : undefined"
            :aria-pressed="mode === option.key"
            @click="mode = option.key"
          >
            {{ option.label }}
          </VChip>
        </div>
        <div class="d-flex flex-wrap ga-1">
          <VChip
            v-for="option in typeOptions"
            :key="option.key"
            size="small"
            density="default"
            :variant="type === option.key ? 'elevated' : undefined"
            :color="type === option.key ? 'primary' : undefined"
            :aria-pressed="type === option.key"
            @click="type = option.key"
          >
            {{ option.label }}
          </VChip>
        </div>
        <div class="d-flex flex-wrap ga-1">
          <VChip
            v-for="option in originOptions"
            :key="option.key"
            size="small"
            density="default"
            :variant="origin === option.key ? 'elevated' : undefined"
            :color="origin === option.key ? 'primary' : undefined"
            :aria-pressed="origin === option.key"
            @click="origin = option.key"
          >
            {{ option.label }}
          </VChip>
        </div>
      </div>
    </VExpandTransition>
    <VTextField
      v-model="keyword"
      density="compact"
      variant="outlined"
      rounded="pill"
      hide-details
      clearable
      :placeholder="props.summary || '按名称或模板筛选'"
      aria-label="按名称或模板过滤来源"
      autocomplete="off"
      spellcheck="false"
      :prepend-inner-icon="mdiFilterVariant"
    />
  </VCard>
</template>
