<script setup lang="ts">
import { mdiFilterVariant } from '@mdi/js'
import { VBtn, VCard, VEmptyState } from 'vuetify/components'
import type { SourceItem } from '../core/types'
import SourceRow from './SourceRow.vue'

defineProps<{
  items: SourceItem[]
  latency: Record<string, unknown>
  testingMap: Record<string, boolean>
  hasTarget: boolean
}>()

const emit = defineEmits<{
  toggle: [item: SourceItem]
  test: [item: SourceItem]
  edit: [item: SourceItem]
  remove: [item: SourceItem]
  restore: [item: SourceItem]
  reset: []
}>()
</script>

<template>
  <VCard v-if="items.length" variant="flat" class="htl-pick-list htl-pick-list--success overflow-hidden">
    <div>
      <SourceRow
        v-for="item in items"
        :key="item.template"
        :item="item"
        :latency="latency"
        :testing-map="testingMap"
        :has-target="hasTarget"
        @toggle="emit('toggle', $event)"
        @test="emit('test', $event)"
        @edit="emit('edit', $event)"
        @remove="emit('remove', $event)"
        @restore="emit('restore', $event)"
      />
    </div>
  </VCard>

  <VEmptyState
    v-else
    :icon="mdiFilterVariant"
    title="没有符合条件的来源"
    text="放宽筛选条件，或清空关键词"
  >
    <template #actions>
      <VBtn color="primary" @click="emit('reset')">查看全部</VBtn>
    </template>
  </VEmptyState>
</template>
