<script setup lang="ts">
import { VBtn, VCard } from 'vuetify/components'
import { confirmState, settleConfirm } from '../../composables/confirm'

/** 确认卡片本体：锚点弹层与居中对话框共用同一张卡片。 */
</script>

<template>
  <VCard width="264" variant="flat" class="pa-3">
    <div v-if="confirmState.title" class="text-subtitle-2">{{ confirmState.title }}</div>
    <div class="text-body-2 text-medium-emphasis">{{ confirmState.text }}</div>
    <div class="d-flex justify-end ga-1 mt-2">
      <VBtn @click="settleConfirm(false)">{{ confirmState.cancelText }}</VBtn>
      <VBtn
        :color="confirmState.confirmColor"
        :prepend-icon="confirmState.confirmIcon"
        @click="settleConfirm(true)"
      >{{ confirmState.confirmText }}</VBtn>
    </div>
  </VCard>
</template>
