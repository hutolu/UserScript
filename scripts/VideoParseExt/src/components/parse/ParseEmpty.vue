<script setup lang="ts">
import { mdiLinkVariant, mdiPlayCircleOutline } from '@mdi/js'
import { VBtn, VEmptyState } from 'vuetify/components'
import { refreshFromLocation } from '../../state'
</script>

<template>
  <VEmptyState
    :icon="mdiLinkVariant"
    title="还没有解析结果"
    text="粘贴链接后点输入框右侧的箭头，或直接解析当前页面"
  >
    <template #actions>
      <VBtn color="primary" :prepend-icon="mdiPlayCircleOutline" @click="refreshFromLocation">
        解析当前页面
      </VBtn>
    </template>
  </VEmptyState>
</template>
