<script setup lang="ts">
import { VBtn } from 'vuetify/components'
import type { SourceMode } from '../../core/types'

/** 应用类型 + 下载模式两组按钮。 */
const types = defineModel<string[]>('types', { default: () => [] })
const mode = defineModel<SourceMode>('mode', { default: 'download' })

const typeOptions = [
  { key: 'release', label: 'Release' },
  { key: 'file', label: '文件' },
  { key: 'dir', label: '目录' },
  { key: 'repo', label: '整仓' },
]

function toggleType(key: string) {
  const set = new Set(types.value)
  if (set.has(key)) set.delete(key)
  else set.add(key)
  types.value = ['release', 'file', 'dir', 'repo'].filter((item) => set.has(item))
}
</script>

<template>
  <div>
    <div class="text-caption mb-1">应用类型</div>
    <div class="d-flex flex-wrap ga-1">
      <VBtn
        v-for="option in typeOptions"
        :key="option.key"
        :variant="types.includes(option.key) ? 'elevated' : undefined"
        :color="types.includes(option.key) ? 'primary' : undefined"
        :aria-pressed="types.includes(option.key)"
        @click="toggleType(option.key)"
      >
        {{ option.label }}
      </VBtn>
    </div>
  </div>

  <div>
    <div class="text-caption mb-1">下载模式</div>
    <div class="d-flex flex-wrap ga-1">
      <VBtn
        :variant="mode === 'download' ? 'elevated' : undefined"
        :color="mode === 'download' ? 'primary' : undefined"
        :aria-pressed="mode === 'download'"
        @click="mode = 'download'"
      >下载</VBtn>
      <VBtn
        :variant="mode === 'redirect' ? 'elevated' : undefined"
        :color="mode === 'redirect' ? 'primary' : undefined"
        :aria-pressed="mode === 'redirect'"
        @click="mode = 'redirect'"
      >重定向</VBtn>
    </div>
  </div>
</template>
