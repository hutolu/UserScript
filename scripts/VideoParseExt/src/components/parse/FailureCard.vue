<script setup lang="ts">
import { mdiAlertCircleOutline } from '@mdi/js'
import { VBtn, VCard, VIcon } from 'vuetify/components'
import { failure, failureUrl, openPage } from '../../state'

/** 解析失败：标题 / 提示 / 一个主操作（去设置、打开原页或重试）+ 打开原页。 */
const emit = defineEmits<{ act: [] }>()
</script>

<template>
  <VCard variant="flat" class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiAlertCircleOutline" color="error" />
      <span class="text-body-2 flex-grow-1">{{ failure?.title }}</span>
    </div>
    <div class="text-caption text-medium-emphasis">{{ failure?.hint }}</div>
    <div class="d-flex flex-wrap ga-2">
      <VBtn size="small" variant="tonal" color="error" @click="emit('act')">{{ failure?.action }}</VBtn>
      <VBtn
        v-if="failure && !['unsupported'].includes(failure.code)"
        size="small"
        variant="text"
        @click="openPage(failureUrl)"
      >打开原页</VBtn>
    </div>
  </VCard>
</template>
