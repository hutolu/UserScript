<script setup lang="ts">
import { VChip } from 'vuetify/components'
import type { SourceOption } from './types'

/** 「当前播放 / 媒体地址 / 当前页面」三个一键取值 chip。 */
defineProps<{ options: SourceOption[]; selected: string | null }>()
const emit = defineEmits<{ select: [key: string] }>()
</script>

<template>
  <VChip
    v-for="item in options"
    :key="item.key"
    size="small"
    density="default"
    :variant="selected === item.key ? 'elevated' : undefined"
    :color="selected === item.key ? 'primary' : undefined"
    :prepend-icon="item.icon"
    :aria-pressed="selected === item.key"
    @click="emit('select', item.key)"
  >
    {{ item.label }}
  </VChip>
</template>
