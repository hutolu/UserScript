<script setup lang="ts">
import { mdiStop } from '@mdi/js'
import { computed } from 'vue'
import {
  VBtn,
  VCard,
  VDialog,
  VIcon,
  VProgressCircular,
  VProgressLinear,
} from 'vuetify/components'
import { cancelProgress, progressState } from '../../composables/progress'

const percent = computed(() => {
  if (!progressState.total) return 0
  return Math.min(100, Math.max(0, (progressState.done / progressState.total) * 100))
})
const percentText = computed(() => Math.round(percent.value) + '%')
</script>

<template>
  <VDialog :model-value="progressState.active" persistent width="340" contained>
    <VCard class="htl-task-card pa-4 d-flex align-center ga-3">
      <VProgressCircular indeterminate size="24" width="2" />
      <div class="flex-grow-1">
        <div class="d-flex align-center ga-2">
          <div class="text-subtitle-1 flex-grow-1">{{ progressState.title }}</div>
          <VBtn
            v-if="progressState.cancelable"
            class="htl-icon-expand"
            variant="text"
            color="primary"
            :aria-label="progressState.cancelText"
            @click="cancelProgress"
          >
            <VIcon :icon="mdiStop" />
            <span class="htl-icon-expand__label">{{ progressState.cancelText }}</span>
          </VBtn>
        </div>
        <div v-if="progressState.total" class="d-flex align-center ga-2 mt-2">
          <span class="text-caption flex-shrink-0">{{ progressState.detail || progressState.done }}</span>
          <VProgressLinear
            class="flex-grow-1"
            :model-value="percent"
            height="6"
            rounded
            color="primary"
          />
          <span class="text-caption flex-shrink-0">{{ progressState.detail ? percentText : progressState.total }}</span>
        </div>
        <VProgressLinear
          v-else
          class="mt-2"
          height="4"
          rounded
          indeterminate
        />
      </div>
    </VCard>
  </VDialog>
</template>
