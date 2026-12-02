<script setup lang="ts">
import { mdiChevronDown, mdiChevronUp, mdiFilterVariant } from '@mdi/js'
import { VBtn, VCard, VChip, VExpandTransition, VSpacer, VTextField, VTooltip } from 'vuetify/components'
import { platformGroups } from '../core/registry'
import type { PlatformId } from '../core/types'

const props = defineProps<{ summary: string }>()

const statusOptions = [
  { key: 'all', label: '全部' },
  { key: 'enabled', label: '已启用' },
  { key: 'disabled', label: '已停用' },
] as const

const groups = platformGroups()
const platforms = [...groups.long, ...groups.short, ...groups.social]

const expanded = defineModel<boolean>('expanded', { required: true })
const keyword = defineModel<string>('keyword', { required: true })
const status = defineModel<'all' | 'enabled' | 'disabled'>('status', { required: true })
const platform = defineModel<PlatformId | 'all'>('platform', { required: true })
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
      <div v-show="expanded" class="d-flex flex-wrap ga-1">
        <VChip
          size="small"
          density="default"
          :variant="platform === 'all' ? 'elevated' : undefined"
          :color="platform === 'all' ? 'primary' : undefined"
          :aria-pressed="platform === 'all'"
          @click="platform = 'all'"
        >
          全部平台
        </VChip>
        <VChip
          v-for="item in platforms"
          :key="item.id"
          size="small"
          density="default"
          :variant="platform === item.id ? 'elevated' : undefined"
          :color="platform === item.id ? 'primary' : undefined"
          :aria-pressed="platform === item.id"
          @click="platform = platform === item.id ? 'all' : item.id"
        >
          {{ item.name }}
        </VChip>
      </div>
    </VExpandTransition>

    <VTextField
      v-model="keyword"
      density="compact"
      variant="outlined"
      rounded="pill"
      hide-details
      clearable
      :placeholder="props.summary || '按名称、模板或代号筛选'"
      aria-label="按名称、模板或代号过滤解析源"
      autocomplete="off"
      spellcheck="false"
      :prepend-inner-icon="mdiFilterVariant"
    />
  </VCard>
</template>
