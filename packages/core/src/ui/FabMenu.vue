<script setup lang="ts">
import { mdiClose, mdiDotsHorizontal } from '@mdi/js'
import { ref } from 'vue'
import { VBtn, VIcon, VFab, VSpeedDial, VTooltip } from 'vuetify/components'
import type { FabAction } from '../types/FabAction'

defineProps<{
  actions: FabAction[]
}>()

const open = ref(false)

function run(action: FabAction) {
  open.value = false
  action.onClick()
}
</script>

<template>
  <VFab
    color="primary"
    size="large"
    density="default"
    icon
    aria-label="快捷操作"
  >
    <VIcon :icon="open ? mdiClose : mdiDotsHorizontal" />
    <VSpeedDial v-model="open" activator="parent">
      <div v-for="action in actions" :key="action.key" class="d-inline-flex">
        <VTooltip
          :text="action.label"
          location="left"
          content-class="htl-tooltip"
          open-delay="250"
        >
          <template #activator="{ props: tipProps }">
            <VBtn
              :icon="action.icon"
              :color="action.color"
              size="default"
              density="default"
              :disabled="action.disabled"
              :loading="action.loading"
              :aria-label="action.label"
              v-bind="tipProps"
              @click="run(action)"
            />
          </template>
        </VTooltip>
      </div>
    </VSpeedDial>
  </VFab>
</template>
