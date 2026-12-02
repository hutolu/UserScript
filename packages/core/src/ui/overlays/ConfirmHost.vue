<script setup lang="ts">
import { VDialog, VMenu } from 'vuetify/components'
import { confirmState, settleConfirm } from '../../composables/confirm'
import ConfirmCard from './ConfirmCard.vue'

/**
 * 确认 UI 的两个容器：
 * 有锚点元素就贴着它弹（VMenu），否则居中弹（VDialog）。卡片本体在 `ConfirmCard`。
 */
</script>

<template>
  <VMenu
    v-if="confirmState.anchor"
    :model-value="confirmState.show"
    :activator="confirmState.anchor"
    :target="confirmState.anchor"
    location="top end"
    :offset="8"
    :open-on-click="false"
    :open-on-hover="false"
    :close-on-content-click="false"
    @update:model-value="(value) => { if (!value) settleConfirm(false) }"
  >
    <ConfirmCard />
  </VMenu>
  <VDialog
    v-else
    :model-value="confirmState.show"
    max-width="296"
    contained
    @update:model-value="(value) => { if (!value) settleConfirm(false) }"
  >
    <ConfirmCard />
  </VDialog>
</template>
