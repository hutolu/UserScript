<script setup lang="ts">
import { mdiFilterVariant, mdiRobotOutline } from '@mdi/js'
import { VBtn, VCard, VEmptyState } from 'vuetify/components'
import type { RemoteSource } from '../core/prefs'
import type { RemoteTestResult } from '../core/remote'
import SourceRow from './SourceRow.vue'

const props = defineProps<{
  items: RemoteSource[]
  results: Record<string, RemoteTestResult>
  testing: Record<string, boolean>
  hasAny: boolean
}>()

const emit = defineEmits<{
  toggle: [source: RemoteSource, enabled: boolean]
  test: [source: RemoteSource]
  edit: [source: RemoteSource]
  duplicate: [source: RemoteSource]
  remove: [source: RemoteSource]
  move: [source: RemoteSource, delta: number]
  reset: []
  create: []
}>()
</script>

<template>
  <VCard v-if="props.items.length" variant="flat" class="overflow-hidden">
    <div>
      <SourceRow
        v-for="(item, index) in props.items"
        :key="item.id"
        :source="item"
        :result="props.results[item.id] || null"
        :testing="!!props.testing[item.id]"
        :first="index === 0"
        :last="index === props.items.length - 1"
        @toggle="(source, enabled) => emit('toggle', source, enabled)"
        @test="emit('test', $event)"
        @edit="emit('edit', $event)"
        @duplicate="emit('duplicate', $event)"
        @remove="emit('remove', $event)"
        @move="(source, delta) => emit('move', source, delta)"
      />
    </div>
  </VCard>

  <VEmptyState
    v-else
    :icon="props.hasAny ? mdiFilterVariant : mdiRobotOutline"
    :title="props.hasAny ? '没有符合条件的解析源' : '还没有解析源'"
    :text="props.hasAny ? '放宽筛选条件，或清空关键词' : '本地解析失败时，按顺序尝试这里配置的接口'"
  >
    <template #actions>
      <VBtn v-if="props.hasAny" color="primary" @click="emit('reset')">查看全部</VBtn>
      <VBtn v-else color="primary" @click="emit('create')">新建解析源</VBtn>
    </template>
  </VEmptyState>
</template>
