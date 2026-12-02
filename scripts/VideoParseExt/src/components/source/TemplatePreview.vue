<script setup lang="ts">
import { VAlert } from 'vuetify/components'
import type { RemoteResolved } from '../../core/remote'

/** 模板套到当前输入链接上的预览；未知变量 / 缺值分别提示。 */
defineProps<{ preview: RemoteResolved | null }>()
</script>

<template>
  <div v-if="preview" class="d-flex flex-column ga-1">
    <div class="text-caption text-medium-emphasis">预览（以当前输入链接为样本）</div>
    <pre class="text-caption overflow-auto pa-2 ma-0 htl-source-preview">{{ preview.url }}</pre>
    <VAlert v-if="preview.unknown.length" variant="tonal" color="error" density="compact">
      未知变量：{{ preview.unknown.join('、') }}
    </VAlert>
    <VAlert v-else-if="preview.missing.length" variant="tonal" color="warning" density="compact">
      以下变量当前取不到值，会替换为空串：{{ preview.missing.join('、') }}
    </VAlert>
  </div>
</template>
