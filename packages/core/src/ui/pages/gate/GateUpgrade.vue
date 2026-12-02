<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { VBtn, VSpacer } from 'vuetify/components'

/** 版本过低：不进步骤，直接给一个更新入口。 */
const props = defineProps<{ error?: string; disabled?: boolean }>()
const emit = defineEmits<{ primary: [] }>()

const titleEl = ref<HTMLElement | null>(null)
onMounted(() => nextTick(() => titleEl.value?.focus()))
</script>

<template>
  <div>
    <h2 ref="titleEl" tabindex="-1" class="text-h6">需要更新</h2>
    <p class="text-body-2 mt-2 mb-0">{{ props.error || '当前版本低于脚本要求，更新后才能继续。' }}</p>
    <div class="htl-gate-actions">
      <VSpacer />
      <VBtn color="primary" :disabled="props.disabled" @click="emit('primary')">前往更新</VBtn>
    </div>
  </div>
</template>
