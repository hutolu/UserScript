<script setup lang="ts">
import { mdiAlertCircleOutline, mdiCheck, mdiWeb } from '@mdi/js'
import { VAlert, VBtn, VIcon } from 'vuetify/components'
import type { RemoteTestResult } from '../../core/remote'

/** 测试按钮 + 结果反馈（接口可用与否、HTTP、耗时、来源主机、返回片段）。 */
const props = defineProps<{ testing: boolean; result: RemoteTestResult | null }>()
const emit = defineEmits<{ test: [] }>()
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-2">
    <VBtn
      color="secondary"
      :prepend-icon="mdiWeb"
      :loading="props.testing"
      :disabled="props.testing"
      @click="emit('test')"
    >测试</VBtn>
    <span class="text-caption text-medium-emphasis">测试与解析请求都不携带平台 Cookie</span>
  </div>

  <VAlert
    v-if="props.result"
    variant="tonal"
    :color="props.result.ok ? 'success' : 'error'"
    density="compact"
  >
    <div class="d-flex align-center ga-2 text-subtitle-2">
      <VIcon :icon="props.result.ok ? mdiCheck : mdiAlertCircleOutline" />
      <template v-if="props.result.ok">接口可用</template>
      <template v-else>{{ props.result.error?.message || '接口不可用' }}</template>
    </div>
    <div class="d-flex flex-wrap ga-3 mt-1 text-caption text-medium-emphasis">
      <span>HTTP {{ props.result.status || '—' }}</span>
      <span>{{ props.result.duration }}ms</span>
      <span v-if="props.result.host">{{ props.result.host }}</span>
      <span v-if="props.result.kind !== 'unknown'">{{ props.result.kind }}</span>
    </div>
    <pre v-if="props.result.preview" class="text-caption overflow-auto pa-2 ma-0">{{ props.result.preview }}</pre>
  </VAlert>
</template>
