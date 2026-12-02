<script setup lang="ts">
import { VCol, VRow, VTextField } from 'vuetify/components'
import type { PlatformId } from '../../core/types'

/** 平台代号表：留空就用内部 ID（例如 bilibili）。 */
const codes = defineModel<Record<string, string>>('codes', { default: () => ({}) })
defineProps<{ platforms: Array<{ id: PlatformId; name: string }> }>()

function setCode(id: PlatformId, value: string): void {
  codes.value = { ...codes.value, [id]: value }
}
</script>

<template>
  <div class="d-flex flex-column ga-1">
    <div class="text-caption text-medium-emphasis">平台代号（留空使用内部 ID，例如 bilibili）</div>
    <VRow dense>
      <VCol v-for="item in $props.platforms" :key="item.id" cols="12" sm="6">
        <VTextField
          :model-value="codes[item.id] || ''"
          :label="item.name"
          :placeholder="item.id"
          density="compact"
          variant="outlined"
          hide-details
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          @update:model-value="(value: string) => setCode(item.id, value)"
        />
      </VCol>
    </VRow>
  </div>
</template>
