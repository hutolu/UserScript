<script setup lang="ts">
import { mdiClose, mdiCodeBraces, mdiContentPaste } from '@mdi/js'
import { VBtn, VTooltip } from 'vuetify/components'

/** 输入框下面那排图标按钮：粘贴 / 变量面板开关 / 清空。 */
const props = defineProps<{ running?: boolean; hasValue: boolean; varsOpen: boolean }>()
const emit = defineEmits<{ paste: []; clear: []; 'update:varsOpen': [open: boolean] }>()
</script>

<template>
  <VTooltip text="粘贴" location="top" content-class="htl-tooltip" open-delay="250">
    <template #activator="{ props: tipProps }">
      <VBtn
        size="small"
        density="comfortable"
        variant="text"
        aria-label="粘贴"
        :icon="mdiContentPaste"
        :disabled="props.running"
        v-bind="tipProps"
        @click="emit('paste')"
      />
    </template>
  </VTooltip>

  <VTooltip
    :text="props.varsOpen ? '收起变量' : '展开变量'"
    location="top"
    content-class="htl-tooltip"
    open-delay="250"
  >
    <template #activator="{ props: tipProps }">
      <VBtn
        size="small"
        density="comfortable"
        :variant="props.varsOpen ? 'tonal' : 'text'"
        color="primary"
        aria-label="展开或收起变量"
        :aria-expanded="props.varsOpen"
        aria-controls="ui-parse-vars"
        :icon="mdiCodeBraces"
        v-bind="tipProps"
        @click="emit('update:varsOpen', !props.varsOpen)"
      />
    </template>
  </VTooltip>

  <VTooltip text="清空" location="top" content-class="htl-tooltip" open-delay="250">
    <template #activator="{ props: tipProps }">
      <VBtn
        size="small"
        density="comfortable"
        variant="text"
        aria-label="清空"
        :icon="mdiClose"
        :disabled="!props.hasValue"
        v-bind="tipProps"
        @click="emit('clear')"
      />
    </template>
  </VTooltip>
</template>
