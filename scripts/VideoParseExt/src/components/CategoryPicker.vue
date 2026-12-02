<script setup lang="ts">
import { mdiAlertCircleOutline, mdiCircle, mdiLightningBolt } from '@mdi/js'
import { computed } from 'vue'
import { VChip, VIcon, VTooltip } from 'vuetify/components'
import { CATEGORY_LABEL, platformGroups } from '../core/registry'
import type { PlatformCategory } from '../core/types'
import { category, platform, prefs } from '../state'
import { categoryColor } from '../colors'

const categories: { value: PlatformCategory | 'auto'; label: string }[] = [
  { value: 'auto', label: '自动识别' },
  { value: 'long', label: CATEGORY_LABEL.long },
  { value: 'short', label: CATEGORY_LABEL.short },
  { value: 'social', label: CATEGORY_LABEL.social },
]
const groups = platformGroups()
const visible = computed(() => category.value === 'auto' ? [] : groups[category.value])

function pick(value: PlatformCategory | 'auto') {
  category.value = value
  platform.value = null
}
</script>

<template>
  <div class="d-flex flex-column ga-2">
    <div class="d-flex flex-wrap ga-1">
      <VChip
        v-for="item in categories"
        :key="item.value"
        size="small"
        density="default"
        :variant="category === item.value ? 'elevated' : undefined"
        :color="category === item.value ? 'primary' : undefined"
        :prepend-icon="item.value === 'auto' ? mdiLightningBolt : undefined"
        :aria-pressed="category === item.value"
        @click="pick(item.value)"
      >
        {{ item.label }}
      </VChip>
    </div>

    <div v-if="category !== 'auto'" class="d-flex flex-wrap ga-1">
      <VTooltip
        v-for="item in visible"
        :key="item.id"
        location="top"
        content-class="htl-tooltip"
        open-delay="250"
        :text="[
          !prefs.enabled[item.id] ? '已在设置中关闭' : '',
          item.mode === 'info-only' ? '仅识别信息，需前往官方播放页' : '',
          item.overseas ? '需网络可达' : '',
        ].filter(Boolean).join('；') || item.hosts[0]"
      >
        <template #activator="{ props: tipProps }">
          <VChip
            size="small"
            density="default"
            :variant="platform === item.id ? 'elevated' : undefined"
            :color="platform === item.id ? 'primary' : undefined"
            :disabled="!prefs.enabled[item.id]"
            :append-icon="item.mode === 'info-only' ? mdiAlertCircleOutline : undefined"
            :aria-pressed="platform === item.id"
            v-bind="tipProps"
            @click="platform = platform === item.id ? null : item.id"
          >
            <VIcon
              :icon="mdiCircle"
              size="8"
              :class="{ 'text-medium-emphasis': !prefs.enabled[item.id] }"
              :color="prefs.enabled[item.id] ? (item.mode === 'info-only' ? 'warning' : categoryColor(item.category)) : undefined"
            />
            {{ item.name }}
          </VChip>
        </template>
      </VTooltip>
    </div>
  </div>
</template>
