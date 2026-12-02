<script setup lang="ts">
import { VChip } from 'vuetify/components'
import { platformGroups } from '../../core/registry'
import type { PlatformId } from '../../core/types'

/** 启用平台：默认「全部平台」，点具体平台就切成只选它。 */
const all = defineModel<boolean>('all', { default: true })
const picked = defineModel<PlatformId[]>('picked', { default: () => [] })

const groups = platformGroups()
const list = [...groups.long, ...groups.short, ...groups.social]

function isPicked(id: PlatformId): boolean {
  return !all.value && picked.value.includes(id)
}

function toggle(id: PlatformId): void {
  if (all.value) {
    all.value = false
    picked.value = [id]
    return
  }
  const set = new Set(picked.value)
  if (set.has(id)) set.delete(id)
  else set.add(id)
  picked.value = [...set]
  if (!picked.value.length) all.value = true
}
</script>

<template>
  <div class="d-flex flex-column ga-1">
    <div class="text-caption text-medium-emphasis">启用平台</div>
    <div class="d-flex flex-wrap ga-1">
      <VChip
        size="small"
        density="default"
        :variant="all ? 'elevated' : undefined"
        :color="all ? 'primary' : undefined"
        :aria-pressed="all"
        @click="all = true"
      >全部平台</VChip>
      <VChip
        v-for="item in list"
        :key="item.id"
        size="small"
        density="default"
        :variant="isPicked(item.id) ? 'elevated' : undefined"
        :color="isPicked(item.id) ? 'primary' : undefined"
        :aria-pressed="isPicked(item.id)"
        @click="toggle(item.id)"
      >
        {{ item.name }}
      </VChip>
    </div>
  </div>
</template>
